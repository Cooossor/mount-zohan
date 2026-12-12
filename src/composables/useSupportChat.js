const SESSION_KEY = 'pillbox_support_session_v1'
const NAME_KEY = 'pillbox_support_name_v1'

let socket = null
let reconnectTimer = null
const subscribers = new Set()
const connectionSubscribers = new Set()
const sessions = new Map()
let connectionState = 'connecting'

function socketUrl() {
  const configured =
    import.meta.env.VITE_REALTIME_WS_URL
    || import.meta.env.VITE_EMERGENCY_WS_URL
    || import.meta.env.VITE_CODE_BLUE_WS_URL

  if (configured) return configured
  return `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/realtime`
}

function uid() {
  return `CHAT-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
}

function safeParse(value) {
  try { return JSON.parse(value) } catch { return null }
}

function setConnectionState(value) {
  connectionState = value
  for (const callback of connectionSubscribers) callback(value)
}

function notify() {
  const snapshot = [...sessions.values()]
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
  for (const callback of subscribers) callback(snapshot)
}

function merge(session) {
  if (!session?.id) return
  sessions.set(session.id, session)
  notify()
}

function handle(payload) {
  if (payload?.type === 'SUPPORT_SNAPSHOT') {
    for (const session of payload.sessions || []) sessions.set(session.id, session)
    notify()
    return
  }

  if (
    ['SUPPORT_MESSAGE', 'SUPPORT_ESCALATED', 'SUPPORT_SESSION_UPDATED'].includes(payload?.type)
    && payload.session
  ) {
    merge(payload.session)
  }
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer)
  setConnectionState('offline')
  reconnectTimer = setTimeout(() => {
    if (subscribers.size || connectionSubscribers.size) ensureSocket()
  }, 1800)
}

function ensureSocket() {
  if (socket && [WebSocket.OPEN, WebSocket.CONNECTING].includes(socket.readyState)) return socket

  setConnectionState('connecting')

  try {
    socket = new WebSocket(socketUrl())
  } catch {
    scheduleReconnect()
    return null
  }

  socket.addEventListener('open', () => setConnectionState('online'))
  socket.addEventListener('message', (event) => handle(safeParse(event.data)))
  socket.addEventListener('close', () => {
    socket = null
    scheduleReconnect()
  })
  socket.addEventListener('error', () => {
    try { socket?.close() } catch {}
  })

  return socket
}

function send(payload) {
  const ws = ensureSocket()
  if (ws?.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload))
    return
  }

  setTimeout(() => send(payload), 350)
}

export function getOrCreateSupportSessionId() {
  let id = localStorage.getItem(SESSION_KEY)
  if (!id) {
    id = uid()
    localStorage.setItem(SESSION_KEY, id)
  }
  return id
}

export function getSupportName() {
  return localStorage.getItem(NAME_KEY) || 'Посетитель'
}

export function setSupportName(name) {
  localStorage.setItem(NAME_KEY, String(name || '').trim() || 'Посетитель')
}

export function sendSupportUserMessage(text, name = getSupportName()) {
  const sessionId = getOrCreateSupportSessionId()
  const clean = String(text || '').trim()
  if (!clean) return sessionId

  setSupportName(name)
  send({
    type: 'SUPPORT_USER_MESSAGE',
    sessionId,
    name: getSupportName(),
    text: clean,
  })
  return sessionId
}

export function requestSupportStaff(name = getSupportName()) {
  const sessionId = getOrCreateSupportSessionId()
  setSupportName(name)
  send({
    type: 'SUPPORT_REQUEST_STAFF',
    sessionId,
    name: getSupportName(),
  })
  return sessionId
}

export function sendSupportStaffMessage(sessionId, text, actor = 'Сотрудник') {
  const clean = String(text || '').trim()
  if (!clean) return
  send({
    type: 'SUPPORT_STAFF_MESSAGE',
    sessionId,
    text: clean,
    actor,
  })
}

export function returnSupportToFaq(sessionId) {
  send({ type: 'SUPPORT_RETURN_TO_FAQ', sessionId })
}

export function closeSupportSession(sessionId) {
  send({ type: 'SUPPORT_CLOSE', sessionId })
}

export function subscribeSupport(callback) {
  subscribers.add(callback)
  callback([...sessions.values()])
  ensureSocket()

  return () => {
    subscribers.delete(callback)
    if (!subscribers.size && !connectionSubscribers.size) {
      clearTimeout(reconnectTimer)
      try { socket?.close() } catch {}
      socket = null
    }
  }
}

export function subscribeSupportConnection(callback) {
  connectionSubscribers.add(callback)
  callback(connectionState)
  ensureSocket()

  return () => {
    connectionSubscribers.delete(callback)
    if (!subscribers.size && !connectionSubscribers.size) {
      clearTimeout(reconnectTimer)
      try { socket?.close() } catch {}
      socket = null
    }
  }
}
