from fastapi import WebSocket, WebSocketDisconnect
from typing import Dict, List, Optional
import json
import uuid
from app.models.game import Game
from app.models.player import Player
from app.models.card import Card, Suit, Rank
from app.models.room import GameRoom

class ConnectionManager:
    """Manages WebSocket connections"""
    
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}  # user_id -> WebSocket
        self.user_to_game: Dict[str, str] = {}  # user_id -> game_id
        self.game_players: Dict[str, List[str]] = {}  # game_id -> [user_ids]
        self.user_to_player_index: Dict[str, int] = {}  # user_id -> player_index in game
        self.games: Dict[str, Game] = {}
        self.game_rooms: Dict[str, GameRoom] = {}  # game_id -> GameRoom (for user ID mapping)
    
    def set_player_mapping(self, game_id: str, user_ids: List[str]):
        """Map user IDs to player indices"""
        for index, user_id in enumerate(user_ids):
            self.user_to_player_index[user_id] = index
    
    async def connect(self, websocket: WebSocket, game_id: str, user_id: str):
        # Note: websocket should already be accepted before calling this
        self.active_connections[user_id] = websocket
        self.user_to_game[user_id] = game_id
        
        if game_id not in self.game_players:
            self.game_players[game_id] = []
        if user_id not in self.game_players[game_id]:
            self.game_players[game_id].append(user_id)

        if game_id in self.games:
            resolve_player_index(self.games[game_id], user_id)
    
    def disconnect(self, user_id: str):
        """Drop the socket but keep seat mappings so the player can reconnect."""
        if user_id in self.active_connections:
            del self.active_connections[user_id]
        # Keep user_to_game / user_to_player_index / game_players for reconnect.
        # Explicit leave_game / cancel_game clears those.
    
    async def send_personal_message(self, message: dict, user_id: str):
        if user_id in self.active_connections:
            await self.active_connections[user_id].send_json(message)
    
    async def broadcast_to_game(self, message: dict, game_id: str):
        if game_id in self.game_players:
            for user_id in self.game_players[game_id]:
                if user_id in self.active_connections:
                    await self.active_connections[user_id].send_json(message)

manager = ConnectionManager()


def resolve_player_index(game: Game, user_id: str) -> Optional[int]:
    """Resolve a connected user's seat index for an active game."""
    player_index = manager.user_to_player_index.get(user_id)
    if player_index is not None:
        return player_index
    for idx, player in enumerate(game.players):
        if player.name == user_id:
            manager.user_to_player_index[user_id] = idx
            return idx
    return None


def get_called_ace_value(game: Game) -> Optional[str]:
    if game.highest_bid and game.highest_bid.get("called_ace"):
        return game.highest_bid["called_ace"]
    contract = game.contract
    if contract is not None and hasattr(contract, "called_ace_suit"):
        return contract.called_ace_suit.value
    return None


async def notify_game_unavailable(game_id: str, reason: str):
    """Tell every connected client in this game that the session is over."""
    message = {
        "type": "game_cancelled",
        "message": reason,
        "player": "system",
    }
    for uid, gid in list(manager.user_to_game.items()):
        if gid == game_id and uid in manager.active_connections:
            try:
                await manager.active_connections[uid].send_json(message)
            except Exception:
                pass

    try:
        from app.api.rooms import rooms
        if game_id in rooms:
            rooms[game_id].status = "waiting"
            rooms[game_id].game = None
    except Exception:
        pass

    for key in (manager.games, manager.game_rooms):
        if game_id in key:
            del key[game_id]
    if game_id in manager.game_players:
        for uid in list(manager.game_players[game_id]):
            manager.user_to_player_index.pop(uid, None)
            manager.user_to_game.pop(uid, None)
        del manager.game_players[game_id]

