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


def get_plain_suit_cards(
    player: Player,
    suit: Suit,
    contract_type: str,
    trump_suit: Optional[Suit] = None,
) -> List[Card]:
    """Cards of a physical suit that are NOT trumps (trumps never count as suit cards)."""
    return [
        c for c in player.hand
        if c.suit == suit and not c.is_trump(contract_type, trump_suit)
    ]


def get_valid_plays(
    player: Player,
    led_card: Optional[Card],
    contract_type: str,
    trump_suit: Optional[Suit] = None,
    called_ace_suit: Optional[Suit] = None,
) -> List[Card]:
    """
    Schafkopf follow rules:
    - Leading: any card
    - Trump led: must play trump if you have any (Ober/Unter/heart in Rufer, etc.)
    - Plain suit led: must follow with a non-trump card of that suit if you have one
    - Cannot follow: may play any card

    Rufer called-ace rules (only for the holder of the still-unplayed called Ace,
    pass called_ace_suit for Rufer games):
    - Called suit led: must play the Ace, unless holding 4+ cards of the suit
      (Davonlaufen: may play any other card of the suit)
    - Leading: may not lead another card of the called suit (unless 4+ cards)
    - The Ace may not be thrown (geschmiert) on another suit while other cards exist
    """
    if led_card is None:
        plays = player.hand.copy()
    elif led_card.is_trump(contract_type, trump_suit):
        trumps = get_trumps_in_hand(player, contract_type, trump_suit)
        plays = trumps if trumps else player.hand.copy()
    else:
        suit_cards = get_plain_suit_cards(player, led_card.suit, contract_type, trump_suit)
        plays = suit_cards if suit_cards else player.hand.copy()

    if contract_type != "Rufer" or called_ace_suit is None:
        return plays

    called_ace = Card(called_ace_suit, Rank.ACE)
    if called_ace not in player.hand:
        return plays

    called_suit_cards = get_plain_suit_cards(player, called_ace_suit, contract_type, trump_suit)
    runs_away = len(called_suit_cards) >= 4

    if led_card is not None and not led_card.is_trump(contract_type, trump_suit)             and led_card.suit == called_ace_suit:
        # Called suit led: Ace is mandatory unless running away
        return plays if runs_away else [called_ace]

    if led_card is None:
        if runs_away:
            return plays
        restricted = [c for c in plays if c not in called_suit_cards or c == called_ace]
        return restricted or plays

    # Other suit / trump led: the called Ace may not be thrown away
    restricted = [c for c in plays if c != called_ace]
    return restricted or plays


def is_valid_play(
    card: Card,
    player: Player,
    led_card: Optional[Card],
    contract_type: str,
    trump_suit: Optional[Suit] = None,
    called_ace_suit: Optional[Suit] = None,
) -> bool:
    if card not in player.hand:
        return False
    return card in get_valid_plays(player, led_card, contract_type, trump_suit, called_ace_suit)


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
