import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

function SignUpPrompt() {
  const { t } = useTranslation()
  const handleSignUp = () => localStorage.removeItem('token')
  return (
    <div className="signup-prompt">
      <p>{t('guest.signUpToSave')}</p>
      <Link to="/login" onClick={handleSignUp} className="secondary-button">
        {t('guest.signUp')}
      </Link>
    </div>
  )
}

export default SignUpPrompt