async def websocket_endpoint(websocket: WebSocket, game_id: str, user_id: str):
    """WebSocket endpoint for game communication"""
    print(f"WebSocket connection: user_id={user_id}, game_id={game_id}")
    await manager.connect(websocket, game_id, user_id)
    
    # Send initial game state
    print(f"Sending initial game state to {user_id}")
    await handle_get_state(game_id, user_id)
    
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            # Handle different message types
            if message["type"] == "play_card":
                await handle_play_card(game_id, user_id, message)
            elif message["type"] == "pass":
                await handle_pass(game_id, user_id, message)
            elif message["type"] == "select_contract" or message["type"] == "bid":
                await handle_select_contract(game_id, user_id, message)
            elif message["type"] == "get_state":
                await handle_get_state(game_id, user_id)
            elif message["type"] == "leave_game":
                await handle_leave_game(game_id, user_id)
            elif message["type"] == "play_again":
                await handle_play_again(game_id, user_id)
            else:
                await manager.send_personal_message({
                    "type": "error",
                    "message": f"Unknown message type: {message.get('type')}"
                }, user_id)
    
    except WebSocketDisconnect:
        print(f"WebSocket disconnected for user: {user_id}")
        disconnected_game_id = manager.user_to_game.get(user_id)
        manager.disconnect(user_id)
        if disconnected_game_id:
            await handle_player_left(disconnected_game_id, user_id)
    except Exception as e:
        print(f"WebSocket error for user {user_id}: {e}")
        import traceback
        traceback.print_exc()
        manager.disconnect(user_id)

async def handle_leave_game(game_id: str, user_id: str):
    """Player voluntarily left — cancel the game for everyone."""
    await cancel_game(game_id, user_id)


async def handle_play_again(game_id: str, user_id: str):
    """Register a vote to play another round; start when all players are ready."""
    if game_id not in manager.games:
        await notify_game_unavailable(
            game_id,
            "Game session ended. Please return to the lobby.",
        )
        return

    game = manager.games[game_id]
    if not game.game_over and not game.is_round_complete():
        await manager.send_personal_message({
            "type": "error",
            "message": "The round is not finished yet",
            "recoverable": True,
        }, user_id)
        return

    player_index = resolve_player_index(game, user_id)
    if player_index is None:
        await manager.send_personal_message({
            "type": "error",
            "message": "Could not determine your player position",
            "recoverable": True,
        }, user_id)
        return

    game.play_again_votes.add(player_index)

    # Practice: AI bots auto-vote play again
    if game.is_practice:
        for i, p in enumerate(game.players):
            if p.is_ai:
                game.play_again_votes.add(i)

    total = len(game.players)

    await manager.broadcast_to_game({
        "type": "play_again_update",
        "ready_count": len(game.play_again_votes),
        "total": total,
    }, game_id)

    if len(game.play_again_votes) >= total:
        game.start_new_round()
        await manager.broadcast_to_game({
            "type": "new_round_started",
            "starting_bidder": game.current_bidder_index,
        }, game_id)
        await broadcast_game_state(game_id)
        await process_ai_turns(game_id)


async def handle_player_left(game_id: str, user_id: str):
    """On unexpected disconnect, keep the game so the player can reconnect."""
    print(f"Player {user_id} disconnected from {game_id} (game kept for reconnect)")
    # Do not cancel — explicit leave_game cancels; WS reconnect restores state.


async def cancel_game(game_id: str, leaving_user_id: str):
    """End the game and notify all connected players."""
    if game_id not in manager.games:
        return

    username = leaving_user_id
    for player in manager.games[game_id].players:
        if player.name == leaving_user_id:
            username = player.name
            break

    message = {
        "type": "game_cancelled",
        "message": f'Player "{username}" left the game.',
        "player": username,
    }

    if game_id in manager.game_players:
        for uid in list(manager.game_players[game_id]):
            if uid in manager.active_connections:
                try:
                    await manager.active_connections[uid].send_json(message)
                except Exception:
                    pass

    if game_id in manager.games:
        del manager.games[game_id]
    if game_id in manager.game_rooms:
        del manager.game_rooms[game_id]
    if game_id in manager.game_players:
        for uid in list(manager.game_players[game_id]):
            if uid in manager.user_to_player_index:
                del manager.user_to_player_index[uid]
            if uid in manager.user_to_game:
                del manager.user_to_game[uid]
        del manager.game_players[game_id]


