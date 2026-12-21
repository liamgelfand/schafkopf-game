import { Card } from './types'

export type SortMode = 'suit' | 'rank' | 'trump' | 'custom'

const SUIT_ORDER: Record<string, number> = { Eichel: 0, Gras: 1, Herz: 2, Schellen: 3 }
const RANK_ORDER: Record<string, number> = {
  Ace: 0, Ten: 1, King: 2, Ober: 3, Unter: 4, Nine: 5, Eight: 6, Seven: 7,
}
const PLAIN_RANK_ORDER: Record<string, number> = {
  Ace: 0, Ten: 1, King: 2, Nine: 3, Eight: 4, Seven: 5,
}
const WENZ_PLAIN_RANK_ORDER: Record<string, number> = {
  Ace: 0, Ten: 1, King: 2, Ober: 3, Nine: 4, Eight: 5, Seven: 6,
}
const TRUMP_SUIT_CARD_ORDER: Record<string, number> = {
  Ace: 0, Ten: 1, King: 2, Nine: 3, Eight: 4, Seven: 5,
}

/** Plain-suit block starts here so all trumps sort left of plain cards */
const PLAIN_BASE = 100

export function isTrump(
  card: Card,
  contractType?: string,
  trumpSuit?: string
): boolean {
  if (contractType === 'Wenz') {
    return card.rank === 'Unter'
  }
  if (contractType === 'Solo' && trumpSuit) {
    return card.rank === 'Ober' || card.rank === 'Unter' || card.suit === trumpSuit
  }
  return card.rank === 'Ober' || card.rank === 'Unter' || card.suit === 'Herz'
}

/**
 * Trumps-first sort order:
 * Obers (E→G→H→S) → Unters (E→G→H→S) → heart/trump-suit cards (A→10→K→9→8→7) → plain suits
 */
export function getTrumpSortKey(
  card: Card,
  contractType?: string,
  trumpSuit?: string
): number {
  if (!isTrump(card, contractType, trumpSuit)) {
    const rankOrder =
      contractType === 'Wenz' ? WENZ_PLAIN_RANK_ORDER : PLAIN_RANK_ORDER
    return (
      PLAIN_BASE +
      SUIT_ORDER[card.suit] * 10 +
      (rankOrder[card.rank] ?? 9)
    )
  }

  if (card.rank === 'Ober') {
    return SUIT_ORDER[card.suit]
  }

  if (card.rank === 'Unter') {
    return 10 + SUIT_ORDER[card.suit]
  }

  if (contractType === 'Rufer' && card.suit === 'Herz') {
    return 20 + (TRUMP_SUIT_CARD_ORDER[card.rank] ?? 9)
  }

  if (contractType === 'Solo' && trumpSuit && card.suit === trumpSuit) {
    return 20 + (TRUMP_SUIT_CARD_ORDER[card.rank] ?? 9)
  }

  return 50
}

export function sortCards(
  cardsToSort: Card[],
  mode: SortMode,
  contractType?: string,
  trumpSuit?: string
): Card[] {
  const sorted = [...cardsToSort]

  switch (mode) {
    case 'suit':
      return sorted.sort((a, b) => {
        if (SUIT_ORDER[a.suit] !== SUIT_ORDER[b.suit]) {
          return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit]
        }
        return RANK_ORDER[a.rank] - RANK_ORDER[b.rank]
      })

    case 'rank':
      return sorted.sort((a, b) => {
        if (RANK_ORDER[a.rank] !== RANK_ORDER[b.rank]) {
          return RANK_ORDER[a.rank] - RANK_ORDER[b.rank]
        }
        return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit]
      })

    case 'trump':
      return sorted.sort(
        (a, b) =>
          getTrumpSortKey(a, contractType, trumpSuit) -
          getTrumpSortKey(b, contractType, trumpSuit)
      )

    default:
      return sorted
  }
}

export function getDefaultSortMode(): SortMode {
  try {
    const saved = localStorage.getItem('userPreferences')
    if (saved) {
      const prefs = JSON.parse(saved)
      if (prefs.card_sort === 'suit' || prefs.card_sort === 'rank' || prefs.card_sort === 'trump') {
        return prefs.card_sort
      }
    }
  } catch {
    // ignore
  }
  return 'trump'
}

export function formatContractLabel(
  contractType?: string,
  calledAce?: string,
  trumpSuit?: string,
  suitLabels?: Record<string, string>,
  aceLabel = 'Ace'
): string {
  if (!contractType) return ''
  const label = (suit: string) => suitLabels?.[suit.toLowerCase()] ?? suit

  if (contractType === 'Rufer' && calledAce) {
    return `Rufer — ${label(calledAce)} ${aceLabel}`
  }
  if ((contractType === 'Solo' || contractType === 'Wenz') && trumpSuit) {
    return `${contractType} — ${label(trumpSuit)}`
  }
  return contractType
}
