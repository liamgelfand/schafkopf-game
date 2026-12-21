import React from 'react'
import ReactDOM from 'react-dom/client'
import './theme.css'
import './index.css'
import App from './App.tsx'
import './i18n/config'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)