async def handle_play_card(game_id: str, user_id: str, message: dict):
    """Handle a card play from a player"""
    if game_id not in manager.games:
        await notify_game_unavailable(
            game_id,
            "Game session ended. Please return to the lobby.",
        )
        return
    
    game = manager.games[game_id]
    player_index = resolve_player_index(game, user_id)
    if player_index is None:
        await manager.send_personal_message({
            "type": "error",
            "message": "Could not determine your player position",
            "recoverable": True,
        }, user_id)
        return

    if game.bidding_phase or not game.bidding_complete or not game.contract_type:
        await manager.send_personal_message({
            "type": "error",
            "message": "Bidding is not complete",
            "recoverable": True,
        }, user_id)
        return
    
    if player_index >= len(game.players):
        await manager.send_personal_message({
            "type": "error",
            "message": "Invalid player index",
            "recoverable": True,
        }, user_id)
        return
    
    # Convert card dict to Card object
    card_data = message.get("card", {})
    try:
        suit = Suit(card_data.get("suit"))
        rank = Rank(card_data.get("rank"))
    except (ValueError, TypeError):
        await manager.send_personal_message({
            "type": "error",
            "message": "Invalid card data",
            "recoverable": True,
        }, user_id)
        return
    card = Card(suit, rank)
    
    play_ok, play_error = game.play_card(player_index, card)
    if play_ok:
        # Check if trick is complete
        if len(game.current_trick) == 4:
            winner = game.complete_trick()
            await manager.broadcast_to_game({
                "type": "trick_complete",
                "winner": winner,
                "winner_name": game.players[winner].name,
                "trick": [{"suit": c.suit.value, "rank": c.rank.value, "value": c.value} for c in game.all_tricks[-1]],
                "player_points": game.running_points(),
            }, game_id)
            
            # Check if round is complete (all 8 tricks played)
            if game.is_round_complete():
                await handle_round_complete(game_id)
        
        # Broadcast updated game state
        await broadcast_game_state(game_id)
        await process_ai_turns(game_id)
    else:
        print(
            f"Invalid card play: user={user_id} player_index={player_index} "
            f"card={card} current_player={game.current_player_index} "
            f"trick={[str(c) for c in game.current_trick]} error={play_error}"
        )
        await manager.send_personal_message({
            "type": "error",
            "message": play_error or "Invalid card play",
            "recoverable": True,
        }, user_id)
        await broadcast_game_state(game_id)

async def handle_pass(game_id: str, user_id: str, message: dict):
    """Handle a pass action during bidding or gameplay"""
    if game_id not in manager.games:
        await notify_game_unavailable(
            game_id,
            "Game session ended. Please return to the lobby.",
        )
        return
    
    game = manager.games[game_id]
    player_index = resolve_player_index(game, user_id)
    if player_index is None:
        await manager.send_personal_message({
            "type": "error",
            "message": "Could not determine your player position",
            "recoverable": True,
        }, user_id)
        return
    
    # Handle bidding phase pass
    if game.bidding_phase and not game.bidding_complete:
        if game.pass_bid(player_index):
            await manager.broadcast_to_game({
                "type": "bid_passed",
                "player_id": user_id,
                "player_index": player_index,
                "passes_in_a_row": game.passes_in_a_row,
                "bidding_complete": game.bidding_complete,
                "reshuffled": game.bidding_phase and not game.bidding_complete and game.bids_made == 0,
            }, game_id)
            
            if game.bidding_complete:
                await manager.broadcast_to_game({
                    "type": "bidding_complete",
                    "contract": game.contract_type,
                    "declarer": game.declarer_index
                }, game_id)
            
            await broadcast_game_state(game_id)
            await process_ai_turns(game_id)
        else:
            await manager.send_personal_message({
                "type": "error",
                "message": "Cannot pass (not your turn or invalid state)"
            }, user_id)
        return
    
    # Handle gameplay pass (if needed in future)
    await manager.send_personal_message({
        "type": "error",
        "message": "Cannot pass during gameplay"
    }, user_id)

async def handle_select_contract(game_id: str, user_id: str, message: dict):
    """Handle contract selection during bidding phase"""
    if game_id not in manager.games:
        await notify_game_unavailable(
            game_id,
            "Game session ended. Please return to the lobby.",
        )
        return
    
    game = manager.games[game_id]
    
    if not game.bidding_phase or game.bidding_complete:
        await manager.send_personal_message({
            "type": "error",
            "message": "Not in bidding phase",
            "recoverable": True,
        }, user_id)
        return
    
    player_index = resolve_player_index(game, user_id)
    if player_index is None:
        await manager.send_personal_message({
            "type": "error",
            "message": "Could not determine your player position",
            "recoverable": True,
        }, user_id)
        return
    
    contract_type = message.get("contract")
    trump_suit = message.get("trump_suit")
    called_ace = message.get("called_ace")
    
    trump_suit_enum = None
    if trump_suit:
        try:
            trump_suit_enum = Suit(trump_suit)
        except (ValueError, KeyError):
            await manager.send_personal_message({
                "type": "error",
                "message": f"Invalid trump suit: {trump_suit}",
                "recoverable": True,
            }, user_id)
            return
    
    called_ace_enum = None
    if called_ace:
        try:
            called_ace_enum = Suit(called_ace)
        except (ValueError, KeyError):
            await manager.send_personal_message({
                "type": "error",
                "message": f"Invalid called ace suit: {called_ace}",
                "recoverable": True,
            }, user_id)
            return
    
    try:
        bid_result, error_msg = game.make_bid(player_index, contract_type, trump_suit_enum, called_ace_enum)
        if bid_result:
            await manager.broadcast_to_game({
                "type": "bid_made",
                "player_id": user_id,
                "player_index": player_index,
                "contract": contract_type,
                "trump_suit": trump_suit,
                "called_ace": called_ace
            }, game_id)
            await broadcast_game_state(game_id)
            await process_ai_turns(game_id)
        else:
            await manager.send_personal_message({
                "type": "error",
                "message": error_msg or "Invalid bid",
                "recoverable": True,
            }, user_id)
            await send_game_state_to_user(game_id, user_id, player_index=player_index)
    except Exception as e:
        print(f"Error making bid: {e}")
        import traceback
        traceback.print_exc()
        await manager.send_personal_message({
            "type": "error",
            "message": f"Error processing bid: {str(e)}",
            "recoverable": True,
        }, user_id)

