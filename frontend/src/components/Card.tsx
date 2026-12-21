import { Card as CardType } from '../game/types'
import SuitIcon from './SuitIcon'
import './Card.css'

interface CardProps {
  card: CardType
  onClick?: () => void
  disabled?: boolean
  selected?: boolean
}

const RANK_DISPLAY: Record<string, string> = {
  Ace: 'A',
  King: 'K',
  Ober: 'O',
  Unter: 'U',
  Ten: '10',
  Nine: '9',
  Eight: '8',
  Seven: '7',
}

const SUIT_LABELS: Record<string, string> = {
  Eichel: 'Eichel',
  Gras: 'Gras',
  Herz: 'Herz',
  Schellen: 'Schellen',
}

function Card({ card, onClick, disabled = false, selected = false }: CardProps) {
  const rank = RANK_DISPLAY[card.rank] ?? card.rank
  const suit = card.suit as 'Eichel' | 'Gras' | 'Herz' | 'Schellen'
  const suitLabel = SUIT_LABELS[card.suit] ?? card.suit
  const isFace = card.rank === 'Ober' || card.rank === 'Unter'

  return (
    <button
      type="button"
      className={`playing-card suit-${suit.toLowerCase()} ${disabled ? 'disabled' : ''} ${selected ? 'selected' : ''} ${isFace ? 'face-card' : ''}`}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      aria-label={`${rank} ${suitLabel}`}
      aria-disabled={disabled || undefined}
    >
      <span className="playing-card-inner">
        <span className="playing-card-corner playing-card-corner-tl">
          <span className="playing-card-rank">{rank}</span>
          <SuitIcon suit={suit} size="small" />
        </span>

        <span className="playing-card-center">
          {isFace ? (
            <>
              <span className="playing-card-face-rank">{rank}</span>
              <SuitIcon suit={suit} size="large" />
            </>
          ) : (
            <SuitIcon suit={suit} size="large" />
          )}
        </span>

        <span className="playing-card-corner playing-card-corner-br">
          <span className="playing-card-rank">{rank}</span>
          <SuitIcon suit={suit} size="small" />
        </span>
      </span>
    </button>
  )
}

export default Card
