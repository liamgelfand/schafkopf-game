"""Regression tests for the Schafkopf rules audit."""
import random
from app.models.card import Card, Suit, Rank
from app.models.game import Game
from app.models.player import Player
from app.game_logic.tricks import get_valid_plays
from app.game_logic.contracts import get_callable_ace_suits, RuferContract, SoloContract, WenzContract
from app.game_logic.scoring import calculate_round_score, calculate_game_points
from app.game_logic.ai import ai_choose_card, ai_choose_called_ace


def C(suit, rank):
    return Card(suit, rank)


def player_with(cards):
    p = Player(0, "t")
    p.hand = list(cards)
    return p


def new_game():
    g = Game("g")
    for i in range(4):
        g.add_player(f"p{i}")
    g.deal_cards()
    return g


def start_play(g, contract_type, contract):
    g.contract_type, g.contract = contract_type, contract
    g.bidding_phase, g.bidding_complete = False, True


# --- following suit -------------------------------------------------------

def test_ober_unter_not_suit_cards_in_rufer():
    p = player_with([C(Suit.GRAS, Rank.OBER), C(Suit.GRAS, Rank.UNTER), C(Suit.GRAS, Rank.SEVEN), C(Suit.EICHEL, Rank.ACE)])
    assert get_valid_plays(p, C(Suit.GRAS, Rank.ACE), "Rufer") == [C(Suit.GRAS, Rank.SEVEN)]


def test_only_trump_of_suit_means_free_play():
    p = player_with([C(Suit.GRAS, Rank.OBER), C(Suit.EICHEL, Rank.ACE)])
    assert len(get_valid_plays(p, C(Suit.GRAS, Rank.ACE), "Rufer")) == 2


def test_wenz_ober_follows_suit_unter_does_not():
    p = player_with([C(Suit.GRAS, Rank.OBER), C(Suit.GRAS, Rank.UNTER), C(Suit.EICHEL, Rank.ACE)])
    assert get_valid_plays(p, C(Suit.GRAS, Rank.ACE), "Wenz") == [C(Suit.GRAS, Rank.OBER)]


def test_solo_trump_suit_cards_are_trump_not_suit():
    p = player_with([C(Suit.GRAS, Rank.SEVEN), C(Suit.EICHEL, Rank.SEVEN)])
    assert get_valid_plays(p, C(Suit.EICHEL, Rank.ACE), "Solo", Suit.GRAS) == [C(Suit.EICHEL, Rank.SEVEN)]


# --- called ace rules -----------------------------------------------------

def test_cannot_call_herz():
    g = new_game()
    g.players[0].hand = [C(Suit.HERZ, Rank.SEVEN)] + [C(Suit.GRAS, Rank.SEVEN)] * 7
    assert not g.make_bid(0, "Rufer", None, Suit.HERZ)[0]


def test_must_hold_plain_card_of_called_suit():
    g = new_game()
    g.players[0].hand = [C(Suit.EICHEL, Rank.OBER), C(Suit.EICHEL, Rank.UNTER), C(Suit.EICHEL, Rank.ACE)] + [C(Suit.GRAS, Rank.SEVEN)] * 5
    # Eichel: only trumps / ace in hand; Schellen: nothing
    assert not g.make_bid(0, "Rufer", None, Suit.EICHEL)[0]
    assert not g.make_bid(0, "Rufer", None, Suit.SCHELLEN)[0]


def test_legal_call_with_plain_card_succeeds():
    g = new_game()
    g.players[0].hand = [C(Suit.GRAS, Rank.SEVEN)] + [C(Suit.SCHELLEN, Rank.ACE)] * 7
    assert g.make_bid(0, "Rufer", None, Suit.GRAS)[0]


def test_callable_suits_helper():
    hand = [C(Suit.EICHEL, Rank.ACE), C(Suit.EICHEL, Rank.SEVEN), C(Suit.GRAS, Rank.KING),
            C(Suit.SCHELLEN, Rank.OBER), C(Suit.HERZ, Rank.NINE)]
    assert get_callable_ace_suits(hand) == [Suit.GRAS]


def test_ai_never_calls_illegal_ace():
    for _ in range(200):
        g = new_game()
        s = ai_choose_called_ace(g.players[0])
        assert s is None or s in get_callable_ace_suits(g.players[0].hand)


def test_called_suit_led_must_play_ace():
    p = player_with([C(Suit.GRAS, Rank.ACE), C(Suit.GRAS, Rank.SEVEN), C(Suit.EICHEL, Rank.KING)])
    valid = get_valid_plays(p, C(Suit.GRAS, Rank.KING), "Rufer", None, Suit.GRAS)
    assert valid == [C(Suit.GRAS, Rank.ACE)]


