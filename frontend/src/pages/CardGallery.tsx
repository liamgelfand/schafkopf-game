import Card from '../components/Card'
import { Card as CardType, Rank, Suit } from '../game/types'
import './CardGallery.css'

const SUITS: Suit[] = ['Eichel', 'Gras', 'Herz', 'Schellen']
const RANKS: Rank[] = ['Ace', 'King', 'Ober', 'Unter', 'Ten', 'Nine', 'Eight', 'Seven']

const SUIT_LABELS: Record<Suit, string> = {
  Eichel: 'Eichel (Acorns)',
  Gras: 'Gras (Leaves)',
  Herz: 'Herz (Hearts)',
  Schellen: 'Schellen (Bells)',
}

function CardGallery() {
  const allCards: CardType[] = SUITS.flatMap((suit) =>
    RANKS.map((rank) => ({ suit, rank, value: 0 }))
  )

  return (
    <div className="card-gallery-page">
      <header className="card-gallery-header">
        <h1>Schafkopf Deck Preview</h1>
        <p>All 32 cards rendered exactly as they appear in-game.</p>
      </header>

      <section className="card-gallery-grid-section">
        <h2>Full deck (8 ranks × 4 suits)</h2>
        <div className="card-gallery-grid">
          {allCards.map((card) => (
            <div key={`${card.suit}-${card.rank}`} className="card-gallery-item">
              <Card card={card} disabled />
              <span className="card-gallery-label">
                {card.rank} · {card.suit}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="card-gallery-suits">
        {SUITS.map((suit) => (
          <div key={suit} className="card-gallery-suit-row">
            <h3>{SUIT_LABELS[suit]}</h3>
            <div className="card-gallery-suit-cards">
              {RANKS.map((rank) => (
                <Card key={`${suit}-${rank}`} card={{ suit, rank, value: 0 }} disabled />
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}

export default CardGallery
