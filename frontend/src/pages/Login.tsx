import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import './Login.css'

// Use same backend base URL logic as API client
const API_BASE_URL = import.meta.env.VITE_BACKEND_HTTP_URL
  ? `${import.meta.env.VITE_BACKEND_HTTP_URL}/api`
  : '/api'

function Login() {
  const { t } = useTranslation()
  const [isLogin, setIsLogin] = useState(true)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [guestError, setGuestError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [guestName, setGuestName] = useState('')
  const navigate = useNavigate()

  const switchTab = (login: boolean) => {
    setIsLogin(login)
    setError('')
    setFieldErrors({})
  }

  const handleGuest = async () => {
    setError('')
    setGuestError('')
    setLoading(true)
    try {
      const response = await fetch(`${API_BASE_URL}/auth/guest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ display_name: guestName.trim() || null }),
      })
      const data = await response.json()
      if (!response.ok || !data.access_token) {
        throw new Error(data.detail || t('guest.failed'))
      }
      localStorage.setItem('token', data.access_token)
      navigate('/')
    } catch (err: any) {
      setGuestError(err.message || t('guest.failed'))
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setGuestError('')
    const missing: Record<string, string> = {}
    if (!username.trim()) missing.username = t('login.fieldRequired')
    if (!isLogin && !email.trim()) missing.email = t('login.fieldRequired')
    if (!password) missing.password = t('login.fieldRequired')
    setFieldErrors(missing)
    if (Object.keys(missing).length > 0) return
    setLoading(true)

    try {
      const url = isLogin
        ? `${API_BASE_URL}/auth/login`
        : `${API_BASE_URL}/auth/register`
      const body = isLogin
        ? new URLSearchParams({ username, password })
        : JSON.stringify({ username, email, password })

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': isLogin
            ? 'application/x-www-form-urlencoded'
            : 'application/json',
        },
        body,
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || t('login.authenticationFailed'))
      }

      // Both login and register return token
      if (data.access_token) {
        localStorage.setItem('token', data.access_token)
        navigate('/')
      } else {
        throw new Error(t('login.noAccessToken'))
      }
    } catch (err: any) {
      setError(err.message || t('login.errorOccurred'))
    } finally {
      setLoading(false)
    }
  }

  const field = (name: 'username' | 'email' | 'password') => ({
    'aria-invalid': fieldErrors[name] ? true : undefined,
    'aria-describedby': fieldErrors[name] ? `${name}-error` : undefined,
  })
  const fieldError = (name: string) =>
    fieldErrors[name] ? (
      <p id={`${name}-error`} className="field-error">
        {fieldErrors[name]}
      </p>
    ) : null
  const summary = Object.keys(fieldErrors).length > 0 ? t('login.fieldRequired') : error

  return (
    <div className="login-page">
      <div className="login-container">
        <h1 className="login-logo">{t('login.title')}</h1>

        <div className="guest-section">
          <div className="form-group">
            <label htmlFor="guest-name">{t('guest.guestName')}</label>
            <input
              id="guest-name"
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              maxLength={20}
              autoComplete="nickname"
              aria-describedby="guest-hint"
            />
          </div>
          <button
            type="button"
            className="btn-primary guest-button"
            onClick={handleGuest}
            disabled={loading}
          >
            {t('guest.playAsGuest')}
          </button>
          <p id="guest-hint" className="guest-hint">{t('guest.guestHint')}</p>
          {guestError && <div className="error-message" role="alert">{guestError}</div>}
        </div>

        <div className="auth-divider" role="separator">
          <span>{t('guest.or')}</span>
        </div>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            id="tab-login"
            aria-selected={isLogin}
            aria-controls="auth-panel"
            tabIndex={isLogin ? 0 : -1}
            className={isLogin ? 'active' : ''}
            onClick={() => switchTab(true)}
          >
            {t('login.login')}
          </button>
          <button
            type="button"
            role="tab"
            id="tab-register"
            aria-selected={!isLogin}
            aria-controls="auth-panel"
            tabIndex={!isLogin ? 0 : -1}
            className={!isLogin ? 'active' : ''}
            onClick={() => switchTab(false)}
          >
            {t('login.register')}
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="auth-form"
          id="auth-panel"
          role="tabpanel"
          aria-labelledby={isLogin ? 'tab-login' : 'tab-register'}
          noValidate
        >
          <div className="auth-form-body">
            <div className="form-group">
              <label htmlFor="username">{t('login.username')}</label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                {...field('username')}
              />
              {fieldError('username')}
            </div>

            {!isLogin && (
              <div className="form-group">
                <label htmlFor="email">{t('login.email')}</label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  {...field('email')}
                />
                {fieldError('email')}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="password">{t('login.password')}</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                {...field('password')}
              />
              {fieldError('password')}
            </div>
          </div>

          {summary && <div className="error-message" role="alert">{summary}</div>}

          <button type="submit" className="btn-secondary submit-button" disabled={loading}>
            {loading ? t('common.loading') : isLogin ? t('login.login') : t('login.register')}
          </button>
        </form>

        <Link to="/" className="back-link-text">
          {t('common.backToHome')}
        </Link>
      </div>
    </div>
  )
}

export default Login
