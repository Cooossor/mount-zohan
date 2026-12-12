import { emergencyAuditEntry, recordEmergencyAudit } from './useEmergencyAudit'

const STORAGE_KEY = 'pillbox_code_blue_active_v1'
const CHANNEL_NAME = 'pillbox_code_blue_channel_v1'
const EVENT_NAME = 'pillbox-code-blue'

let remoteSocket = null
let reconnectTimer = null
const remoteSubscribers = new Set()
const remoteQueue = []

function safeParse(value) {
  try { return JSON.parse(value) } catch { return null }
}

function isActive(event) {
  return Boolean(
    event?.type === 'CODE_BLUE'
    && event?.id
    && event?.expiresAt
    && new Date(event.expiresAt).getTime() > Date.now(),
  )
}

function getEmergencySocketUrl() {
  const configured = import.meta.env.VITE_REALTIME_WS_URL || import.meta.env.VITE_EMERGENCY_WS_URL || import.meta.env.VITE_CODE_BLUE_WS_URL
  if (configured) return configured
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/realtime`
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer)
  reconnectTimer = window.setTimeout(() => {
    if (remoteSubscribers.size) ensureRemoteSocket()
  }, 2500)
}

function flushRemoteQueue() {
  if (!remoteSocket || remoteSocket.readyState !== WebSocket.OPEN) return
  while (remoteQueue.length) {
    const payload = remoteQueue.shift()
    try { remoteSocket.send(JSON.stringify(payload)) } catch {}
  }
}

function notifySubscribers(payload) {
  for (const callback of remoteSubscribers) callback(payload)
}

function handleIncoming(payload) {
  if (payload?.type === 'CODE_BLUE' && isActive(payload)) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    notifySubscribers(payload)
    return
  }

  if (payload?.type === 'CODE_BLUE_CLEAR') {
    const current = safeParse(localStorage.getItem(STORAGE_KEY))
    if (!current || current.id === payload.alertId) {
      localStorage.removeItem(STORAGE_KEY)
      notifySubscribers(null)
    }
  }
}

function ensureRemoteSocket() {
  if (typeof WebSocket === 'undefined') return null
  if (remoteSocket && [WebSocket.OPEN, WebSocket.CONNECTING].includes(remoteSocket.readyState)) return remoteSocket

  try {
    remoteSocket = new WebSocket(getEmergencySocketUrl())
  } catch {
    scheduleReconnect()
    return null
  }

  remoteSocket.addEventListener('open', flushRemoteQueue)
  remoteSocket.addEventListener('message', (message) => handleIncoming(safeParse(message.data)))
  remoteSocket.addEventListener('close', () => {
    remoteSocket = null
    scheduleReconnect()
  })
  remoteSocket.addEventListener('error', () => {
    try { remoteSocket?.close() } catch {}
  })

  return remoteSocket
}

function broadcastRemote(event) {
  const socket = ensureRemoteSocket()
  if (socket?.readyState === WebSocket.OPEN) {
    try { socket.send(JSON.stringify(event)) } catch {}
  } else {
    remoteQueue.push(event)
  }
}

function broadcastLocal(event) {
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME)
    channel.postMessage(event)
    channel.close()
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: event }))
}

function audit(event, action, details) {
  const at = event.updatedAt || event.createdAt || new Date().toISOString()
  recordEmergencyAudit(emergencyAuditEntry({
    alertType: 'CODE_BLUE',
    alertId: event.alertId || event.id,
    action,
    actor: event.actor || 'Сотрудник',
    details,
    at,
  }))
}

export function triggerCodeBlue(location, actor = 'Сотрудник') {
  const now = new Date().toISOString()
  const event = {
    id: `CB-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
    type: 'CODE_BLUE',
    action: 'created',
    location: String(location || '').trim(),
    actor,
    createdAt: now,
    updatedAt: now,
    expiresAt: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(event))
  broadcastLocal(event)
  broadcastRemote(event)
  audit(event, 'created', `Объявлен Code Blue: ${event.location}`)
  return event
}

