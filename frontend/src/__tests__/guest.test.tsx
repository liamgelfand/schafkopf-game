import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Login from '../pages/Login'
import Header from '../components/Header'
import Dashboard from '../pages/Dashboard'
import { getSession } from '../game/session'

const guestToken = (name: string) =>
  `${btoa(JSON.stringify({ alg: 'HS256' }))}.${btoa(
    JSON.stringify({ sub: 'guest:abc', name, guest: true })
  )}.sig`

// base64url-encode UTF-8 JSON like a real JWT (python-jose) does
const b64url = (obj: object) => {
  const bin = String.fromCharCode(...new TextEncoder().encode(JSON.stringify(obj)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

describe('guest flow', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('plays as guest: stores token, session is guest', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ access_token: guestToken('Sepp#1a2b3c'), username: 'Sepp#1a2b3c' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    )
    fireEvent.change(screen.getByLabelText('guest.guestName'), { target: { value: 'Sepp' } })
    fireEvent.click(screen.getByText('guest.playAsGuest'))

    await waitFor(() => expect(localStorage.getItem('token')).toBeTruthy())
    expect(fetchMock.mock.calls[0][0]).toContain('/auth/guest')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ display_name: 'Sepp' })
    expect(getSession()).toEqual({ id: 'guest:abc', username: 'Sepp#1a2b3c', isGuest: true })
  })

  it('header shows guest name; logout clears token', () => {
    localStorage.setItem('token', guestToken('Sepp#1a2b3c'))
    vi.stubGlobal('location', { ...window.location, reload: vi.fn() })
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    )
    expect(screen.getByText('Sepp#1a2b3c')).toBeTruthy()
    fireEvent.click(screen.getByText('common.logout'))
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('dashboard hides stats/profile links for guests', () => {
    localStorage.setItem('token', guestToken('Sepp#1a2b3c'))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ rooms: [] }) }))
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    )
    expect(screen.getByText('guest.signUpToSave')).toBeTruthy()
    expect(screen.queryByText('common.stats')).toBeNull()
    expect(screen.queryByText('common.profile')).toBeNull()
  })

  it.each(['Jürgen#1a2b3c', '李#1a2b3c', 'Zoë~?>#abcdef'])('decodes non-ASCII guest name %s', (name) => {
    localStorage.setItem(
      'token',
      `${b64url({ alg: 'HS256' })}.${b64url({ sub: 'guest:abc', name, guest: true })}.sig`
    )
    expect(getSession()).toEqual({ id: 'guest:abc', username: name, isGuest: true })
  })
})
