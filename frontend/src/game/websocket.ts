// WebSocket client for real-time game communication

export class GameWebSocket {
  private ws: WebSocket | null = null
  private gameId: string
  private onMessageCallback?: (message: any) => void
  private intentionalClose = false
  private reconnectAttempts = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private maxReconnectAttempts = 12

  constructor(gameId: string, userId: string) {
    this.gameId = gameId
    void userId
  }

  connect(onMessage: (message: any) => void) {
    this.onMessageCallback = onMessage
    this.intentionalClose = false
    this.openSocket()
  }

  private buildUrl(): string {
    const backendHttpUrl = import.meta.env.VITE_BACKEND_HTTP_URL as string | undefined
    const baseHttpUrl = backendHttpUrl ?? window.location.origin
    const protocol = baseHttpUrl.startsWith('https:') ? 'wss:' : 'ws:'
    const hostAndPort = baseHttpUrl.replace(/^https?:/, '')
    const token = localStorage.getItem('token')
    return `${protocol}${hostAndPort}/ws/${this.gameId}?token=${encodeURIComponent(token || '')}`
  }

  private openSocket() {
    if (this.ws) {
      try {
        this.ws.onclose = null
        this.ws.close()
      } catch {
        // ignore
      }
    }

    const wsUrl = this.buildUrl()
    this.ws = new WebSocket(wsUrl)

    this.ws.onopen = () => {
      console.log('WebSocket connected, requesting initial game state')
      if (this.reconnectAttempts > 0) {
        this.onMessageCallback?.({ type: 'connection_restored' })
      }
      this.reconnectAttempts = 0
      setTimeout(() => {
        this.send({ type: 'get_state' })
      }, 100)
    }

    this.ws.onmessage = (event) => {
      let message: any
      try {
        message = JSON.parse(event.data)
      } catch (err) {
        console.error('Ignoring malformed WebSocket message:', err)
        return
      }
      this.onMessageCallback?.(message)
    }

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error)
    }

    this.ws.onclose = () => {
      console.log('WebSocket disconnected')
      this.ws = null
      if (!this.intentionalClose) {
        this.scheduleReconnect()
      }
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      if (this.onMessageCallback) {
        this.onMessageCallback({
          type: 'error',
          code: 'connection_lost',
          message: 'Connection lost. Please refresh or return to the lobby.',
          recoverable: false,
        })
      }
      return
    }
    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 15000)
    this.reconnectAttempts += 1
    console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`)
    this.onMessageCallback?.({ type: 'connection_lost', attempt: this.reconnectAttempts })
    this.reconnectTimer = setTimeout(() => this.openSocket(), delay)
  }

  send(message: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    }
  }

  playCard(card: { suit: string; rank: string }) {
    this.send({
      type: 'play_card',
      card
    })
  }

  pass() {
    this.send({
      type: 'pass'
    })
  }

  leaveGame() {
    this.send({
      type: 'leave_game'
    })
  }

  selectContract(contract: string, trumpSuit?: string, calledAce?: string) {
    this.send({
      type: 'select_contract',
      contract,
      trump_suit: trumpSuit,
      called_ace: calledAce
    })
  }

  getState() {
    this.send({
      type: 'get_state'
    })
  }

  playAgain() {
    this.send({
      type: 'play_again'
    })
  }

  disconnect() {
    this.intentionalClose = true
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }
}