def test_davonlaufen_with_four_cards():
    p = player_with([C(Suit.GRAS, Rank.ACE), C(Suit.GRAS, Rank.SEVEN), C(Suit.GRAS, Rank.EIGHT),
                     C(Suit.GRAS, Rank.NINE), C(Suit.EICHEL, Rank.KING)])
    valid = get_valid_plays(p, C(Suit.GRAS, Rank.KING), "Rufer", None, Suit.GRAS)
    assert len(valid) == 4 and C(Suit.EICHEL, Rank.KING) not in valid


def test_cannot_lead_called_suit_without_ace_unless_four():
    p = player_with([C(Suit.GRAS, Rank.ACE), C(Suit.GRAS, Rank.SEVEN), C(Suit.EICHEL, Rank.KING)])
    valid = get_valid_plays(p, None, "Rufer", None, Suit.GRAS)
    assert C(Suit.GRAS, Rank.SEVEN) not in valid
    assert C(Suit.GRAS, Rank.ACE) in valid and C(Suit.EICHEL, Rank.KING) in valid


def test_cannot_smear_called_ace_on_other_suit():
    p = player_with([C(Suit.GRAS, Rank.ACE), C(Suit.GRAS, Rank.SEVEN), C(Suit.SCHELLEN, Rank.KING)])
    valid = get_valid_plays(p, C(Suit.EICHEL, Rank.TEN), "Rufer", None, Suit.GRAS)
    assert C(Suit.GRAS, Rank.ACE) not in valid and len(valid) == 2
    valid = get_valid_plays(p, C(Suit.HERZ, Rank.TEN), "Rufer", None, Suit.GRAS)
    assert C(Suit.GRAS, Rank.ACE) not in valid


def test_ace_rules_do_not_apply_in_solo():
    p = player_with([C(Suit.GRAS, Rank.ACE), C(Suit.SCHELLEN, Rank.KING)])
    assert len(get_valid_plays(p, C(Suit.EICHEL, Rank.TEN), "Solo", Suit.HERZ, Suit.GRAS)) == 2


def test_play_card_enforces_ace_rule():
    g = new_game()
    g.players[0].hand = [C(Suit.GRAS, Rank.ACE), C(Suit.GRAS, Rank.SEVEN), C(Suit.EICHEL, Rank.KING)]
    g.players[1].hand = [C(Suit.GRAS, Rank.KING)]
    start_play(g, "Rufer", RuferContract(1, Suit.GRAS))
    g.called_ace_suit = Suit.GRAS
    g.current_player_index = 1
    assert g.play_card(1, C(Suit.GRAS, Rank.KING))[0]
    g.current_player_index = 0
    assert not g.play_card(0, C(Suit.GRAS, Rank.SEVEN))[0]
    assert g.play_card(0, C(Suit.GRAS, Rank.ACE))[0]


# --- leading / rotation ---------------------------------------------------

def test_forehand_leads_rufer():
    g = new_game()
    g.players[1].hand = [C(Suit.EICHEL, Rank.SEVEN)] * 8
    g.current_bidder_index = g.initial_bidder_index = 0
    g.pass_bid(0)
    assert g.make_bid(1, "Rufer", None, Suit.EICHEL)[0]
    while not g.bidding_complete:
        g.pass_bid(g.current_bidder_index)
    assert g.declarer_index == 1
    assert g.current_player_index == 0  # forehand, not declarer


def test_solo_declarer_leads():
    g = new_game()
    g.current_bidder_index = g.initial_bidder_index = 0
    g.pass_bid(0)
    assert g.make_bid(1, "Solo", Suit.EICHEL)[0]
    while not g.bidding_complete:
        g.pass_bid(g.current_bidder_index)
    assert g.current_player_index == 1


def test_forehand_rotates_each_deal():
    g = new_game()
    g.initial_bidder_index = g.current_bidder_index = 2
    g.start_new_round()
    assert g.current_bidder_index == g.initial_bidder_index == 3
    g.start_new_round()
    assert g.current_bidder_index == g.initial_bidder_index == 0
    assert all(len(p.hand) == 8 for p in g.players)


def test_all_pass_redeals_with_next_forehand():
    g = new_game()
    g.initial_bidder_index = g.current_bidder_index = 0
    for _ in range(4):
        g.pass_bid(g.current_bidder_index)
    assert g.bidding_phase and g.current_bidder_index == 1


# --- bidding --------------------------------------------------------------

def test_passed_player_cannot_bid_again():
    g = new_game()
    g.current_bidder_index = g.initial_bidder_index = 0
    g.pass_bid(0)
    assert g.make_bid(1, "Wenz")[0]
    g.pass_bid(2)
    g.pass_bid(3)
    assert g.bidding_complete  # player 0 passed earlier and is not asked again
    assert g.declarer_index == 1


def test_outbid_player_may_overbid_and_bidding_ends_when_rest_passed():
    g = new_game()
    g.current_bidder_index = g.initial_bidder_index = 0
    assert g.make_bid(0, "Wenz")[0]
    assert g.make_bid(1, "Solo", Suit.GRAS)[0]
    assert g.current_bidder_index == 2
    g.pass_bid(2)
    g.pass_bid(3)
    assert g.current_bidder_index == 0 and not g.bidding_complete
    g.pass_bid(0)
    assert g.bidding_complete and g.contract_type == "Solo" and g.declarer_index == 1


