from typing import List, Optional, Dict, Union
from datetime import datetime
from app.models.game import Game
from app.models.player import Player
from app.models.card import Suit

class GameRoom:
    """Represents a game room waiting for players"""
    
    def __init__(self, room_id: str, creator_id: int, creator_username: str, is_private: bool = False, room_code: Optional[str] = None):
        self.room_id = room_id
        self.creator_id = creator_id
        self.players: List[Dict] = []  # List of {user_id, username, ready}
        self.status: str = "waiting"  # waiting, starting, in_progress
        self.created_at = datetime.utcnow()
        self.game: Optional[Game] = None
        self.max_players = 4
        self.is_private = is_private
        self.room_code = room_code
    
    def add_player(self, user_id: Union[int, str], username: str) -> bool:
        """Add a player to the room"""
        if len(self.players) >= self.max_players:
            return False
        
        # Check if player already in room
        if any(p["user_id"] == user_id for p in self.players):
            return False
        
        self.players.append({
            "user_id": user_id,
            "username": username,
            "ready": False
        })
        return True
    
    def remove_player(self, user_id: Union[int, str]):
        """Remove a player from the room"""
        self.players = [p for p in self.players if p["user_id"] != user_id]
    
    def set_player_ready(self, user_id: Union[int, str], ready: bool):
        """Set player ready status"""
        for player in self.players:
            if player["user_id"] == user_id:
                player["ready"] = ready
                break
    
    def all_ready(self) -> bool:
        """Check if all players are ready"""
        return len(self.players) == self.max_players and all(p["ready"] for p in self.players)
    
    def start_game(self):
        """Initialize the game with all players"""
        if not self.all_ready():
            raise ValueError("Not all players are ready")
        
        self.game = Game(self.room_id)
        
        # Add all players (no AI)
        for player in self.players:
            self.game.add_player(player["username"], is_ai=False)
        
        # Deal cards
        self.game.deal_cards()
        self.status = "in_progress"
        
        return self.game

    def start_practice_game(self, human_username: str):
        """Start a practice game: 1 human + 3 AI bots."""
        import random

        self.game = Game(self.room_id)
        self.game.is_practice = True
        self.game.add_player(human_username, is_ai=False)
        for i in range(1, 4):
            self.game.add_player(f"Bot {i}", is_ai=True)
        self.game.deal_cards()
        starting = random.randint(0, 3)
        self.game.current_bidder_index = starting
        self.game.initial_bidder_index = starting
        self.game.current_player_index = starting
        self.status = "in_progress"
        return self.game
    
    def to_dict(self):
        """Convert room to dictionary for API responses"""
        return {
            "id": self.room_id,
            "creator_id": self.creator_id,
            "players": self.players,
            "status": self.status,
            "max_players": self.max_players,
            "created_at": self.created_at.isoformat(),
            "is_private": self.is_private,
            "room_code": self.room_code
        }