async def handle_get_state(game_id: str, user_id: str):
    """Send current game state to requesting player"""
    print(f"handle_get_state called for user_id={user_id}, game_id={game_id}")
    if game_id not in manager.games:
        await notify_game_unavailable(
            game_id,
            "Game session ended. Please return to the lobby.",
        )
        return
    
    await send_game_state_to_user(game_id, user_id)
    # Practice: if bots should act first, kick them off after human connects
    if game_id in manager.games and manager.games[game_id].is_practice:
        await process_ai_turns(game_id)

async def broadcast_game_state(game_id: str):
    """Broadcast game state to all players in the game"""
    if game_id not in manager.games:
        return
    
    game = manager.games[game_id]
    
    # Create game state for each player (only show their own hand)
    # Use the actual player mapping, not enumerate
    for user_id in manager.game_players.get(game_id, []):
        # Get player index from mapping
        player_index = manager.user_to_player_index.get(user_id)
        if player_index is None:
            # Try to find by matching username
            for idx, player in enumerate(game.players):
                if player.name == user_id:
                    player_index = idx
                    manager.user_to_player_index[user_id] = idx
                    break
        if player_index is not None:
            await send_game_state_to_user(game_id, user_id, player_index=player_index)

async def send_game_state_to_user(game_id: str, user_id: str, player_index: int = None):
    """Send game state to a specific user"""
    if game_id not in manager.games:
        return
    
    game = manager.games[game_id]
    
    # Determine player index from mapping - try multiple ways to find it
    if player_index is None:
        player_index = manager.user_to_player_index.get(user_id)
        # If not found, try to find by matching username in game players
        if player_index is None:
            for idx, player in enumerate(game.players):
                if player.name == user_id:
                    player_index = idx
                    # Update mapping for future use
                    manager.user_to_player_index[user_id] = idx
                    print(f"Found player {user_id} at index {idx} by matching name")
                    break
        
        # Still not found? Default to 0 but log warning
        if player_index is None:
            print(f"ERROR: Could not find player index for user_id: {user_id}")
            print(f"  Available mappings: {manager.user_to_player_index}")
            print(f"  Game players: {[p.name for p in game.players]}")
            print(f"  Game ID: {game_id}")
            player_index = 0
    
    # Validate player_index
    if player_index >= len(game.players):
        print(f"Error: player_index {player_index} out of range for {len(game.players)} players")
        player_index = 0
    
    # Create state with player's hand visible
    player_hand = [
        {"suit": c.suit.value, "rank": c.rank.value, "value": c.value}
        for c in game.players[player_index].hand
    ]
    
    # Other players' hand sizes (but not cards)
    other_hands = [
        len(p.hand) if i != player_index else None
        for i, p in enumerate(game.players)
    ]
    
    # Get actual player names from game players
    player_names = [p.name for p in game.players]
    
    print(f"Sending game state to {user_id}:")
    print(f"  Player index: {player_index}")
    print(f"  Player names: {player_names}")
    print(f"  Your hand size: {len(player_hand)}")
    print(f"  Other hands: {other_hands}")
    
    state = {
        "game_id": game_id,
        "current_trick": [
            {"suit": c.suit.value, "rank": c.rank.value, "value": c.value}
            for c in game.current_trick
        ],
        "current_player": game.current_player_index,
        "your_hand": player_hand,
        "other_hands": other_hands,
        "contract": game.contract_type,
        "called_ace": get_called_ace_value(game),
        "trump_suit": game.trump_suit.value if game.trump_suit else None,
        "declarer_index": game.declarer_index,
        # Partner is never announced — players infer it from who plays the called Ace
        "trick_number": game.trick_number,
        "last_trick_winner": game.last_trick_winner,
        "player_points": game.running_points(),
        "trick_history": [
            {
                "winner": game.trick_winners[i] if i < len(game.trick_winners) else None,
                "cards": [
                    {"suit": c.suit.value, "rank": c.rank.value, "value": c.value}
                    for c in trick
                ],
            }
            for i, trick in enumerate(game.all_tricks)
        ],
        "round_complete": game.is_round_complete(),
        "game_over": game.game_over,
        "play_again_count": len(game.play_again_votes),
        "play_again_total": len(game.players),
        "players": player_names,
        "your_player_index": player_index,
        "is_practice": game.is_practice,
        "bidding_phase": game.bidding_phase and not game.bidding_complete,
        "bidding_complete": game.bidding_complete,
        "current_bidder": game.current_bidder_index if game.bidding_phase else None,
        "highest_bid": game.highest_bid,
        "passes_in_a_row": game.passes_in_a_row,
    }
    
    await manager.send_personal_message({
        "type": "game_state",
        "state": state
    }, user_id)

