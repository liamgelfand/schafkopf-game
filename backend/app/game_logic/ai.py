import random
from typing import List, Optional
from app.models.player import Player
from app.models.card import Card, Suit, Rank
from app.game_logic.tricks import get_valid_plays


def ai_choose_card(
    player: Player,
    led_card: Optional[Card],
    contract_type: str,
    trump_suit: Optional[Suit] = None,
) -> Optional[Card]:
    """Basic AI: choose a random valid card to play."""
    valid_plays = get_valid_plays(player, led_card, contract_type, trump_suit)
    if not valid_plays:
        return None
    return random.choice(valid_plays)


def ai_choose_contract(
    player: Player,
    available_contracts: List[str],
) -> Optional[str]:
    """Basic AI: 30% chance to bid a random available contract, else pass."""
    if random.random() < 0.3 and available_contracts:
        return random.choice(available_contracts)
    return None


def ai_choose_called_ace(player: Player) -> Optional[Suit]:
    """AI chooses which Ace to call in Rufer (must not hold that Ace)."""
    player_aces = {card.suit for card in player.hand if card.rank == Rank.ACE}
    all_suits = [Suit.EICHEL, Suit.GRAS, Suit.HERZ, Suit.SCHELLEN]
    available_aces = [suit for suit in all_suits if suit not in player_aces]
    if available_aces:
        return random.choice(available_aces)
    return None


def ai_choose_trump_suit(player: Player) -> Suit:
    """AI chooses Solo trump: suit with most Ace/Ten/King cards."""
    suit_counts = {suit: 0 for suit in Suit}
    high_ranks = {Rank.ACE, Rank.TEN, Rank.KING}

    for card in player.hand:
        if card.rank in high_ranks:
            suit_counts[card.suit] += 1

    max_count = max(suit_counts.values())
    best_suits = [suit for suit, count in suit_counts.items() if count == max_count]
    return random.choice(best_suits)


def ai_available_contracts(game) -> List[str]:
    """Contracts the AI can still bid above the current highest."""
    options = []
    for contract in ("Rufer", "Wenz", "Solo"):
        trump = Suit.EICHEL if contract == "Solo" else None
        rank = game.get_contract_rank(contract, trump)
        if game.highest_bid:
            highest_trump = None
            if game.highest_bid.get("trump_suit"):
                try:
                    highest_trump = Suit(game.highest_bid["trump_suit"])
                except (ValueError, KeyError):
                    pass
            highest_rank = game.get_contract_rank(
                game.highest_bid["contract_type"],
                highest_trump,
                is_suited=bool(highest_trump) and game.highest_bid["contract_type"] == "Wenz",
            )
            if rank <= highest_rank:
                continue
        options.append(contract)
    return options
