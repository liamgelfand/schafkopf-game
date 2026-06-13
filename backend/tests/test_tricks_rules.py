"""Tests for Schafkopf trick-taking and follow-suit rules."""
import pytest
from app.models.card import Card, Suit, Rank
from app.models.player import Player
from app.game_logic.tricks import get_valid_plays, is_valid_play, determine_trick_winner


def make_player(hand_cards):
    p = Player(0, "test")
    p.hand = hand_cards
    return p


class TestRuferTrumpFollow:
    def test_heart_led_allows_ober(self):
        """Leading a heart (trump) — any trump including Obers is valid."""
        player = make_player([
            Card(Suit.EICHEL, Rank.OBER),
            Card(Suit.EICHEL, Rank.SEVEN),
            Card(Suit.GRAS, Rank.ACE),
        ])
        led = Card(Suit.HERZ, Rank.EIGHT)
        valid = get_valid_plays(player, led, "Rufer")
        assert Card(Suit.EICHEL, Rank.OBER) in valid
        assert Card(Suit.EICHEL, Rank.SEVEN) not in valid

    def test_trump_led_must_play_trump(self):
        player = make_player([
            Card(Suit.EICHEL, Rank.OBER),
            Card(Suit.EICHEL, Rank.SEVEN),
        ])
        led = Card(Suit.EICHEL, Rank.OBER)
        valid = get_valid_plays(player, led, "Rufer")
        assert valid == [Card(Suit.EICHEL, Rank.OBER)]

    def test_trump_led_no_trump_can_discard_anything(self):
        player = make_player([
            Card(Suit.EICHEL, Rank.SEVEN),
            Card(Suit.GRAS, Rank.ACE),
        ])
        led = Card(Suit.EICHEL, Rank.OBER)
        valid = get_valid_plays(player, led, "Rufer")
        assert len(valid) == 2

    def test_plain_suit_led_must_follow_suit(self):
        player = make_player([
            Card(Suit.EICHEL, Rank.OBER),
            Card(Suit.EICHEL, Rank.SEVEN),
            Card(Suit.GRAS, Rank.ACE),
        ])
        led = Card(Suit.EICHEL, Rank.SEVEN)
        valid = get_valid_plays(player, led, "Rufer")
        assert Card(Suit.EICHEL, Rank.OBER) in valid
        assert Card(Suit.EICHEL, Rank.SEVEN) in valid
        assert Card(Suit.GRAS, Rank.ACE) not in valid


class TestTrumpRanking:
    def test_eichel_ober_beats_herz_ober(self):
        eichel_ober = Card(Suit.EICHEL, Rank.OBER)
        herz_ober = Card(Suit.HERZ, Rank.OBER)
        assert eichel_ober.compare_to(herz_ober, Suit.HERZ, "Rufer") > 0

    def test_ober_beats_unter(self):
        ober = Card(Suit.SCHELLEN, Rank.OBER)
        unter = Card(Suit.EICHEL, Rank.UNTER)
        assert ober.compare_to(unter, Suit.HERZ, "Rufer") > 0

    def test_unter_order_eichel_over_schellen(self):
        eichel_unter = Card(Suit.EICHEL, Rank.UNTER)
        schellen_unter = Card(Suit.SCHELLEN, Rank.UNTER)
        assert eichel_unter.compare_to(schellen_unter, Suit.HERZ, "Rufer") > 0

    def test_heart_ace_beats_heart_ten(self):
        ace = Card(Suit.HERZ, Rank.ACE)
        ten = Card(Suit.HERZ, Rank.TEN)
        assert ace.compare_to(ten, Suit.HERZ, "Rufer") > 0


class TestPlainSuitRanking:
    def test_rufer_plain_eichel_no_ober_unter(self):
        """Rufer plain suits: A > 10 > K > 9 > 8 > 7 only."""
        ace = Card(Suit.EICHEL, Rank.ACE)
        king = Card(Suit.EICHEL, Rank.KING)
        seven = Card(Suit.EICHEL, Rank.SEVEN)
        assert ace.compare_to(king, Suit.EICHEL, "Rufer") > 0
        assert king.compare_to(seven, Suit.EICHEL, "Rufer") > 0

    def test_wenz_plain_includes_ober(self):
        """Wenz plain suits: A > 10 > K > Ober > 9 > 8 > 7 (Unter is trump)."""
        ace = Card(Suit.EICHEL, Rank.ACE)
        king = Card(Suit.EICHEL, Rank.KING)
        ober = Card(Suit.EICHEL, Rank.OBER)
        nine = Card(Suit.EICHEL, Rank.NINE)
        assert ace.compare_to(king, Suit.EICHEL, "Wenz") > 0
        assert king.compare_to(ober, Suit.EICHEL, "Wenz") > 0
        assert ober.compare_to(nine, Suit.EICHEL, "Wenz") > 0
    def test_trump_led_ober_wins_over_heart(self):
        trick = [
            Card(Suit.HERZ, Rank.EIGHT),
            Card(Suit.EICHEL, Rank.OBER),
            Card(Suit.HERZ, Rank.ACE),
            Card(Suit.GRAS, Rank.SEVEN),
        ]
        players = [Player(i, f"p{i}") for i in range(4)]
        winner = determine_trick_winner(trick, players, 0, "Rufer")
        assert winner == 1

    def test_plain_suit_led_discard_cannot_win(self):
        trick = [
            Card(Suit.EICHEL, Rank.SEVEN),
            Card(Suit.GRAS, Rank.ACE),
            Card(Suit.EICHEL, Rank.KING),
            Card(Suit.SCHELLEN, Rank.NINE),
        ]
        players = [Player(i, f"p{i}") for i in range(4)]
        winner = determine_trick_winner(trick, players, 0, "Rufer")
        assert winner == 2


class TestBiddingAfterBid:
    def test_three_non_bidders_pass_ends_bidding(self):
        from app.models.game import Game

        game = Game("test")
        for i in range(4):
            game.add_player(f"p{i}")
        game.deal_cards()
        game.current_bidder_index = 0

        ace_suit = next(
            s for s in Suit
            if not any(c.suit == s and c.rank == Rank.ACE for c in game.players[0].hand)
        )
        game.make_bid(0, "Rufer", None, ace_suit)
        assert game.current_bidder_index == 1

        game.pass_bid(1)
        game.pass_bid(2)
        game.pass_bid(3)

        assert game.bidding_complete is True
        assert game.bidding_phase is False
