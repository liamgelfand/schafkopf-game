import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import './SettingsSidebar.css'

interface SettingsSidebarProps {
  isOpen: boolean
  onClose: () => void
}

function SettingsSidebar({ isOpen, onClose }: SettingsSidebarProps) {
  const { t, i18n } = useTranslation()
  const [preferences, setPreferences] = useState({
    card_sort: 'trump',
    auto_sort_cards: true,
    language: i18n.language || 'en'
  })

  useEffect(() => {
    loadPreferences()
  }, [])

  const loadPreferences = () => {
    const saved = localStorage.getItem('userPreferences')
    const savedLanguage = localStorage.getItem('language')
    if (saved) {
      try {
        const prefs = JSON.parse(saved)
        setPreferences(prefs)
        // Sync language with i18n
        if (prefs.language && prefs.language !== i18n.language) {
          i18n.changeLanguage(prefs.language)
        }
      } catch (err) {
        console.error('Failed to load preferences:', err)
      }
    } else if (savedLanguage) {
      // If no preferences but language is set, use it
      setPreferences(prev => ({ ...prev, language: savedLanguage }))
      i18n.changeLanguage(savedLanguage)
    }
  }

  const updatePreference = (key: string, value: any) => {
    const newPrefs = { ...preferences, [key]: value }
    setPreferences(newPrefs)
    localStorage.setItem('userPreferences', JSON.stringify(newPrefs))
    window.dispatchEvent(new Event('storage'))
    
    // If language changed, update i18n
    if (key === 'language') {
      i18n.changeLanguage(value)
      localStorage.setItem('language', value)
    }
  }

  if (!isOpen) return null

  return (
    <>
      <div className="settings-overlay" onClick={onClose} />
      <div className="settings-sidebar" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="settings-header">
          <h2 id="settings-title">{t('settings.title')}</h2>
          <button type="button" className="close-button" aria-label={t('common.close')} onClick={onClose}>×</button>
        </div>

        <div className="settings-content">
          <section className="settings-section">
            <h3>{t('settings.gamePreferences')}</h3>
            <div className="setting-item">
              <label htmlFor="setting-card-sort">{t('settings.cardSort')}</label>
              <select
                id="setting-card-sort"
                value={preferences.card_sort}
                onChange={(e) => updatePreference('card_sort', e.target.value)}
              >
                <option value="suit">{t('settings.bySuit')}</option>
                <option value="rank">{t('settings.byRank')}</option>
                <option value="trump">{t('settings.trumpsFirst')}</option>
              </select>
            </div>
            <div className="setting-item">
              <label>
                <input
                  type="checkbox"
                  checked={preferences.auto_sort_cards}
                  onChange={(e) => updatePreference('auto_sort_cards', e.target.checked)}
                />
                {t('settings.autoSortCards')}
              </label>
            </div>
          </section>

          <section className="settings-section">
            <h3>{t('settings.language')}</h3>
            <div className="setting-item">
              <label htmlFor="setting-language">{t('settings.language')}</label>
              <select
                id="setting-language"
                value={preferences.language}
                onChange={(e) => updatePreference('language', e.target.value)}
              >
                <option value="en">English</option>
                <option value="de">Deutsch</option>
                <option value="fr">Français</option>
                <option value="es">Español</option>
                <option value="zh">中文</option>
              </select>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}

export default SettingsSidebar

