import { useState, useEffect } from 'react'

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

  const [sortMode, setSortMode] = useState<SortMode>(getDefaultSortMode)
  const [customOrder, setCustomOrder] = useState<CardType[]>([])

  useEffect(() => {
    const syncSortFromSettings = () => setSortMode(getDefaultSortMode())
    window.addEventListener('storage', syncSortFromSettings)
    return () => window.removeEventListener('storage', syncSortFromSettings)
  }, [])

  // Re-sort when contract is set after bidding (trump membership may change)

  useEffect(() => {

    if (sortMode === 'trump' && contractType) {

      setSortMode('trump')

    }

  }, [contractType, trumpSuit, sortMode])



  const displayCards = autoSort

    ? sortMode === 'custom' && customOrder.length > 0

      ? customOrder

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

          <label>Sort:</label>

          <select 

            value={sortMode} 

            onChange={(e) => handleSortChange(e.target.value as SortMode)}

            className="sort-select"

          >

            <option value="suit">By Suit</option>

            <option value="rank">By Rank</option>

            <option value="trump">Trumps First</option>

            <option value="custom">Custom</option>

          </select>

        </div>

      )}

      <div className="card-hand">

        {displayCards.map((card, index) => (

          <Card

            key={`${card.suit}-${card.rank}-${index}`}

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