async def handle_round_complete(game_id: str):
    """Handle round completion - calculate scores, persist, and notify all players."""
    if game_id not in manager.games:
        return

    game = manager.games[game_id]

    if not game.contract:
        print(f"Warning: Round complete but no contract set for game {game_id}")
        return

    from app.game_logic.scoring import calculate_game_points

    round_score = game.calculate_scores()
    game_points = calculate_game_points(round_score, game.contract_type)
    declarer_won = round_score["won"]
    game.game_over = True

    player_scores = [
        {"name": p.name, "points": p.points, "tricks": len(p.tricks_won)}
        for p in game.players
    ]

    payload = {
        "type": "round_complete",
        "scores": round_score,
        "game_points": game_points,
        "player_scores": player_scores,
        "contract": game.contract_type,
        "called_ace": get_called_ace_value(game),
        "trump_suit": game.trump_suit.value if game.trump_suit else None,
        "declarer": game.declarer_index,
        "declarer_name": game.players[game.declarer_index].name if game.declarer_index is not None else None,
        "players": [p.name for p in game.players],
        "message": f"Round complete! {'Declarer team won!' if declarer_won else 'Opponents won!'}",
    }

    room = manager.game_rooms.get(game_id)
    if room:
        from app.database.database import SessionLocal
        from app.database.models import User, GameRecord, PlayerStats
        from datetime import datetime

        db = SessionLocal()
        try:
            usernames = [p.name for p in game.players]
            user_id_map = {
                player_info["username"]: player_info["user_id"]
                for player_info in room.players
            }

            if game.contract_type == "Rufer" and game.partner_index is not None:
                declarer_team = [game.declarer_index, game.partner_index]
            else:
                declarer_team = [game.declarer_index]

            for player_index, username in enumerate(usernames):
                user_id = user_id_map.get(username)
                if not user_id or not isinstance(user_id, int):
                    # AI / practice bots and guests have no DB user
                    print(f"Warning: Could not find user_id for username {username}")
                    continue
                user = db.query(User).filter(User.id == user_id).first()
                if not user:
                    print(f"Warning: User {user_id} not found in database")
                    continue

                on_declarer_team = player_index in declarer_team
                # Player wins if their team won the round
                player_won = (on_declarer_team and declarer_won) or (
                    not on_declarer_team and not declarer_won
                )
                # Points from this player's perspective
                if on_declarer_team:
                    player_game_points = game_points if declarer_won else -abs(game_points)
                else:
                    player_game_points = abs(game_points) if not declarer_won else -abs(game_points)

                game_record = GameRecord(
                    game_id=f"{game_id}:{user_id}",
                    user_id=user_id,
                    contract_type=game.contract_type,
                    declarer_index=game.declarer_index,
                    partner_index=game.partner_index,
                    won=player_won,
                    schneider=round_score["schneider"],
                    schwarz=round_score["schwarz"],
                    declarer_points=round_score["declarer_points"],
                    team_points=round_score["team_points"],
                    game_points=player_game_points,
                    created_at=datetime.utcnow(),
                )
                db.add(game_record)

                stats = db.query(PlayerStats).filter(PlayerStats.user_id == user_id).first()
                if not stats:
                    stats = PlayerStats(user_id=user_id)
                    db.add(stats)

                stats.games_played += 1
                if player_won:
                    stats.games_won += 1
                    stats.total_points += abs(player_game_points)
                    if round_score["schneider"]:
                        stats.schneider_count += 1
                    if round_score["schwarz"]:
                        stats.schwarz_count += 1
                else:
                    stats.total_points -= abs(player_game_points)
                stats.last_played = datetime.utcnow()
                stats.updated_at = datetime.utcnow()

            db.commit()
        except Exception as e:
            db.rollback()
            print(f"Error saving game results: {e}")
            import traceback
            traceback.print_exc()
        finally:
            db.close()
    else:
        print(f"Warning: No room found for game {game_id}; skipping DB save but broadcasting scores")

    await manager.broadcast_to_game(payload, game_id)


