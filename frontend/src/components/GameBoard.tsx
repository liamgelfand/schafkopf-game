import { getSession } from '../game/session'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CardHand from './CardHand'
import Card from './Card'
import { Card as CardType, ContractType } from '../game/types'
import { GameWebSocket } from '../game/websocket'
import { formatContractLabel } from '../game/cardSort'
import './GameBoard.css'

interface GameState {
  game_id: string
  current_trick: CardType[]
  current_player: number
  your_hand: CardType[]
  other_hands: (number | null)[]
  contract?: string
  called_ace?: string
  trump_suit?: string
  declarer_index?: number
  last_trick_winner?: number | null
  player_points?: number[]
  trick_history?: { winner: number | null; cards: CardType[] }[]
  is_practice?: boolean
  trick_number: number
  round_complete: boolean
  players: string[]
  your_player_index?: number
  bidding_phase?: boolean
  current_bidder?: number
  highest_bid?: {
    contract_type: string
    trump_suit?: string
    called_ace?: string
    bidder_index: number
  } | null
  passes_in_a_row?: number
  bidding_complete?: boolean
  game_over?: boolean
  play_again_count?: number
  play_again_total?: number
}

function GameBoard() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const roomId = searchParams.get('room') || ''
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [selectedCard, setSelectedCard] = useState<CardType | null>(null)
  const [selectedContract, setSelectedContract] = useState<string>('')
  const [selectedTrump, setSelectedTrump] = useState<string>('')
  const [selectedCalledAce, setSelectedCalledAce] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [bidError, setBidError] = useState('')
  const [playError, setPlayError] = useState('')
  const [reshuffleNotice, setReshuffleNotice] = useState(false)
  const [roundResult, setRoundResult] = useState<{
    scores: {
      team_points: number
      opponents_points: number
      won: boolean
      schneider?: boolean
      schwarz?: boolean
    }
    game_points: number
    player_scores?: { name: string; points: number; tricks: number }[]
    contract?: string
    called_ace?: string
    trump_suit?: string
    declarer_name?: string
    players?: string[]
    message?: string
  } | null>(null)
  const [playAgainReady, setPlayAgainReady] = useState(false)
  const [playAgainCount, setPlayAgainCount] = useState(0)
  const [playAgainTotal, setPlayAgainTotal] = useState(4)
  const [showScores, setShowScores] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768)
  const [lastTrickWinner, setLastTrickWinner] = useState<number | null>(null)
  const [trickWinnerName, setTrickWinnerName] = useState('')
  const [livePoints, setLivePoints] = useState<number[]>([])
  const [autoSortCards, setAutoSortCards] = useState(true)
  const [reconnecting, setReconnecting] = useState(false)
  const [completedTrick, setCompletedTrick] = useState<CardType[] | null>(null)
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const trickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tRef = useRef(t)
  tRef.current = t

  const schedule = (fn: () => void, ms: number) => {
    timersRef.current.push(setTimeout(fn, ms))
  }

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach(clearTimeout)
      if (trickTimerRef.current) clearTimeout(trickTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const loadSortPref = () => {
      try {
        const saved = localStorage.getItem('userPreferences')
        if (saved) {
          const prefs = JSON.parse(saved)
          setAutoSortCards(prefs.auto_sort_cards !== false)
        }
      } catch {
        // ignore
      }
    }
    loadSortPref()
    window.addEventListener('storage', loadSortPref)
    return () => window.removeEventListener('storage', loadSortPref)
  }, [])
  const wsRef = useRef<GameWebSocket | null>(null)
  const userIdRef = useRef<string>('')
  const gameStateRef = useRef<GameState | null>(null)
  const isLeavingRef = useRef(false)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      setError(tRef.current('game.notLoggedIn'))
      setLoading(false)
      return
    }

    try {
      userIdRef.current = getSession()?.username || 'unknown'
    } catch {
      userIdRef.current = 'unknown'
    }

    if (!roomId) {
      setError(tRef.current('game.noRoomId'))
      setLoading(false)
      return
    }

    const ws = new GameWebSocket(roomId, userIdRef.current)
    wsRef.current = ws

    ws.connect((message) => {
      handleWebSocketMessage(message)
    })

    return () => {
      ws.disconnect()
    }
  }, [roomId])

  useEffect(() => {
    gameStateRef.current = gameState
  }, [gameState])

  const getYourPlayerIndex = (state: GameState | null): number => {
    if (!state) return 0
    if (state.your_player_index !== undefined && state.your_player_index !== null) {
      return state.your_player_index
    }
    const noneIndex = state.other_hands?.findIndex((h: number | null) => h === null)
    return noneIndex !== undefined && noneIndex !== -1 ? noneIndex : 0
  }

  const handleWebSocketMessage = (message: any) => {
    setLoading(false)

    switch (message.type) {
      case 'game_state':
        const state = message.state
        const receivedPlayerIndex = state.your_player_index
        console.log('Received game state:', {
          players: state.players,
          your_player_index: receivedPlayerIndex,
          your_hand_length: state.your_hand?.length,
          other_hands: state.other_hands
        })
        
        // Validate your_player_index is set
        if (receivedPlayerIndex === undefined || receivedPlayerIndex === null) {
          console.error('your_player_index is missing from game state!', state)
        }
        
        setGameState(prevState => ({
          game_id: state.game_id,
          current_trick: state.current_trick || [],
          current_player: state.current_player,
          your_hand: state.your_hand || [],
          other_hands: state.other_hands || [],
          contract: state.contract,
          called_ace: state.called_ace,
          trump_suit: state.trump_suit,
          declarer_index: state.declarer_index,
          last_trick_winner: state.last_trick_winner ?? null,
          player_points: state.player_points || [],
          trick_history: state.trick_history || [],
          is_practice: state.is_practice || false,
          trick_number: state.trick_number || 0,
          round_complete: state.round_complete || false,
          game_over: state.game_over || false,
          play_again_count: state.play_again_count ?? 0,
          play_again_total: state.play_again_total ?? 4,
          players: state.players || [],
          your_player_index: receivedPlayerIndex !== undefined && receivedPlayerIndex !== null 
            ? receivedPlayerIndex 
            : (prevState?.your_player_index ?? 0), // Keep previous if not set
          bidding_phase: state.bidding_phase || false,
          current_bidder: state.current_bidder,
          highest_bid: state.highest_bid || null,
          passes_in_a_row: state.passes_in_a_row || 0,
          bidding_complete: state.bidding_complete || false,
        }))
        if (state.player_points) {
          setLivePoints(state.player_points)
        }
        if (state.last_trick_winner !== undefined && state.last_trick_winner !== null) {
          setLastTrickWinner(state.last_trick_winner)
        }
        setPlayError('')
        break

      case 'connection_lost':
        setReconnecting(true)
        break

      case 'connection_restored':
        setReconnecting(false)
        break

      case 'bid_passed':
        if (message.reshuffled) {
          setSelectedContract('')
          setSelectedTrump('')
          setSelectedCalledAce('')
          setReshuffleNotice(true)
          schedule(() => setReshuffleNotice(false), 3000)
        }
        if (wsRef.current) {
          wsRef.current.getState()
        }
        break
      case 'bid_made':
      case 'bidding_complete':
        if (wsRef.current) {
          wsRef.current.getState()
        }
        break

      case 'trick_complete':
        setLastTrickWinner(message.winner)
        setTrickWinnerName(message.winner_name || '')
        if (message.player_points) {
          setLivePoints(message.player_points)
        }
        // The server broadcasts the emptied table right after trick_complete,
        // so keep the finished trick on screen for a moment.
        if (Array.isArray(message.trick) && message.trick.length > 0) {
          setCompletedTrick(message.trick)
        }
        if (trickTimerRef.current) clearTimeout(trickTimerRef.current)
        trickTimerRef.current = setTimeout(() => {
          setTrickWinnerName('')
          setCompletedTrick(null)
          trickTimerRef.current = null
        }, 2500)
        if (wsRef.current) {
          wsRef.current.getState()
        }
        break

      case 'round_complete':
        setRoundResult({
          scores: message.scores,
          game_points: message.game_points,
          player_scores: message.player_scores,
          contract: message.contract,
          called_ace: message.called_ace,
          trump_suit: message.trump_suit,
          declarer_name: message.declarer_name,
          players: message.players,
          message: message.message,
        })
        setPlayAgainReady(false)
        setPlayAgainCount(0)
        if (wsRef.current) {
          wsRef.current.getState()
        }
        break

      case 'play_again_update':
        setPlayAgainCount(message.ready_count ?? 0)
        setPlayAgainTotal(message.total ?? 4)
        break

      case 'new_round_started':
        setRoundResult(null)
        setPlayAgainReady(false)
        setPlayAgainCount(0)
        setSelectedContract('')
        setSelectedTrump('')
        setSelectedCalledAce('')
        if (trickTimerRef.current) clearTimeout(trickTimerRef.current)
        setCompletedTrick(null)
        setTrickWinnerName('')
        setLastTrickWinner(null)
        setLivePoints([])
        setBidError('')
        setPlayError('')
        if (wsRef.current) {
          wsRef.current.getState()
        }
        break

      case 'error':
        if (message.recoverable) {
          const msg = message.message || tRef.current('login.errorOccurred')
          const state = gameStateRef.current
          if (state && !state.bidding_phase && state.bidding_complete) {
            setPlayError(msg)
            setBidError('')
          } else {
            setBidError(msg)
            setPlayError('')
          }
          wsRef.current?.getState()
        } else {
          setError(
            message.code === 'connection_lost'
              ? tRef.current('game.connectionLost')
              : message.message || tRef.current('login.errorOccurred')
          )
        }
        break

      case 'game_cancelled':
        if (!isLeavingRef.current) {
          setError(message.message || tRef.current('game.playerLeft', { name: message.player || '?' }))
        }
        wsRef.current?.disconnect()
        break
    }
  }

  const handleLeaveGame = useCallback(() => {
    isLeavingRef.current = true
    if (wsRef.current) {
      wsRef.current.leaveGame()
      wsRef.current.disconnect()
    }
    navigate('/dashboard')
  }, [navigate])

  const handleCardClick = useCallback(
    (card: CardType) => {
      if (!gameState) return

      const playerIndex = getYourPlayerIndex(gameState)
      if (gameState.bidding_phase || gameState.current_player !== playerIndex) {
        return
      }

      if (!wsRef.current) return

      setSelectedCard(card)
      wsRef.current.playCard({
        suit: card.suit,
        rank: card.rank,
      })
      setSelectedCard(null)
    },
    [gameState]
  )

  const handleBid = useCallback(() => {
    if (!gameState || !wsRef.current) return
    const playerIndex = getYourPlayerIndex(gameState)
    if (gameState.current_bidder !== playerIndex) return
    if (!selectedContract) return

    wsRef.current.selectContract(
      selectedContract as ContractType,
      selectedTrump || undefined,
      selectedCalledAce || undefined
    )
    setSelectedContract('')
    setSelectedTrump('')
    setSelectedCalledAce('')
  }, [gameState, selectedContract, selectedTrump, selectedCalledAce])

  const handlePassBid = useCallback(() => {
    if (!gameState || !wsRef.current) return
    const playerIndex = getYourPlayerIndex(gameState)
    if (gameState.current_bidder !== playerIndex) return

    wsRef.current.pass()
  }, [gameState])

  const handlePlayAgain = useCallback(() => {
    if (!wsRef.current || playAgainReady) return
    wsRef.current.playAgain()
    setPlayAgainReady(true)
  }, [playAgainReady])

  const getContractRank = (contractType: string, trumpSuit?: string): number => {
    if (contractType === 'Rufer') return 1
    if (contractType === 'Wenz') {
      // Suited Wenz outranks plain Wenz (matches backend)
      return trumpSuit ? 3 : 2
    }
    if (contractType === 'Solo') return 4
    return 0
  }

  const canBid = (contractType: string, trumpSuit?: string): boolean => {
    if (!gameState?.highest_bid) return true
    const currentRank = getContractRank(
      gameState.highest_bid.contract_type,
      gameState.highest_bid.trump_suit
    )
    const newRank = getContractRank(contractType, trumpSuit)
    return newRank > currentRank
  }

  if (loading) {
    return (
      <div className="game-board">
        <div className="game-loading">{t('game.connecting')}</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="game-board">
        <div className="game-error">
          <h2>{t('game.errorTitle')}</h2>
          <p>{error}</p>
          <Link to="/dashboard" className="game-home-link">{t('common.home')}</Link>
        </div>
      </div>
    )
  }

  if (!gameState) {
    return (
      <div className="game-board">
        <div className="game-loading">{t('game.loading')}</div>
      </div>
    )
  }

  const playerHand = gameState.your_hand || []
  const shownTrick =
    gameState.current_trick.length === 0 && completedTrick ? completedTrick : gameState.current_trick
  const playerNames = gameState.players || []
  
  const yourPlayerIndex = getYourPlayerIndex(gameState)
  const isBiddingPhase = Boolean(
    gameState.bidding_phase && !gameState.bidding_complete && !gameState.contract
  )
  const isYourBidTurn = isBiddingPhase && gameState.current_bidder === yourPlayerIndex
  const isYourPlayTurn = !isBiddingPhase && gameState.bidding_complete && Boolean(gameState.contract) && gameState.current_player === yourPlayerIndex && !gameState.round_complete

  const callableAceSuits = ['Eichel', 'Gras', 'Herz', 'Schellen'].filter(suit =>
    !playerHand.some(c => c.suit === suit && c.rank === 'Ace')
  )

  const suitLabels: Record<string, string> = {
    eichel: t('game.suits.eichel'),
    gras: t('game.suits.gras'),
    herz: t('game.suits.herz'),
    schellen: t('game.suits.schellen'),
  }

  const activeContractLabel = formatContractLabel(
    gameState.contract || gameState.highest_bid?.contract_type,
    gameState.called_ace || gameState.highest_bid?.called_ace,
    gameState.trump_suit || gameState.highest_bid?.trump_suit,
    suitLabels,
    t('game.aceWord')
  )

  const yourRole = (() => {
    if (!gameState.contract || gameState.declarer_index === undefined || gameState.declarer_index === null) {
      return ''
    }
    if (yourPlayerIndex === gameState.declarer_index) return t('game.roleDeclarer')
    return ''
  })()

  const points = livePoints.length === 4 ? livePoints : (gameState.player_points || [0, 0, 0, 0])
  const displayPlayAgainCount = Math.max(playAgainCount, gameState.play_again_count ?? 0)
  const displayPlayAgainTotal = playAgainTotal || gameState.play_again_total || 4

  return (
    <div className="game-board">
      {bidError && (
        <div className="game-bid-error" role="alert">
          {bidError}
          <button type="button" className="game-bid-error-dismiss" aria-label={t('common.close')} onClick={() => setBidError('')}>×</button>
        </div>
      )}
      {playError && (
        <div className="game-bid-error" role="alert">
          {playError}
          <button type="button" className="game-bid-error-dismiss" aria-label={t('common.close')} onClick={() => setPlayError('')}>×</button>
        </div>
      )}
      {reconnecting && (
        <div className="game-reconnecting" role="status">
          {t('game.reconnecting')}
        </div>
      )}
      <div className="game-header">
        <h2>{t('game.title')}</h2>
        {activeContractLabel && (
          <div className="contract-display">
            {t('game.contract', { contract: activeContractLabel })}
            {gameState.declarer_index !== undefined && gameState.declarer_index !== null && (
              <span className="contract-declarer">
                {' · '}
                {t('game.declarer', { name: playerNames[gameState.declarer_index] })}
              </span>
            )}
            {yourRole && <span className="contract-role"> · {yourRole}</span>}
          </div>
        )}
        {!isBiddingPhase && (
          <div className="trick-counter">{t('game.trick', { current: gameState.trick_number })}</div>
        )}
      </div>

      {!isBiddingPhase && gameState.bidding_complete && (
        <div className="live-scoreboard-wrap">
        <button
          type="button"
          className="score-toggle"
          aria-expanded={showScores}
          aria-controls="live-scoreboard"
          onClick={() => setShowScores((v) => !v)}
        >
          {t('game.scoreToggle')} {showScores ? '▾' : '▸'}
        </button>
        {showScores && (
        <div className="live-scoreboard" id="live-scoreboard" aria-label={t('game.liveScore')}>
          {playerNames.map((name, idx) => (
            <div
              key={`${name}-${idx}`}
              className={`live-score-seat ${idx === lastTrickWinner ? 'last-winner' : ''} ${idx === yourPlayerIndex ? 'you' : ''}`}
            >
              <span className="live-score-name">{idx === yourPlayerIndex ? t('game.you') : name}</span>
              <span className="live-score-pts">{points[idx] ?? 0}</span>
            </div>
          ))}
          <div className="live-score-total">
            {t('game.pointsOf120', { points: points.reduce((a, b) => a + (b || 0), 0) })}
          </div>
        </div>
        )}
        </div>
      )}

      {trickWinnerName && (
        <div className="trick-winner-banner" role="status">
          {t('game.trickWonBy', { name: trickWinnerName })}
        </div>
      )}

      <div className="game-table">
        {/* Opponent seats, relative to you: 2 = top, 3 = left, 1 = right */}
        {([['top', 2], ['left', 3], ['right', 1]] as const).map(([pos, offset]) => {
          const idx = (yourPlayerIndex + offset) % 4
          const handSize = gameState.other_hands[idx]
          const isActive = isBiddingPhase
            ? gameState.current_bidder === idx
            : !gameState.round_complete && gameState.current_player === idx
          return (
            <div
              key={pos}
              className={`player-seat player-${pos} ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'true' : undefined}
            >
              <div className="player-name">{playerNames[idx] || t('game.playerN', { n: idx + 1 })}</div>
              {handSize !== null && handSize !== undefined && handSize > 0 && (
                <div className="card-stack" aria-hidden="true">
                  {Array.from({ length: Math.min(handSize, 8) }).map((_, i) => (
                    <span key={i} className="card-back" />
                  ))}
                </div>
              )}
              <div className="player-cards">
                {handSize !== null && handSize !== undefined ? t('game.cardsCount', { count: handSize }) : '?'}
              </div>
              {gameState.declarer_index === idx && !isBiddingPhase && (
                <span className="seat-chip">{formatContractLabel(
                  gameState.contract || gameState.highest_bid?.contract_type,
                  gameState.called_ace || gameState.highest_bid?.called_ace,
                  gameState.trump_suit || gameState.highest_bid?.trump_suit,
                  suitLabels,
                  t('game.aceWord')
                )}</span>
              )}
            </div>
          )
        })}

        {/* Center - Trick Display */}
        <div className="table-center">
          {isBiddingPhase ? (
            <div className="bidding-status">
              <div className="current-bidder">
                {gameState.current_bidder === yourPlayerIndex 
                  ? t('game.yourTurnToBid')
                  : t('game.turnToBid', { name: playerNames[gameState.current_bidder ?? 0] })}
              </div>
              {gameState.highest_bid && (
                <div className="highest-bid">
                  {t('game.highestBid', { 
                    contract: formatContractLabel(
                      gameState.highest_bid.contract_type,
                      gameState.highest_bid.called_ace,
                      gameState.highest_bid.trump_suit,
                      suitLabels,
                      t('game.aceWord')
                    )
                  })}
                </div>
              )}
              <div className="passes-count">{t('game.passes', { count: gameState.passes_in_a_row })}</div>
              {reshuffleNotice && (
                <div className="reshuffle-hint">{t('game.reshuffled')}</div>
              )}
            </div>
          ) : (
            <div className="trick-display">
              {shownTrick.map((card) => (
                <Card key={`${card.suit}-${card.rank}`} card={card} disabled={true} />
              ))}
              {shownTrick.length === 0 && (
                <div className="empty-trick">{t('game.noCardsPlayed')}</div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Player - You */}
        <div className={`player-seat player-bottom ${isYourBidTurn || isYourPlayTurn ? 'active' : ''}`}>
          <div className="player-name">{t('game.youNamed', { name: playerNames[yourPlayerIndex] })}</div>
          {(isYourBidTurn || isYourPlayTurn) && <div className="turn-cue">{t('game.yourTurnCue')}</div>}
        </div>
      </div>

      {/* Bidding UI - Show cards during bidding so players can decide */}
      {isBiddingPhase && (
        <div className="your-hand-section">
          <h3>{t('game.yourHand')} - {t('game.chooseBid')}</h3>
          <CardHand
            cards={playerHand}
            onCardClick={() => {}} // Cards not clickable during bidding
            disabled={true}
            selectedCard={null}
            sortable={true}
            autoSort={autoSortCards}
            contractType={gameState.contract}
            trumpSuit={gameState.trump_suit || gameState.highest_bid?.trump_suit}
          />
        </div>
      )}

      {isBiddingPhase && isYourBidTurn && (
        <div className="bidding-panel">
          <h3>{t('game.makeYourBid')}</h3>
          <div className="contract-options">
            <button
              className={`contract-btn ${selectedContract === 'Rufer' ? 'selected' : ''} ${!canBid('Rufer') ? 'disabled' : ''}`}
              onClick={() => {
                setSelectedContract('Rufer')
                setSelectedTrump('')
              }}
              aria-pressed={selectedContract === 'Rufer'}
              disabled={!canBid('Rufer')}
            >
              {t('game.contracts.rufer')}
            </button>
            <button
              className={`contract-btn ${selectedContract === 'Wenz' && !selectedTrump ? 'selected' : ''} ${!canBid('Wenz') ? 'disabled' : ''}`}
              onClick={() => {
                setSelectedContract('Wenz')
                setSelectedTrump('')
                setSelectedCalledAce('')
              }}
              aria-pressed={selectedContract === 'Wenz' && !selectedTrump}
              disabled={!canBid('Wenz')}
            >
              {t('game.contracts.wenz')}
            </button>
            <div className="solo-group">
              <span>{t('game.contracts.suitedWenz')}:</span>
              {['Eichel', 'Gras', 'Herz', 'Schellen'].map(suit => (
                <button
                  key={`wenz-${suit}`}
                  className={`contract-btn solo ${selectedContract === 'Wenz' && selectedTrump === suit ? 'selected' : ''} ${!canBid('Wenz', suit) ? 'disabled' : ''}`}
                  onClick={() => {
                    setSelectedContract('Wenz')
                    setSelectedTrump(suit)
                    setSelectedCalledAce('')
                  }}
                  aria-pressed={selectedContract === 'Wenz' && selectedTrump === suit}
                  disabled={!canBid('Wenz', suit)}
                >
                  {t(`game.suits.${suit.toLowerCase()}`)}
                </button>
              ))}
            </div>
            <div className="solo-group">
              <span>{t('game.contracts.solo')}:</span>
              {['Eichel', 'Gras', 'Herz', 'Schellen'].map(suit => (
                <button
                  key={suit}
                  className={`contract-btn solo ${selectedContract === 'Solo' && selectedTrump === suit ? 'selected' : ''} ${!canBid('Solo', suit) ? 'disabled' : ''}`}
                  onClick={() => {
                    setSelectedContract('Solo')
                    setSelectedTrump(suit)
                    setSelectedCalledAce('')
                  }}
                  aria-pressed={selectedContract === 'Solo' && selectedTrump === suit}
                  disabled={!canBid('Solo', suit)}
                >
                  {t(`game.suits.${suit.toLowerCase()}`)}
                </button>
              ))}
            </div>
          </div>
          {selectedContract === 'Rufer' && (
            <div className="called-ace-select">
              <label htmlFor="called-ace-select">{t('game.calledAce')}:</label>
              <select
                id="called-ace-select"
                value={selectedCalledAce}
                onChange={(e) => setSelectedCalledAce(e.target.value)}
              >
                <option value="">{t('game.selectCalledAce')}</option>
                {callableAceSuits.map(suit => (
                  <option key={suit} value={suit}>{t(`game.suits.${suit.toLowerCase()}`)}</option>
                ))}
              </select>
              {callableAceSuits.length === 0 && (
                <p className="called-ace-hint">{t('game.noCallableAces')}</p>
              )}
            </div>
          )}
          <div className="bidding-actions">
            <button
              type="button"
              className="bid-btn"
              onClick={handleBid}
              disabled={
                !selectedContract ||
                (selectedContract === 'Rufer' && !selectedCalledAce) ||
                (selectedContract === 'Rufer' && callableAceSuits.length === 0) ||
                (selectedContract === 'Solo' && !selectedTrump)
              }
            >
              {t('common.makeBid')}
            </button>
            <button type="button" className="pass-btn" onClick={handlePassBid}>
              {t('common.pass')}
            </button>
          </div>
        </div>
      )}

      {/* Your Hand */}
      {!isBiddingPhase && (
        <div className="your-hand-section">
          <CardHand
            cards={playerHand}
            onCardClick={handleCardClick}
            disabled={!isYourPlayTurn}
            selectedCard={selectedCard}
            sortable={true}
            autoSort={autoSortCards}
            contractType={gameState.contract}
            trumpSuit={gameState.trump_suit || gameState.highest_bid?.trump_suit}
          />
        </div>
      )}

      <button type="button" onClick={handleLeaveGame} className="game-leave-btn">
        {t('common.home')}
      </button>

      {!roundResult && gameState.round_complete && (
        <div className="round-result-overlay" role="dialog" aria-labelledby="round-result-title">
          <div className="round-result-panel">
            <h2 id="round-result-title">{t('game.roundComplete')}</h2>
            <div className="round-result-actions">
              <button
                type="button"
                className="round-result-btn round-result-btn-primary"
                onClick={handlePlayAgain}
                disabled={playAgainReady}
              >
                {playAgainReady
                  ? t('game.playAgainWaiting', { count: displayPlayAgainCount, total: displayPlayAgainTotal })
                  : t('game.playAgain')}
              </button>
              <button type="button" className="round-result-btn" onClick={() => navigate('/dashboard')}>
                {t('game.backToDashboard')}
              </button>
            </div>
          </div>
        </div>
      )}

      {roundResult && (
        <div className="round-result-overlay" role="dialog" aria-labelledby="round-result-title">
          <div className="round-result-panel">
            <h2 id="round-result-title">{t('game.roundComplete')}</h2>
            {roundResult.contract && (
              <p className="round-result-contract">
                {formatContractLabel(
                  roundResult.contract,
                  roundResult.called_ace,
                  roundResult.trump_suit,
                  suitLabels,
                  t('game.aceWord')
                )}
              </p>
            )}
            <p className="round-result-outcome">
              {roundResult.scores.won ? t('game.declarerWon') : t('game.opponentsWon')}
            </p>
            {roundResult.declarer_name && (
              <p>{t('game.declarer', { name: roundResult.declarer_name })}</p>
            )}
            <p>{t('game.teamPoints', { points: roundResult.scores.team_points })}</p>
            <p>{t('game.opponentPoints', { points: roundResult.scores.opponents_points })}</p>
            <p>{t('game.gamePoints', { points: roundResult.game_points })}</p>
            {roundResult.scores.schneider && <p className="round-result-bonus">{t('game.schneider')}</p>}
            {roundResult.scores.schwarz && <p className="round-result-bonus">{t('game.schwarz')}</p>}
            {roundResult.player_scores && (
              <ul className="round-result-players">
                {roundResult.player_scores.map((ps) => (
                  <li key={ps.name}>
                    {t('game.playerPoints', { name: ps.name, points: ps.points, tricks: ps.tricks })}
                  </li>
                ))}
              </ul>
            )}
            <div className="round-result-actions">
              <button
                type="button"
                className="round-result-btn round-result-btn-primary"
                onClick={handlePlayAgain}
                disabled={playAgainReady}
              >
                {playAgainReady
                  ? t('game.playAgainWaiting', { count: displayPlayAgainCount, total: displayPlayAgainTotal })
                  : t('game.playAgain')}
              </button>
              <button type="button" className="round-result-btn" onClick={() => navigate('/dashboard')}>
                {t('game.backToDashboard')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default GameBoard

