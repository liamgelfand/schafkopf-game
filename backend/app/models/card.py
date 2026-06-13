from enum import Enum
from typing import Optional

class Suit(Enum):
    EICHEL = "Eichel"  # Acorns
    GRAS = "Gras"      # Leaves
    HERZ = "Herz"      # Hearts
    SCHELLEN = "Schellen"  # Bells

class Rank(Enum):
    ACE = "Ace"
    KING = "King"
    OBER = "Ober"
    UNTER = "Unter"
    TEN = "Ten"
    NINE = "Nine"
    EIGHT = "Eight"
    SEVEN = "Seven"

class Card:
    """Represents a single card in the Schafkopf deck"""
    
    # Trump suit cards (Hearts in Rufer, chosen suit in Solo): Ace > 10 > K > 9 > 8 > 7
    TRUMP_SUIT_CARD_ORDER = [
        Rank.ACE, Rank.TEN, Rank.KING, Rank.NINE, Rank.EIGHT, Rank.SEVEN,
    ]

    # Plain (non-trump) suit cards — Ober/Unter excluded when they are trumps
    RUFER_PLAIN_RANK_ORDER = [
        Rank.ACE, Rank.TEN, Rank.KING, Rank.NINE, Rank.EIGHT, Rank.SEVEN,
    ]
    WENZ_PLAIN_RANK_ORDER = [
        Rank.ACE, Rank.TEN, Rank.KING, Rank.OBER, Rank.NINE, Rank.EIGHT, Rank.SEVEN,
    ]
    POINT_VALUES = {
        Rank.ACE: 11,
        Rank.TEN: 10,
        Rank.KING: 4,
        Rank.OBER: 3,
        Rank.UNTER: 2,
        Rank.NINE: 0,
        Rank.EIGHT: 0,
        Rank.SEVEN: 0,
    }
    
    def __init__(self, suit: Suit, rank: Rank):
        self.suit = suit
        self.rank = rank
        self.value = self.POINT_VALUES[rank]
    
    def __repr__(self):
        return f"Card({self.rank.value} of {self.suit.value})"
    
    def __eq__(self, other):
        if not isinstance(other, Card):
            return False
        return self.suit == other.suit and self.rank == other.rank
    
    def __hash__(self):
        return hash((self.suit, self.rank))
    
    def is_trump(self, contract_type: str, trump_suit: Optional[Suit] = None) -> bool:
        """
        Determine if this card is a trump card based on contract type.
        
        Args:
            contract_type: Type of contract ('Rufer', 'Wenz', or 'Solo')
            trump_suit: For Solo contracts, the chosen trump suit
        
        Returns:
            True if this card is a trump
        """
        if contract_type == "Wenz":
            # Only Unters are trumps in Wenz
            return self.rank == Rank.UNTER
        
        if contract_type == "Solo":
            # In Solo: chosen suit + all Obers + all Unters
            if self.suit == trump_suit:
                return True
            return self.rank == Rank.OBER or self.rank == Rank.UNTER
        
        # Rufer (default): All Obers + Unters + all Hearts
        if self.rank == Rank.OBER or self.rank == Rank.UNTER:
            return True
        return self.suit == Suit.HERZ
    
    def compare_to(self, other: 'Card', led_suit: Suit, contract_type: str, trump_suit: Optional[Suit] = None) -> int:
        """
        Compare this card to another card in the context of a trick.
        
        Args:
            other: The card to compare against
            led_suit: The suit that was led in the trick
            contract_type: Type of contract
            trump_suit: For Solo contracts, the chosen trump suit
        
        Returns:
            -1 if this card is lower, 0 if equal, 1 if this card is higher
        """
        this_trump = self.is_trump(contract_type, trump_suit)
        other_trump = other.is_trump(contract_type, trump_suit)
        
        # Trumps always beat non-trumps
        if this_trump and not other_trump:
            return 1
        if not this_trump and other_trump:
            return -1
        
        # If both are trumps, compare by rank order
        if this_trump and other_trump:
            return self._compare_trump_ranks(other, contract_type, trump_suit)
        
        # Both are non-trumps — only led-suit cards participate
        if self.suit != led_suit and other.suit == led_suit:
            return -1
        if self.suit == led_suit and other.suit != led_suit:
            return 1
        if self.suit != led_suit and other.suit != led_suit:
            return 0
        
        return self._compare_non_trump_ranks(other, contract_type)
    
    def _compare_trump_ranks(
        self,
        other: 'Card',
        contract_type: str,
        trump_suit: Optional[Suit] = None,
    ) -> int:
        """
        Trump order (Bavarian Schafkopf):
        Obers: Eichel > Gras > Herz > Schellen
        Unters: Eichel > Gras > Herz > Schellen
        Then contract-specific suit cards (Hearts in Rufer, chosen suit in Solo)
        Wenz: only Unters, same suit order
        """
        suit_order = [Suit.EICHEL, Suit.GRAS, Suit.HERZ, Suit.SCHELLEN]

        def compare_by_suit(a: 'Card', b: 'Card') -> int:
            a_idx = suit_order.index(a.suit)
            b_idx = suit_order.index(b.suit)
            if a_idx < b_idx:
                return 1
            if a_idx > b_idx:
                return -1
            return 0

        # Obers beat everything else
        if self.rank == Rank.OBER and other.rank != Rank.OBER:
            return 1
        if self.rank != Rank.OBER and other.rank == Rank.OBER:
            return -1
        if self.rank == Rank.OBER and other.rank == Rank.OBER:
            return compare_by_suit(self, other)

        # Unters beat remaining trump types
        if self.rank == Rank.UNTER and other.rank != Rank.UNTER:
            return 1
        if self.rank != Rank.UNTER and other.rank == Rank.UNTER:
            return -1
        if self.rank == Rank.UNTER and other.rank == Rank.UNTER:
            return compare_by_suit(self, other)

        if contract_type == "Wenz":
            return 0

        # Remaining trump cards: Hearts (Rufer) or trump suit (Solo)
        if contract_type == "Solo" and trump_suit:
            if self.suit == trump_suit and other.suit == trump_suit:
                self_idx = self.TRUMP_SUIT_CARD_ORDER.index(self.rank)
                other_idx = self.TRUMP_SUIT_CARD_ORDER.index(other.rank)
                if self_idx < other_idx:
                    return 1
                if self_idx > other_idx:
                    return -1
                return 0
            if self.suit == trump_suit:
                return 1
            if other.suit == trump_suit:
                return -1

        if contract_type == "Rufer":
            if self.suit == Suit.HERZ and other.suit == Suit.HERZ:
                self_idx = self.TRUMP_SUIT_CARD_ORDER.index(self.rank)
                other_idx = self.TRUMP_SUIT_CARD_ORDER.index(other.rank)
                if self_idx < other_idx:
                    return 1
                if self_idx > other_idx:
                    return -1
                return 0

        return 0
    
    def _compare_non_trump_ranks(self, other: 'Card', contract_type: str) -> int:
        """Compare plain-suit cards when neither is trump."""
        if contract_type == "Wenz":
            rank_order = self.WENZ_PLAIN_RANK_ORDER
        else:
            # Rufer and Solo: Ober/Unter are trumps, not plain-suit ranks
            rank_order = self.RUFER_PLAIN_RANK_ORDER
        self_idx = rank_order.index(self.rank)
        other_idx = rank_order.index(other.rank)
        if self_idx < other_idx:
            return 1
        if self_idx > other_idx:
            return -1
        return 0