async def process_ai_turns(game_id: str):
    """Advance AI bidding/play until a human must act or the round ends."""
    if game_id not in manager.games:
        return

    game = manager.games[game_id]
    if game.game_over or game._ai_busy:
        return
    game._ai_busy = True
    try:
        await _process_ai_turns_inner(game_id)
    finally:
        if game_id in manager.games:
            manager.games[game_id]._ai_busy = False


async def _process_ai_turns_inner(game_id: str):
    import asyncio
    from app.game_logic.ai import (
        ai_choose_card,
        ai_choose_contract,
        ai_choose_called_ace,
        ai_choose_trump_suit,
        ai_available_contracts,
    )

    game = manager.games[game_id]

    for _ in range(64):
        if game.game_over or game.is_round_complete():
            return

        if game.bidding_phase and not game.bidding_complete:
            ai_index = game.current_bidder_index
            bidder = game.players[ai_index]
            if not bidder.is_ai:
                return

            await asyncio.sleep(0.35)
            options = ai_available_contracts(game)
            choice = ai_choose_contract(bidder, options)
            if choice is None:
                game.pass_bid(ai_index)
                await manager.broadcast_to_game({
                    "type": "bid_passed",
                    "player_index": ai_index,
                    "passes_in_a_row": game.passes_in_a_row,
                    "bidding_complete": game.bidding_complete,
                    "reshuffled": game.bidding_phase and not game.bidding_complete and game.bids_made == 0,
                }, game_id)
                if game.bidding_complete:
                    await manager.broadcast_to_game({
                        "type": "bidding_complete",
                        "contract": game.contract_type,
                        "declarer": game.declarer_index,
                    }, game_id)
            else:
                trump = ai_choose_trump_suit(bidder) if choice == "Solo" else None
                called = ai_choose_called_ace(bidder) if choice == "Rufer" else None
                if choice == "Rufer" and called is None:
                    game.pass_bid(ai_index)
                else:
                    ok, _ = game.make_bid(ai_index, choice, trump, called)
                    if not ok:
                        game.pass_bid(ai_index)
                    else:
                        await manager.broadcast_to_game({
                            "type": "bid_made",
                            "player_index": ai_index,
                            "contract": choice,
                            "trump_suit": trump.value if trump else None,
                            "called_ace": called.value if called else None,
                        }, game_id)
            await broadcast_game_state(game_id)
            continue

        if not game.bidding_complete or not game.contract_type:
            return

        ai_index = game.current_player_index
        current = game.players[ai_index]
        if not current.is_ai:
            return

        await asyncio.sleep(0.4)
        led_card = game.current_trick[0] if game.current_trick else None
        card = ai_choose_card(
            current, led_card, game.contract_type, game.trump_suit,
            game.called_ace_suit if game.contract_type == "Rufer" else None,
        )
        if card is None:
            return

        play_ok, _ = game.play_card(ai_index, card)
        if not play_ok:
            return

        if len(game.current_trick) == 4:
            winner = game.complete_trick()
            await manager.broadcast_to_game({
                "type": "trick_complete",
                "winner": winner,
                "winner_name": game.players[winner].name,
                "trick": [{"suit": c.suit.value, "rank": c.rank.value, "value": c.value} for c in game.all_tricks[-1]],
                "player_points": game.running_points(),
            }, game_id)
            if game.is_round_complete():
                await handle_round_complete(game_id)
                await broadcast_game_state(game_id)
                return

        await broadcast_game_state(game_id)
