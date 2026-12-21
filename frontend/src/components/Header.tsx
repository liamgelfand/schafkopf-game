import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getSession } from '../game/session'
import LanguageSelector from './LanguageSelector'
import './Header.css'

function Header() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const handleLogout = () => {
    localStorage.removeItem('token')
    navigate('/')
    // Reload to clear any cached state
    window.location.reload()
  }

  const session = getSession()
  const username = session?.username ?? null

  if (!token) {
    return null // Don't show header if not logged in
  }

  return (
    <header className="app-header">
      <div className="header-container">
        <Link to="/dashboard" className="header-logo">
          <h2>Schafkopf</h2>
        </Link>
        
        <div className="header-user">
          <LanguageSelector />
          <span className="header-username">
            <strong>{username}</strong>
            {session?.isGuest && <em className="header-guest-badge"> ({t('guest.badge')})</em>}
          </span>
          {session?.isGuest && (
            <Link to="/login" onClick={() => localStorage.removeItem('token')} className="header-signup">
              {t('guest.signUp')}
            </Link>
          )}
          <button onClick={handleLogout} className="header-logout">
            {t('common.logout')}
          </button>
        </div>
      </div>
    </header>
  )
}

export default Header

