from typing import List, Optional
from app.models.card import Card, Suit, Rank
from app.models.player import Player

TRUMP_SUIT_ORDER = [Suit.EICHEL, Suit.GRAS, Suit.HERZ, Suit.SCHELLEN]

NON_TRUMP_RANK_ORDER = [
    Rank.ACE, Rank.TEN, Rank.KING, Rank.OBER,
    Rank.UNTER, Rank.NINE, Rank.EIGHT, Rank.SEVEN,
]

TRUMP_SUIT_CARD_ORDER = [
    Rank.ACE, Rank.TEN, Rank.KING, Rank.NINE, Rank.EIGHT, Rank.SEVEN,
]


def get_trumps_in_hand(
    player: Player,
    contract_type: str,
    trump_suit: Optional[Suit] = None,
) -> List[Card]:
    return [c for c in player.hand if c.is_trump(contract_type, trump_suit)]


def get_valid_plays(
    player: Player,
    led_card: Optional[Card],
    contract_type: str,
    trump_suit: Optional[Suit] = None,
) -> List[Card]:
    """
    Schafkopf follow rules:
    - Leading: any card
    - Trump led: must play trump if you have any (Ober/Unter/heart in Rufer, etc.)
    - Plain suit led: must play that physical suit if you have any (includes trump cards of that suit)
    - Cannot follow: may play any card
    """
    if led_card is None:
        return player.hand.copy()

    if led_card.is_trump(contract_type, trump_suit):
        trumps = get_trumps_in_hand(player, contract_type, trump_suit)
        if trumps:
            return trumps
        return player.hand.copy()

    suit_cards = [c for c in player.hand if c.suit == led_card.suit]
    if suit_cards:
        return suit_cards
    return player.hand.copy()


def is_valid_play(
    card: Card,
    player: Player,
    led_card: Optional[Card],
    contract_type: str,
    trump_suit: Optional[Suit] = None,
) -> bool:
    if card not in player.hand:
        return False
    return card in get_valid_plays(player, led_card, contract_type, trump_suit)


def card_participates_in_trick(
    card: Card,
    led_card: Card,
    contract_type: str,
    trump_suit: Optional[Suit] = None,
) -> bool:
    """A card can only win if it legally participates in the trick comparison."""
    if led_card.is_trump(contract_type, trump_suit):
        return card.is_trump(contract_type, trump_suit)
    if card.is_trump(contract_type, trump_suit):
        return True
    return card.suit == led_card.suit


def determine_trick_winner(
    trick: List[Card],
    players: List[Player],
    starting_player_index: int,
    contract_type: str,
    trump_suit: Optional[Suit] = None,
) -> int:
    if len(trick) != 4:
        raise ValueError("Trick must contain exactly 4 cards")

    led_card = trick[0]
    winning_card = trick[0]
    winning_index = 0

    for i in range(1, 4):
        card = trick[i]
        if not card_participates_in_trick(card, led_card, contract_type, trump_suit):
            continue
        if not card_participates_in_trick(winning_card, led_card, contract_type, trump_suit):
            winning_card = card
            winning_index = i
            continue
        comparison = card.compare_to(
            winning_card, led_card.suit, contract_type, trump_suit
        )
        if comparison > 0:
            winning_card = card
            winning_index = i

    return (starting_player_index + winning_index) % len(players)
