const CACHE_KEY = 'pillbox_emergency_audit_v1'
const EVENT_NAME = 'pillbox-emergency-audit'

let remoteSocket = null
let reconnectTimer = null
const subscribers = new Set()
let cache = loadCache()

function safeParse(value) {
  try { return JSON.parse(value) } catch { return null }
}

function loadCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveCache() {
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache.slice(0, 250)))
}

function getEmergencySocketUrl() {
  const configured = import.meta.env.VITE_REALTIME_WS_URL || import.meta.env.VITE_EMERGENCY_WS_URL || import.meta.env.VITE_CODE_BLUE_WS_URL
  if (configured) return configured
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/realtime`
}

function mergeEntries(entries) {
  let changed = false
  for (const entry of entries || []) {
    if (!entry?.id || cache.some((item) => item.id === entry.id)) continue
    cache.unshift(entry)
    changed = true
  }
  if (changed) {
    cache = cache
      .sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))
      .slice(0, 250)
    saveCache()
    notify()
  }
}

function notify() {
  const snapshot = cache.slice()
  for (const callback of subscribers) callback(snapshot)
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer)
  reconnectTimer = window.setTimeout(() => {
    if (subscribers.size) ensureSocket()
  }, 2500)
}

function ensureSocket() {
  if (typeof WebSocket === 'undefined') return null
  if (remoteSocket && [WebSocket.OPEN, WebSocket.CONNECTING].includes(remoteSocket.readyState)) return remoteSocket

  try {
    remoteSocket = new WebSocket(getEmergencySocketUrl())
  } catch {
    scheduleReconnect()
    return null
  }

  remoteSocket.addEventListener('message', (message) => {
    const payload = safeParse(message.data)
    if (payload?.type === 'EMERGENCY_AUDIT') mergeEntries([payload])
    if (payload?.type === 'EMERGENCY_AUDIT_SNAPSHOT') mergeEntries(payload.logs)
  })

  remoteSocket.addEventListener('close', () => {
    remoteSocket = null
    scheduleReconnect()
  })
  remoteSocket.addEventListener('error', () => {
    try { remoteSocket?.close() } catch {}
  })

  return remoteSocket
}

export function recordEmergencyAudit(entry) {
  if (!entry?.id) return
  mergeEntries([entry])
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: entry }))
}

export function emergencyAuditEntry({ alertType, alertId, action, actor = 'Сотрудник', details = '', at = new Date().toISOString() }) {
  return {
    id: `AUDIT:${alertId}:${action}:${at}`,
    type: 'EMERGENCY_AUDIT',
    alertType,
    alertId,
    action,
    actor,
    at,
    details,
  }
}

export function getEmergencyAudit() {
  return cache.slice()
}

export function clearEmergencyAudit() {
  cache = []
  saveCache()
  notify()
}

export function subscribeEmergencyAudit(callback) {
  subscribers.add(callback)
  callback(cache.slice())
  ensureSocket()

  const onLocal = () => callback(cache.slice())
  window.addEventListener(EVENT_NAME, onLocal)

  return () => {
    subscribers.delete(callback)
    window.removeEventListener(EVENT_NAME, onLocal)
    if (!subscribers.size) {
      clearTimeout(reconnectTimer)
      try { remoteSocket?.close() } catch {}
      remoteSocket = null
    }
  }
}
