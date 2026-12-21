import { getSession } from '../game/session'
import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createRoom, listRooms, joinRoom, joinRoomByCode, setReady, startGame, getRoom, leaveRoom as leaveRoomAPI } from '../game/api'
import './Lobby.css'

interface Player {
  user_id: number | string
  username: string
  ready: boolean
}

interface GameRoom {
  id: string
  creator_id: number | string
  players: Player[]
  max_players: number
  status: 'waiting' | 'starting' | 'in_progress'
  created_at: string
  is_private?: boolean
  room_code?: string
}

interface CurrentUser {
  id: number | string
  username: string
  email: string
}

function Lobby() {
  const { t } = useTranslation()
  const [rooms, setRooms] = useState<GameRoom[]>([])
  const [currentRoom, setCurrentRoom] = useState<GameRoom | null>(null)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showJoinByCode, setShowJoinByCode] = useState(false)
  const [roomCodeInput, setRoomCodeInput] = useState('')
  const [codeCopied, setCodeCopied] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      navigate('/login')
      return
    }

    loadCurrentUser()
    loadRooms()
    
    // Check if we have a room ID in URL params
    const urlParams = new URLSearchParams(window.location.search)
    const roomId = urlParams.get('room')
    if (roomId && !currentRoom) {
      // Try to join or get the room
      joinRoomHandler(roomId).catch(err => {
        console.log('Room join result:', err)
      })
    }
  }, [])

  // Separate effect for polling when in a room
  useEffect(() => {
    if (!currentRoom) return
    
    const interval = setInterval(() => {
      refreshRoom()
    }, 2000)
    
    return () => clearInterval(interval)
  }, [currentRoom?.id]) // Only depend on room ID, not the whole object

  // Auto-navigate to game when it starts
  useEffect(() => {
    if (currentRoom && currentRoom.status === 'in_progress') {
      navigate(`/game?room=${currentRoom.id}`)
    }
  }, [currentRoom?.status, currentRoom?.id, navigate])

  const loadCurrentUser = async () => {
    const token = localStorage.getItem('token')
    if (!token) return

    const session = getSession()
    if (session?.isGuest) {
      // Guests have no /auth/me; identity comes from the signed token
      setCurrentUser({ id: session.id, username: session.username, email: '' })
      return
    }

    try {
      const response = await fetch('/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const userData = await response.json()
        setCurrentUser({
          id: userData.id,
          username: userData.username,
          email: userData.email
        })
      }
    } catch (err) {
      console.error('Failed to load current user:', err)
    }
  }

  const loadRooms = async () => {
    try {
      const data = await listRooms()
      setRooms(data.rooms || [])
    } catch (err: any) {
      console.error('Failed to load rooms:', err)
      setError(err.message)
    }
  }

  const refreshRoom = async () => {
    if (!currentRoom) return
    try {
      const room = await getRoom(currentRoom.id)
      
      // If room was deleted or doesn't exist, clear local state
      if (!room) {
        setCurrentRoom(null)
        navigate('/lobby', { replace: true })
        await loadRooms()
        return
      }
      
      setCurrentRoom(room)
      
      // If game started, navigate to game
      if (room.status === 'in_progress') {
        navigate(`/game?room=${room.id}`)
      }
    } catch (err: any) {
      // If room was deleted, clear local state
      if (err.message?.includes('404') || err.message?.includes('not found')) {
        setCurrentRoom(null)
        navigate('/lobby', { replace: true })
        await loadRooms()
      } else {
        console.error('Failed to refresh room:', err)
      }
    }
  }

  const createRoomHandler = async (isPrivate: boolean = false) => {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      if (!token) {
        navigate('/login')
        return
      }

      const newRoom = await createRoom('Game Room', isPrivate)
      setCurrentRoom(newRoom)
      await loadRooms()
      navigate(`/lobby?room=${newRoom.id}`, { replace: true })
    } catch (err: any) {
      setError(err.message || t('errors.failedToCreateRoom'))
    } finally {
      setLoading(false)
    }
  }

  const joinByCodeHandler = async () => {
    if (!roomCodeInput.trim()) {
      setError(t('lobby.roomCodeRequired'))
      return
    }

    setLoading(true)
    setError('')
    try {
      const room = await joinRoomByCode(roomCodeInput.trim().toUpperCase())
      setCurrentRoom(room)
      await loadRooms()
      setShowJoinByCode(false)
      setRoomCodeInput('')
      navigate(`/lobby?room=${room.id}`, { replace: true })
      setTimeout(() => refreshRoom(), 500)
    } catch (err: any) {
      setError(err.message || t('errors.failedToJoinRoom'))
    } finally {
      setLoading(false)
    }
  }

  const joinRoomHandler = async (roomId: string) => {
    setLoading(true)
    setError('')
    try {
      const room = await joinRoom(roomId)
      setCurrentRoom(room)
      await loadRooms()
      navigate(`/lobby?room=${roomId}`, { replace: true })
      setTimeout(() => refreshRoom(), 500)
    } catch (err: any) {
      if (err.message?.includes('already')) {
        const room = await getRoom(roomId)
        setCurrentRoom(room)
        navigate(`/lobby?room=${roomId}`, { replace: true })
      } else {
        setError(err.message || t('errors.failedToJoinRoom'))
      }
    } finally {
      setLoading(false)
    }
  }

  const toggleReady = async () => {
    if (!currentRoom || !currentUser) return
    
    const isReady = currentRoom.players.find(p => p.user_id === currentUser.id)?.ready || false
    
    try {
      const room = await setReady(currentRoom.id, !isReady)
      setCurrentRoom(room)
      // Also refresh rooms list to update other players' views
      await loadRooms()
    } catch (err: any) {
      setError(err.message || t('errors.failedToSetReady'))
      // Refresh room state on error
      refreshRoom()
    }
  }

  const startGameHandler = async () => {
    if (!currentRoom) return
    
    setLoading(true)
    try {
      await startGame(currentRoom.id)
      navigate(`/game?room=${currentRoom.id}`)
    } catch (err: any) {
      setError(err.message || t('errors.failedToStartGame'))
    } finally {
      setLoading(false)
    }
  }

  const leaveRoom = async () => {
    if (!currentRoom) return
    
    setLoading(true)
    try {
      await leaveRoomAPI(currentRoom.id)
      setCurrentRoom(null)
      await loadRooms()
      navigate('/lobby', { replace: true })
    } catch (err: any) {
      if (err.message?.includes('404') || err.message?.includes('not found')) {
        setCurrentRoom(null)
        await loadRooms()
        navigate('/lobby', { replace: true })
      } else {
        setError(err.message || t('errors.failedToLeaveRoom'))
      }
    } finally {
      setLoading(false)
    }
  }

  const copyRoomCode = () => {
    if (!currentRoom?.room_code) return
    navigator.clipboard.writeText(currentRoom.room_code)
    setCodeCopied(true)
    setTimeout(() => setCodeCopied(false), 2500)
  }

  const LobbyNav = () => (
    <nav className="page-nav">
      <Link to="/dashboard" className="page-nav-link">{t('common.home')}</Link>
    </nav>
  )

  if (currentRoom) {
    const isCreator = currentUser && currentRoom.creator_id === currentUser.id
    const currentPlayer = currentRoom.players.find(p => 
      currentUser && p.user_id === currentUser.id
    )
    const allReady = currentRoom.players.length === currentRoom.max_players && 
                     currentRoom.players.every(p => p.ready)

    return (
      <div className="lobby-page">
        <div className="lobby-container">
          <LobbyNav />
          <h1>{t('lobby.gameRoom')}</h1>
          {error && <div className="error-message" role="alert">{error}</div>}
          
          <div className="room-players">
            <h3>{t('common.players')} ({currentRoom.players.length}/{currentRoom.max_players})</h3>
            <ul className="seat-grid" aria-label={t('common.players')}>
              {Array.from({ length: currentRoom.max_players }).map((_, i) => {
                const player = currentRoom.players[i]
                const pos = ['bottom', 'left', 'top', 'right'][i] ?? 'bottom'
                if (!player) {
                  return (
                    <li key={`empty-${i}`} className={`seat-slot seat-${pos} empty`}>
                      <span className="seat-name">{t('lobby.emptySeat')}</span>
                      <span className="seat-status">
                        {currentRoom.is_private && currentRoom.room_code
                          ? t('lobby.invite')
                          : t('lobby.waitingForPlayer')}
                      </span>
                    </li>
                  )
                }
                const isMe = currentUser && player.user_id === currentUser.id
                return (
                  <li key={player.user_id} className={`seat-slot seat-${pos} ${player.ready ? 'is-ready' : ''}`}>
                    <span className="seat-name">
                      {player.username}
                      {isMe && <span className="seat-me"> ({t('lobby.you')})</span>}
                    </span>
                    {player.user_id === currentRoom.creator_id && (
                      <span className="seat-host">{t('lobby.host')}</span>
                    )}
                    {player.ready ? (
                      <span className="ready-badge">{t('common.ready')}</span>
                    ) : (
                      <span className="not-ready-badge">{t('common.notReady')}</span>
                    )}
                  </li>
                )
              })}
              <li className="seat-table" aria-hidden="true" />
            </ul>
            {/* Debug info - remove in production */}
            {import.meta.env.MODE === 'development' && (
              <div className="lobby-debug">
                Debug: Creator ID: {currentRoom.creator_id}, Your ID: {currentUser?.id}, 
                Is Creator: {isCreator ? t('common.yes') : t('common.no')}, 
                All Ready: {allReady ? t('common.yes') : t('common.no')} 
                ({currentRoom.players.filter(p => p.ready).length}/{currentRoom.players.length} {t('common.ready').toLowerCase()})
              </div>
            )}
          </div>

          {currentRoom.is_private && currentRoom.room_code && (
            <div className="room-code-display">
              <h4>{t('lobby.roomCode')}</h4>
              <div className="room-code-box">
                <span className="room-code-text">{currentRoom.room_code}</span>
                <button 
                  className="copy-code-button"
                  onClick={copyRoomCode}
                >
                  {t('lobby.copyCode')}
                </button>
              </div>
              {codeCopied && (
                <p className="copy-toast" role="status">{t('lobby.roomCodeCopied')}</p>
              )}
              <p className="room-code-hint">{t('lobby.shareCodeHint')}</p>
            </div>
          )}

          <div className="room-actions">
            {currentPlayer && (
              <button 
                onClick={toggleReady} 
                className={`ready-button ${currentPlayer.ready ? 'ready' : ''}`}
                disabled={loading}
              >
                {currentPlayer.ready ? t('common.cancel') : t('common.ready')}
              </button>
            )}
            
            {isCreator && (
              <button 
                onClick={startGameHandler} 
                className="start-game-button"
                disabled={loading || !allReady}
                aria-describedby={allReady ? undefined : 'start-hint'}
              >
                {loading ? t('common.starting') : t('lobby.startGame')}
              </button>
            )}
            {isCreator && !allReady && (
              <p id="start-hint" className="start-hint">{t('lobby.needAllReady')}</p>
            )}
            
            <button onClick={leaveRoom} className="leave-button">
              {t('common.leaveRoom')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="lobby-page">
      <div className="lobby-container">
        <LobbyNav />
        <h1>{t('lobby.title')}</h1>
        <p className="lobby-subtitle">{t('lobby.joinOrCreate')}</p>
        
        <div className="room-creation-buttons">
          <button 
            onClick={() => createRoomHandler(false)} 
            className="create-room-button" 
            disabled={loading}
          >
            {loading ? t('common.creating') : t('lobby.createPublicRoom')}
          </button>
          <button 
            onClick={() => createRoomHandler(true)} 
            className="create-room-button private btn-secondary" 
            disabled={loading}
          >
            {loading ? t('common.creating') : t('lobby.createPrivateRoom')}
          </button>
          <button 
            onClick={() => setShowJoinByCode(!showJoinByCode)} 
            className="join-by-code-button" 
            disabled={loading}
          >
            {showJoinByCode ? t('lobby.cancel') : t('lobby.joinByCode')}
          </button>
        </div>

        {showJoinByCode && (
          <div className="join-by-code-section">
            <input
              type="text"
              placeholder={t('lobby.enterRoomCode')}
              value={roomCodeInput}
              onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
              className="room-code-input"
              aria-label={t('lobby.enterRoomCode')}
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={6}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  joinByCodeHandler()
                }
              }}
            />
            <button 
              onClick={joinByCodeHandler} 
              className="join-code-button"
              disabled={loading || !roomCodeInput.trim()}
            >
              {t('common.join')}
            </button>
          </div>
        )}

        {error && <div className="error-message" role="alert">{error}</div>}
        
        <div className="rooms-list">
          <h3>{t('lobby.availableRooms')}</h3>
          {rooms.length === 0 ? (
            <p className="no-rooms">{t('lobby.noOpenTables')}</p>
          ) : (
            rooms.map((room) => {
              const host = room.players.find((p) => p.user_id === room.creator_id)
              const full = room.players.length >= room.max_players
              return (
                <div key={room.id} className="room-item">
                  <div className="room-info">
                    <span className="room-name">{host?.username ?? `${t('lobby.room')} ${room.id.substring(0, 8)}`}</span>
                    <span className="room-meta">
                      {t('lobby.host')} · {t('lobby.seatsFilled', { filled: room.players.length, max: room.max_players })}
                    </span>
                  </div>
                  <span className="room-seats tabular" aria-hidden="true">
                    {room.players.length}/{room.max_players}
                  </span>
                  <button 
                    onClick={() => joinRoomHandler(room.id)} 
                    className="join-button"
                    disabled={full || loading}
                  >
                    {t('common.join')}
                  </button>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

export default Lobby