def test_bidding_ends_when_last_player_bids_after_others_passed():
    g = new_game()
    g.current_bidder_index = g.initial_bidder_index = 0
    for i in range(3):
        g.pass_bid(i)
    assert g.make_bid(3, "Wenz")[0]
    assert g.bidding_complete and g.declarer_index == 3


# --- trick state ----------------------------------------------------------

def test_cannot_play_fifth_card_before_trick_resolved():
    g = new_game()
    start_play(g, "Wenz", WenzContract(0))
    for p in g.players:
        p.hand = [C(Suit.GRAS, Rank.SEVEN), C(Suit.GRAS, Rank.EIGHT)]
    g.players[1].hand = [C(Suit.GRAS, Rank.NINE), C(Suit.GRAS, Rank.EIGHT)]
    g.players[2].hand = [C(Suit.GRAS, Rank.KING), C(Suit.GRAS, Rank.EIGHT)]
    g.players[3].hand = [C(Suit.GRAS, Rank.TEN), C(Suit.GRAS, Rank.EIGHT)]
    g.current_player_index = 0
    for i in range(4):
        assert g.play_card(i, g.players[i].hand[0])[0]
    assert not g.play_card(3, g.players[3].hand[0])[0]


# --- scoring --------------------------------------------------------------

def _scored(contract, team_pts, team_tricks):
    players = [Player(i, f"p{i}") for i in range(4)]
    players[0].points = team_pts
    players[0].tricks_won = [[]] * team_tricks
    players[1].points = 120 - team_pts
    players[1].tricks_won = [[]] * (8 - team_tricks)
    return calculate_round_score(contract, players, [])


def test_loss_schneider_and_schwarz():
    c = SoloContract(0, Suit.EICHEL)
    r = _scored(c, 30, 2)
    assert not r["won"] and r["schneider"] and not r["schwarz"]
    assert calculate_game_points(r, "Solo") == -6
    r = _scored(c, 31, 2)
    assert not r["won"] and not r["schneider"]
    r = _scored(c, 0, 0)
    assert r["schneider"] and r["schwarz"]
    assert calculate_game_points(r, "Solo") == -12


def test_win_schneider_boundaries():
    c = SoloContract(0, Suit.EICHEL)
    assert not _scored(c, 89, 6)["schneider"]
    assert _scored(c, 90, 6)["schneider"]
    assert _scored(c, 91, 6)["schneider"]
    assert not _scored(c, 60, 4)["won"]
    assert _scored(c, 61, 4)["won"]
    r = _scored(c, 120, 8)
    assert r["schwarz"] and calculate_game_points(r, "Solo") == 12


def test_rufer_team_schwarz_loss_counts_both_partners():
    c = RuferContract(0, Suit.GRAS)
    c.partner_index = 1
    players = [Player(i, f"p{i}") for i in range(4)]
    players[0].tricks_won = [[]]
    players[0].points = 10
    players[2].tricks_won = [[]] * 7
    players[2].points = 110
    r = calculate_round_score(c, players, [])
    assert not r["schwarz"] and r["schneider"] and not r["won"]


# --- bots -----------------------------------------------------------------

def test_bots_only_play_legal_cards_through_full_rounds():
    for seed in range(60):
        random.seed(seed)
        g = new_game()
        g.current_bidder_index = g.initial_bidder_index = seed % 4
        d = g.current_bidder_index
        contract = ["Rufer", "Wenz", "Solo"][seed % 3]
        kw = {}
        if contract == "Rufer":
            suits = get_callable_ace_suits(g.players[d].hand)
            if suits:
                kw["called_ace"] = suits[0]
            else:
                contract = "Wenz"
        if contract == "Solo":
            kw["trump_suit"] = random.choice(list(Suit))
        assert g.make_bid(d, contract, **kw)[0]
        while not g.bidding_complete:
            g.pass_bid(g.current_bidder_index)
        for _ in range(32):
            i = g.current_player_index
            led = g.current_trick[0] if g.current_trick else None
            card = ai_choose_card(g.players[i], led, g.contract_type, g.trump_suit,
                                  g.called_ace_suit if g.contract_type == "Rufer" else None)
            assert card is not None
            ok, err = g.play_card(i, card)
            assert ok, err
            if len(g.current_trick) == 4:
                g.complete_trick()
        assert g.is_round_complete()
        assert sum(p.points for p in g.players) == 120


def test_player_get_valid_plays_passes_called_ace_suit():
    p = player_with([C(Suit.GRAS, Rank.ACE), C(Suit.GRAS, Rank.SEVEN)])
    assert p.get_valid_plays(C(Suit.GRAS, Rank.KING), "Rufer", None, Suit.GRAS) == [C(Suit.GRAS, Rank.ACE)]
