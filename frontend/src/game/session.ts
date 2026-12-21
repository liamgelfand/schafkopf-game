// Session helpers: token holds either a real user ("sub" = username)
// or a guest ("guest": true, "sub" = "guest:<uuid>", "name" = display name).

export interface Session {
  id: string
  username: string
  isGuest: boolean
}

// JWT segments are base64url; atob alone yields Latin-1 bytes and garbles non-ASCII names.
function decodeJwtPayload(token: string): any {
  const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
  return JSON.parse(new TextDecoder('utf-8').decode(bytes))
}

export function getSession(): Session | null {
  const token = localStorage.getItem('token')
  if (!token) return null
  try {
    const payload = decodeJwtPayload(token)
    if (payload.guest === true) {
      return { id: payload.sub, username: payload.name || 'Guest', isGuest: true }
    }
    return { id: payload.sub, username: payload.sub || 'User', isGuest: false }
  } catch {
    return null
  }
}

export function isGuestSession(): boolean {
  return getSession()?.isGuest ?? false
}
