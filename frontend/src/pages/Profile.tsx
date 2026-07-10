import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import './Profile.css'

interface UserProfile {
  id: number
  username: string
  email: string
  avatar?: string
}

function Profile() {
  const { t } = useTranslation()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [preferences, setPreferences] = useState({
    card_sort: 'trump',
    auto_sort_cards: true,
  })
  const navigate = useNavigate()

  useEffect(() => {
    loadProfile()
    try {
      const saved = localStorage.getItem('userPreferences')
      if (saved) {
        const prefs = JSON.parse(saved)
        setPreferences({
          card_sort: prefs.card_sort || 'trump',
          auto_sort_cards: prefs.auto_sort_cards !== false,
        })
      }
    } catch {
      // ignore
    }
  }, [])

  const updatePreference = (key: string, value: string | boolean) => {
    const newPrefs = { ...preferences, [key]: value }
    setPreferences(newPrefs)
    try {
      const existing = JSON.parse(localStorage.getItem('userPreferences') || '{}')
      const merged = { ...existing, ...newPrefs }
      localStorage.setItem('userPreferences', JSON.stringify(merged))
      window.dispatchEvent(new Event('storage'))
    } catch {
      localStorage.setItem('userPreferences', JSON.stringify(newPrefs))
    }
  }

  const loadProfile = async () => {
    const token = localStorage.getItem('token')
    if (!token) {
      navigate('/login')
      return
    }

    try {
      const response = await fetch('/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (!response.ok) {
        throw new Error('Failed to load profile')
      }

      const data = await response.json()
      setProfile(data)
    } catch (err: any) {
      console.error('Failed to load profile:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    navigate('/')
  }

  const getInitials = (username: string) => {
    return username.substring(0, 2).toUpperCase()
  }

  if (loading) {
    return (
      <div className="profile-page">
        <div className="profile-container">
          <p>{t('profile.loading')}</p>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="profile-page">
        <div className="profile-container">
          <p>{t('profile.loginRequired')}</p>
          <Link to="/login" className="profile-button">{t('common.login')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="profile-page">
      <div className="profile-container">
        <nav className="page-nav">
          <Link to="/dashboard" className="page-nav-link">{t('common.home')}</Link>
        </nav>

        <h1>{t('profile.title')}</h1>

        <div className="profile-header">
          <div className="avatar-large">
            {profile.avatar ? (
              <img src={profile.avatar} alt={profile.username} />
            ) : (
              <div className="avatar-placeholder">
                {getInitials(profile.username)}
              </div>
            )}
          </div>
          <div className="profile-info">
            <h2>{profile.username}</h2>
            <p className="profile-email">{profile.email}</p>
          </div>
        </div>

        <div className="profile-sections">
          <section className="profile-section">
            <h3>{t('profile.accountSettings')}</h3>
            <div className="settings-list">
              <div className="setting-item">
                <label>{t('login.username')}</label>
                <input type="text" value={profile.username} disabled />
              </div>
              <div className="setting-item">
                <label>{t('login.email')}</label>
                <input type="email" value={profile.email} disabled />
              </div>
            </div>
          </section>

          <section className="profile-section">
            <h3>{t('profile.preferences')}</h3>
            <div className="settings-list">
              <div className="setting-item">
                <label>{t('profile.cardSortPreference')}</label>
                <select
                  value={preferences.card_sort}
                  onChange={(e) => updatePreference('card_sort', e.target.value)}
                >
                  <option value="suit">{t('settings.bySuit')}</option>
                  <option value="rank">{t('settings.byRank')}</option>
                  <option value="trump">{t('settings.trumpsFirst')}</option>
                </select>
              </div>
              <div className="setting-item">
                <label>{t('profile.autoSortCards')}</label>
                <input
                  type="checkbox"
                  checked={preferences.auto_sort_cards}
                  onChange={(e) => updatePreference('auto_sort_cards', e.target.checked)}
                />
              </div>
            </div>
          </section>
        </div>

        <div className="profile-actions">
          <Link to="/stats" className="profile-button">
            {t('profile.viewStatistics')}
          </Link>
          <button onClick={handleLogout} className="profile-button logout">
            {t('common.logout')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default Profile
