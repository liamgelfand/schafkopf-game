import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import Game from './pages/Game'
import Tutorial from './pages/Tutorial'
import Stats from './pages/Stats'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Lobby from './pages/Lobby'
import CardGallery from './pages/CardGallery'
import SignUpPrompt from './components/SignUpPrompt'
import { isGuestSession } from './game/session'
import Header from './components/Header'
import './App.css'

// Account-only pages: guests see a sign-up prompt instead
function RequireAccount({ children }: { children: React.ReactElement }) {
  return isGuestSession() ? <SignUpPrompt /> : children
}

function App() {
  return (
    <Router>
      <div className="app">
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/login" element={<Login />} />
          <Route path="/lobby" element={<Lobby />} />
          <Route path="/game" element={<Game />} />
          <Route path="/tutorial" element={<Tutorial />} />
          <Route path="/stats" element={<RequireAccount><Stats /></RequireAccount>} />
          <Route path="/profile" element={<RequireAccount><Profile /></RequireAccount>} />
          <Route path="/cards" element={<CardGallery />} />
        </Routes>
      </div>
    </Router>
  )
}

export default App

