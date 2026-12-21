import { useState, useEffect, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Card as CardType } from '../game/types'
import { SortMode, sortCards, getDefaultSortMode } from '../game/cardSort'
import Card from './Card'
import './CardHand.css'
interface CardHandProps {
  cards: CardType[]
  onCardClick?: (card: CardType) => void
  disabled?: boolean
  selectedCard?: CardType | null
  sortable?: boolean
  autoSort?: boolean
  contractType?: string
  trumpSuit?: string
}
// Keep the user's manual order, dropping played cards and appending new ones
function applyCustomOrder(cards: CardType[], order: CardType[]): CardType[] {
  const same = (a: CardType, b: CardType) => a.suit === b.suit && a.rank === b.rank
  const kept = order.filter((o) => cards.some((c) => same(c, o)))
  return [...kept, ...cards.filter((c) => !kept.some((k) => same(k, c)))]
}

function CardHand({
  cards, 
  onCardClick, 
  disabled = false, 
  selectedCard = null,
  sortable = true,
  autoSort = true,
  contractType,
  trumpSuit,
}: CardHandProps) {
  const { t } = useTranslation()
  const selectId = useId()
  const [sortMode, setSortMode] = useState<SortMode>(getDefaultSortMode)
  const [customOrder, setCustomOrder] = useState<CardType[]>([])
  useEffect(() => {
    const syncSortFromSettings = () => setSortMode(getDefaultSortMode())
    window.addEventListener('storage', syncSortFromSettings)
    return () => window.removeEventListener('storage', syncSortFromSettings)
  }, [])
  const displayCards = autoSort
    ? sortMode === 'custom' && customOrder.length > 0
      ? applyCustomOrder(cards, customOrder)
      : sortCards(cards, sortMode, contractType, trumpSuit)
    : cards
  const handleSortChange = (mode: SortMode) => {
    setSortMode(mode)
    if (mode === 'custom') {
      setCustomOrder([...cards])
    }
  }
  return (
    <div className="card-hand-container">
      {sortable && (
        <div className="card-sort-controls">
          <label htmlFor={selectId}>{t('game.sort')}:</label>
          <select
            id={selectId}
            value={sortMode} 
            onChange={(e) => handleSortChange(e.target.value as SortMode)}
            className="sort-select"
          >
            <option value="suit">{t('settings.bySuit')}</option>
            <option value="rank">{t('settings.byRank')}</option>
            <option value="trump">{t('settings.trumpsFirst')}</option>
            <option value="custom">{t('game.sortCustom')}</option>
          </select>
        </div>
      )}
      <div className="card-hand" style={{ ['--n' as string]: displayCards.length } as React.CSSProperties}>
        {displayCards.map((card) => (
          <Card
            key={`${card.suit}-${card.rank}`}
            card={card}
            onClick={() => onCardClick?.(card)}
            disabled={disabled}
            selected={selectedCard?.suit === card.suit && selectedCard?.rank === card.rank}
          />
        ))}
      </div>
    </div>
  )
}
export default CardHand