export function updateCodeBlue(patch = {}, actor = 'Сотрудник') {
  const current = getActiveCodeBlue()
  if (!current) return null

  const updatedAt = new Date().toISOString()
  const event = {
    ...current,
    ...patch,
    id: current.id,
    type: 'CODE_BLUE',
    action: 'updated',
    actor,
    updatedAt,
  }

  if (!event.location?.trim()) return null
  localStorage.setItem(STORAGE_KEY, JSON.stringify(event))
  broadcastLocal(event)
  broadcastRemote(event)
  audit(event, 'updated', `Изменён Code Blue: ${event.location}`)
  return event
}

export function extendCodeBlue(minutes = 5, actor = 'Сотрудник') {
  const current = getActiveCodeBlue()
  if (!current) return null

  const base = Math.max(Date.now(), new Date(current.expiresAt).getTime())
  const updatedAt = new Date().toISOString()
  const event = {
    ...current,
    type: 'CODE_BLUE',
    action: 'extended',
    actor,
    updatedAt,
    expiresAt: new Date(base + Math.max(1, Number(minutes || 1)) * 60 * 1000).toISOString(),
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(event))
  broadcastLocal(event)
  broadcastRemote(event)
  audit(event, 'extended', `Продлён Code Blue на ${minutes} мин.: ${event.location}`)
  return event
}

export function clearCodeBlue(actor = 'Сотрудник') {
  const current = getActiveCodeBlue()
  if (!current) return null

  const createdAt = new Date().toISOString()
  const event = {
    id: `CB-CLEAR-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
    type: 'CODE_BLUE_CLEAR',
    alertId: current.id,
    location: current.location,
    actor,
    createdAt,
    updatedAt: createdAt,
  }

  localStorage.removeItem(STORAGE_KEY)
  broadcastLocal(event)
  broadcastRemote(event)
  audit(event, 'cancelled', `Отменён Code Blue: ${current.location}`)
  return event
}

export function getActiveCodeBlue() {
  const event = safeParse(localStorage.getItem(STORAGE_KEY))
  return isActive(event) ? event : null
}

export function subscribeCodeBlue(callback) {
  let channel
  const seen = new Map()

  const deliver = (payload) => {
    if (payload?.type === 'CODE_BLUE') {
      if (!isActive(payload)) return
      const version = `${payload.id}:${payload.updatedAt || payload.createdAt}`
      const previous = seen.get(version)
      if (previous && Date.now() - previous < 1200) return
      seen.set(version, Date.now())
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
      callback(payload)
      return
    }

    if (payload?.type === 'CODE_BLUE_CLEAR') {
      const current = safeParse(localStorage.getItem(STORAGE_KEY))
      if (!current || current.id === payload.alertId) {
        localStorage.removeItem(STORAGE_KEY)
        callback(null)
      }
    }
  }

  const onCustom = (event) => deliver(event.detail)
  const onStorage = (event) => {
    if (event.key !== STORAGE_KEY) return
    if (!event.newValue) {
      callback(null)
      return
    }
    deliver(safeParse(event.newValue))
  }

  window.addEventListener(EVENT_NAME, onCustom)
  window.addEventListener('storage', onStorage)

  try {
    channel = new BroadcastChannel(CHANNEL_NAME)
    channel.addEventListener('message', (event) => deliver(event.data))
  } catch {}

  remoteSubscribers.add(deliver)
  ensureRemoteSocket()

  const current = getActiveCodeBlue()
  if (current) callback(current)

  return () => {
    window.removeEventListener(EVENT_NAME, onCustom)
    window.removeEventListener('storage', onStorage)
    try { channel?.close() } catch {}
    remoteSubscribers.delete(deliver)
    if (!remoteSubscribers.size) {
      clearTimeout(reconnectTimer)
      try { remoteSocket?.close() } catch {}
      remoteSocket = null
    }
  }
}
