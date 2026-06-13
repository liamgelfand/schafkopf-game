import { Card } from './types'

export type SortMode = 'suit' | 'rank' | 'trump' | 'custom'

const SUIT_ORDER: Record<string, number> = { Eichel: 0, Gras: 1, Herz: 2, Schellen: 3 }
const RANK_ORDER: Record<string, number> = {
  Ace: 0, Ten: 1, King: 2, Ober: 3, Unter: 4, Nine: 5, Eight: 6, Seven: 7,
}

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
  // Rufer (default during bidding and for Rufer games)
  return card.rank === 'Ober' || card.rank === 'Unter' || card.suit === 'Herz'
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
      return sorted.sort((a, b) => {
        const aTrump = isTrump(a, contractType, trumpSuit)
        const bTrump = isTrump(b, contractType, trumpSuit)
        if (aTrump !== bTrump) return aTrump ? -1 : 1
        if (SUIT_ORDER[a.suit] !== SUIT_ORDER[b.suit]) {
          return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit]
        }
        return RANK_ORDER[a.rank] - RANK_ORDER[b.rank]
      })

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
