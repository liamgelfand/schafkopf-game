import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import './Stats.css'

interface GameHistory {
  id: string
  contractType: string
  won: boolean
  points: number
  schneider: boolean
  schwarz: boolean
  date: string
}

interface PlayerStats {
  gamesPlayed: number
  gamesWon: number
  winRate: number
  totalPoints: number
  schneiderCount: number
  schwarzCount: number
}

function Stats() {
  const { t } = useTranslation()
  const [stats, setStats] = useState<PlayerStats | null>(null)
  const [history, setHistory] = useState<GameHistory[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadStats()
  }, [])

  const loadStats = async () => {
    const token = localStorage.getItem('token')
    if (!token) {
      setStats({
        gamesPlayed: 0,
        gamesWon: 0,
        winRate: 0,
        totalPoints: 0,
        schneiderCount: 0,
        schwarzCount: 0,
      })
      setHistory([])
      setLoading(false)
      return
    }

    try {
      const statsResponse = await fetch('/api/stats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (statsResponse.ok) {
        const statsData = await statsResponse.json()
        setStats({
          gamesPlayed: statsData.gamesPlayed || 0,
          gamesWon: statsData.gamesWon || 0,
          winRate: statsData.winRate || 0,
          totalPoints: statsData.totalPoints || 0,
          schneiderCount: statsData.schneiderCount || 0,
          schwarzCount: statsData.schwarzCount || 0,
        })
      } else {
        setStats({
          gamesPlayed: 0,
          gamesWon: 0,
          winRate: 0,
          totalPoints: 0,
          schneiderCount: 0,
          schwarzCount: 0,
        })
      }

      const historyResponse = await fetch('/api/history', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (historyResponse.ok) {
        const historyData = await historyResponse.json()
        setHistory(historyData || [])
      } else {
        setHistory([])
      }
    } catch (err) {
      console.error('Failed to load stats:', err)
      setStats({
        gamesPlayed: 0,
        gamesWon: 0,
        winRate: 0,
        totalPoints: 0,
        schneiderCount: 0,
        schwarzCount: 0,
      })
      setHistory([])
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="stats">
        <div className="stats-container">
          <p>{t('stats.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="stats">
      <div className="stats-container">
        <nav className="page-nav">
          <Link to="/dashboard" className="page-nav-link">{t('common.home')}</Link>
        </nav>

        <h1>{t('stats.title')}</h1>

        {stats && (
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">{t('stats.gamesPlayed')}</div>
              <div className="stat-value">{stats.gamesPlayed}</div>
            </div>

            <div className="stat-card">
              <div className="stat-label">{t('stats.gamesWon')}</div>
              <div className="stat-value">{stats.gamesWon}</div>
            </div>

            <div className="stat-card">
              <div className="stat-label">{t('stats.winRate')}</div>
              <div className="stat-value">{stats.winRate}%</div>
            </div>

            <div className="stat-card">
              <div className="stat-label">{t('stats.totalPoints')}</div>
              <div className="stat-value">{stats.totalPoints}</div>
            </div>

            <div className="stat-card">
              <div className="stat-label">{t('stats.schneider')}</div>
              <div className="stat-value">{stats.schneiderCount}</div>
            </div>

            <div className="stat-card">
              <div className="stat-label">{t('stats.schwarz')}</div>
              <div className="stat-value">{stats.schwarzCount}</div>
            </div>
          </div>
        )}

        <div className="history-section">
          <h2>{t('stats.gameHistory')}</h2>
          {history.length === 0 ? (
            <p className="no-history">{t('stats.noHistory')}</p>
          ) : (
            <div className="history-list">
              {history.map((game) => (
                <div key={game.id} className="history-item">
                  <div className="history-main">
                    <span className="history-contract">{game.contractType}</span>
                    <span className={`history-result ${game.won ? 'won' : 'lost'}`}>
                      {game.won ? t('stats.won') : t('stats.lost')}
                    </span>
                  </div>
                  <div className="history-details">
                    <span>{t('stats.points', { count: game.points })}</span>
                    {game.schneider && <span className="badge schneider">{t('stats.schneider')}</span>}
                    {game.schwarz && <span className="badge schwarz">{t('stats.schwarz')}</span>}
                    <span className="history-date">
                      {game.date ? new Date(game.date).toLocaleDateString() : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Stats
