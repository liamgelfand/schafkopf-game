import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import './Tutorial.css'

function Tutorial() {
  const { t } = useTranslation()
  const isLoggedIn = !!localStorage.getItem('token')

  return (
    <div className="tutorial">
      <div className="tutorial-container">
        <nav className="page-nav">
          <Link to={isLoggedIn ? '/dashboard' : '/'} className="page-nav-link">
            {isLoggedIn ? t('common.home') : t('common.backToHome')}
          </Link>
        </nav>

        <h1>{t('tutorial.title')}</h1>

        <section className="tutorial-section">
          <h2>{t('tutorial.overviewTitle')}</h2>
          <p>{t('tutorial.overviewText')}</p>
        </section>

        <section className="tutorial-section">
          <h2>{t('tutorial.deckTitle')}</h2>
          <p>{t('tutorial.deckIntro')}</p>
          <ul>
            <li><strong>{t('tutorial.suitEichel')}</strong> ♠</li>
            <li><strong>{t('tutorial.suitGras')}</strong> ♣</li>
            <li><strong>{t('tutorial.suitHerz')}</strong> ♥</li>
            <li><strong>{t('tutorial.suitSchellen')}</strong> ♦</li>
          </ul>
          <p>{t('tutorial.deckCards')}</p>
        </section>

        <section className="tutorial-section">
          <h2>{t('tutorial.valuesTitle')}</h2>
          <ul>
            <li><strong>{t('tutorial.valueAce')}</strong></li>
            <li><strong>{t('tutorial.valueTen')}</strong></li>
            <li><strong>{t('tutorial.valueKing')}</strong></li>
            <li><strong>{t('tutorial.valueOber')}</strong></li>
            <li><strong>{t('tutorial.valueUnter')}</strong></li>
            <li><strong>{t('tutorial.valueLow')}</strong></li>
          </ul>
          <p>{t('tutorial.valuesTotal')}</p>
        </section>

        <section className="tutorial-section">
          <h2>{t('tutorial.contractsTitle')}</h2>

          <div className="contract-explanation">
            <h3>{t('tutorial.ruferTitle')}</h3>
            <p>{t('tutorial.ruferText')}</p>
            <p><strong>{t('tutorial.ruferTrumps')}</strong></p>
          </div>

          <div className="contract-explanation">
            <h3>{t('tutorial.wenzTitle')}</h3>
            <p>{t('tutorial.wenzText')}</p>
            <p><strong>{t('tutorial.wenzTrumps')}</strong></p>
          </div>

          <div className="contract-explanation">
            <h3>{t('tutorial.soloTitle')}</h3>
            <p>{t('tutorial.soloText')}</p>
            <p><strong>{t('tutorial.soloTrumps')}</strong></p>
          </div>
        </section>

        <section className="tutorial-section">
          <h2>{t('tutorial.gameplayTitle')}</h2>
          <ol>
            <li>{t('tutorial.step1')}</li>
            <li>{t('tutorial.step2')}</li>
            <li>{t('tutorial.step3')}</li>
            <li>{t('tutorial.step4')}</li>
            <li>{t('tutorial.step5')}</li>
            <li>{t('tutorial.step6')}</li>
          </ol>
        </section>

        <section className="tutorial-section">
          <h2>{t('tutorial.scoringTitle')}</h2>
          <ul>
            <li><strong>{t('tutorial.scoreBase')}</strong></li>
            <li><strong>{t('tutorial.scoreSchneider')}</strong></li>
            <li><strong>{t('tutorial.scoreSchwarz')}</strong></li>
          </ul>
          <p>{t('tutorial.scoreContracts')}</p>
        </section>

        <section className="tutorial-section">
          <h2>{t('tutorial.trumpOrderTitle')}</h2>
          <p>{t('tutorial.trumpOrderIntro')}</p>
          <ol>
            <li>{t('tutorial.trump1')}</li>
            <li>{t('tutorial.trump2')}</li>
            <li>{t('tutorial.trump3')}</li>
            <li>{t('tutorial.trump4')}</li>
            <li>{t('tutorial.trump5')}</li>
            <li>{t('tutorial.trump6')}</li>
            <li>{t('tutorial.trump7')}</li>
            <li>{t('tutorial.trump8')}</li>
            <li>{t('tutorial.trump9')}</li>
          </ol>
        </section>

        <div className="tutorial-actions">
          {isLoggedIn ? (
            <>
              <Link to="/lobby" className="tutorial-button primary">
                {t('tutorial.playNow')}
              </Link>
              <Link to="/dashboard" className="tutorial-button">
                {t('tutorial.goHome')}
              </Link>
            </>
          ) : (
            <>
              <Link to="/login" className="tutorial-button primary">
                {t('home.loginRegister')}
              </Link>
              <Link to="/" className="tutorial-button">
                {t('common.backToHome')}
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default Tutorial
