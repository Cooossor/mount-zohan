import { useClinicStore } from './useClinicStore'
import { apiRequest } from './apiClient'

const TOKEN_KEY = 'mount_zonah_staff_token_v2'
const CACHE_KEY = 'mount_zonah_staff_cache_v2'
const LOCAL_DB_KEY = 'mount_zonah_local_staff_db_v1'
const LOCAL_MODE_KEY = 'mount_zonah_local_staff_mode_v1'
const ADMIN_BOOTSTRAP_CODE = 'asystole_kaka_ybrat'
const DEFAULT_STAFF_INVITE_CODE = '994465'

function readCachedUser() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') } catch { return null }
}

function saveSession(payload) {
  if (payload?.token) localStorage.setItem(TOKEN_KEY, payload.token)
  if (payload?.user) localStorage.setItem(CACHE_KEY, JSON.stringify(payload.user))
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(CACHE_KEY)
  localStorage.removeItem('pillbox_staff_actor_v1')
}

function isLocalToken(token = getStaffAccessToken()) {
  return String(token).startsWith('local.')
}

function localModeEnabled() {
  return localStorage.getItem(LOCAL_MODE_KEY) === '1'
}

function enableLocalMode() {
  localStorage.setItem(LOCAL_MODE_KEY, '1')
}

function readLocalDatabase() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_DB_KEY) || '{}')
    return { staffAccounts: Array.isArray(parsed.staffAccounts) ? parsed.staffAccounts : [] }
  } catch {
    return { staffAccounts: [] }
  }
}

function writeLocalDatabase(database) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(database))
}

function localPublicAccount(account) {
  return {
    id: account.id,
    username: account.username,
    fullName: account.fullName,
    role: account.role || 'employee',
    isAdmin: account.role === 'admin',
    status: account.status,
    permissions: Array.isArray(account.permissions) ? account.permissions : [],
    profile: account.profile || {},
    profileComplete: Boolean(account.profileComplete),
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    localOnly: true,
  }
}

function makeLocalId(prefix = 'MZ-LOCAL') {
  const random = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
  return `${prefix}-${random}`
}

function makeLocalToken(account) {
  const random = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
  return `local.${account.id}.${random}`
}

function localAccountIdFromToken(token = getStaffAccessToken()) {
  if (!isLocalToken(token)) return ''
  return String(token).split('.')[1] || ''
}

function bytesToHex(bytes) {
  return [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('')
}

function hexToBytes(value) {
  const bytes = new Uint8Array(value.length / 2)
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16)
  return bytes
}

async function hashLocalPassword(password, saltHex) {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error('Для локальной регистрации откройте сайт через HTTPS или localhost — браузеру нужна безопасная криптография.')
  }
  const salt = saltHex ? hexToBytes(saltHex) : globalThis.crypto.getRandomValues(new Uint8Array(16))
  const key = await globalThis.crypto.subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits'])
  const bits = await globalThis.crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, key, 256)
  return `${bytesToHex(salt)}:${bytesToHex(new Uint8Array(bits))}`
}

async function verifyLocalPassword(password, storedHash) {
  const [saltHex, expectedHex] = String(storedHash || '').split(':')
  if (!saltHex || !expectedHex) return false
  const actual = await hashLocalPassword(password, saltHex)
  const actualHex = actual.split(':')[1]
  if (actualHex.length !== expectedHex.length) return false
  let difference = 0
  for (let index = 0; index < actualHex.length; index += 1) difference |= actualHex.charCodeAt(index) ^ expectedHex.charCodeAt(index)
  return difference === 0
}

function toStaffProfile(user) {
  const profile = user?.profile || {}
  return {
    id: user.id,
    username: user.username,
    name: profile.fullName || user.fullName,
    fullName: profile.fullName || user.fullName,
    phone: profile.phone || '',
    role: profile.role || (user.isAdmin ? 'Главный администратор' : 'Сотрудник'),
    qualification: profile.qualification || '',
    specialty: profile.qualification || '',
    department: profile.department || '',
    workingHours: profile.workingHours || '',
    avatar: profile.avatar || '',
    description: profile.description || '',
    services: Array.isArray(profile.services) ? profile.services : [],
    bookable: profile.bookable !== false,
    active: user.status === 'Активен',
    rating: Number(profile.rating || 0),
    ratingCount: Number(profile.ratingCount || 0),
    profileComplete: Boolean(user.profileComplete),
    isAdmin: Boolean(user.isAdmin || user.role === 'admin'),
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    accountStatus: user.status,
    localOnly: Boolean(user.localOnly),
  }
}

function storeStaffProfile(staff) {
  localStorage.setItem('pillbox_staff_actor_v1', staff.name || 'Сотрудник')
  const { saveStaffMember } = useClinicStore()
  saveStaffMember(staff)
}

function localSessionAccount() {
  const accountId = localAccountIdFromToken()
  if (!accountId) return null
  return readLocalDatabase().staffAccounts.find((item) => item.id === accountId) || null
}

function saveLocalSession(account) {
  enableLocalMode()
  const token = makeLocalToken(account)
  const user = localPublicAccount(account)
  saveSession({ token, user })
  return { token, user }
}

async function localRegisterStaff(payload) {
  const database = readLocalDatabase()
  const inviteCode = String(payload.inviteCode || '').trim()
  if (inviteCode !== DEFAULT_STAFF_INVITE_CODE) return { error: 'Неверный код доступа. Проверьте код, выданный администрацией.' }
  const username = String(payload.username || '').trim().toLowerCase()
  const fullName = String(payload.fullName || '').trim()
  const password = String(payload.password || '')
  if (fullName.length < 3 || username.length < 4 || password.length < 8) return { error: 'Проверьте ФИО, логин (от 4 символов) и пароль (от 8 символов).' }
  if (database.staffAccounts.some((item) => item.username === username)) return { error: 'Этот логин уже зарегистрирован в этом браузере.' }
  const account = {
    id: makeLocalId('MZ-STAFF'), username, fullName,
    passwordHash: await hashLocalPassword(password),
    role: 'employee', status: 'Ожидает активации', permissions: [], profile: null,
    profileComplete: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  }
  database.staffAccounts.push(account)
  writeLocalDatabase(database)
  return {
    ok: true,
    localOnly: true,
    message: 'Аккаунт создан в локальном режиме. Он сохранён только в этом браузере; для общей регистрации и одобрения с других устройств нужен сервер Render.',
  }
}

async function localBootstrapAdmin(payload) {
  const database = readLocalDatabase()
  if (database.staffAccounts.some((item) => item.role === 'admin')) return { error: 'Главный администратор уже создан. Используйте обычный вход.' }
  if (String(payload.bootstrapCode || '') !== ADMIN_BOOTSTRAP_CODE) return { error: 'Неверный ключ создания главного администратора.' }
  const username = String(payload.username || '').trim().toLowerCase()
  const fullName = String(payload.fullName || '').trim()
  const password = String(payload.password || '')
  if (fullName.length < 3 || username.length < 4 || password.length < 10) return { error: 'Укажите ФИО, логин от 4 символов и пароль не короче 10 символов.' }
  if (database.staffAccounts.some((item) => item.username === username)) return { error: 'Такой логин уже зарегистрирован.' }
  const account = {
    id: makeLocalId('MZ-ADMIN'), username, fullName,
    passwordHash: await hashLocalPassword(password),
    role: 'admin', status: 'Активен', permissions: ['*'], profile: null,
    profileComplete: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  }
  database.staffAccounts.push(account)
  writeLocalDatabase(database)
  const session = saveLocalSession(account)
  return { account: { ...session.user, publicProfile: toStaffProfile(session.user) }, localOnly: true }
}

async function localLogin(usernameValue, password) {
  const username = String(usernameValue || '').trim().toLowerCase()
  const account = readLocalDatabase().staffAccounts.find((item) => item.username === username)
  if (!account || !(await verifyLocalPassword(password, account.passwordHash))) return { error: 'Неверный логин или пароль.' }
  if (account.status === 'Ожидает активации') return { error: 'Регистрация получена. Дождитесь одобрения доступа администратором в этом браузере.' }
  if (account.status !== 'Активен') return { error: 'Доступ к учётной записи отозван. Обратитесь к администратору.' }
  const session = saveLocalSession(account)
  return { account: { ...session.user, publicProfile: toStaffProfile(session.user) }, localOnly: true }
}

async function localSaveProfile(payload) {
  const account = localSessionAccount()
  if (!account || account.status !== 'Активен') return { error: 'Локальная сессия не найдена. Войдите повторно.' }
  const fullName = String(payload.fullName || '').trim()
  if (fullName.length < 3 || !String(payload.role || '').trim() || !String(payload.department || '').trim()) return { error: 'Заполните ФИО, должность и отделение.' }
  const services = Array.isArray(payload.services) ? payload.services.map((value) => String(value).trim()).filter(Boolean) : String(payload.services || '').split('\n').map((value) => value.trim()).filter(Boolean)
  account.fullName = fullName
  account.profile = {
    fullName, phone: String(payload.phone || '').trim(), role: String(payload.role || '').trim(),
    qualification: String(payload.qualification || '').trim(), department: String(payload.department || '').trim(),
    workingHours: String(payload.workingHours || '').trim(), avatar: String(payload.avatar || ''),
    description: String(payload.description || '').trim(), services, bookable: payload.bookable !== false,
    rating: Number(account.profile?.rating || 0), ratingCount: Number(account.profile?.ratingCount || 0),
  }
  account.profileComplete = true
  account.updatedAt = new Date().toISOString()
  const database = readLocalDatabase()
  const index = database.staffAccounts.findIndex((item) => item.id === account.id)
  if (index >= 0) database.staffAccounts[index] = account
  writeLocalDatabase(database)
  const session = saveLocalSession(account)
  const staff = toStaffProfile(session.user)
  storeStaffProfile(staff)
  return { staff }
}

function localLoadStaffAccounts() {
  const account = localSessionAccount()
  if (account?.role !== 'admin') throw new Error('Раздел доступен только главному администратору.')
  return { staff: readLocalDatabase().staffAccounts.map(localPublicAccount) }
}

function localUpdateStaffAccess(id, patch) {
  const current = localSessionAccount()
  if (current?.role !== 'admin') throw new Error('Недостаточно прав.')
  const database = readLocalDatabase()
  const account = database.staffAccounts.find((item) => item.id === id)
  if (!account) throw new Error('Сотрудник не найден.')
  if (account.role === 'admin') throw new Error('Нельзя изменить доступ главного администратора.')
  if (patch.status && ['Активен', 'Заблокирован', 'Ожидает активации'].includes(patch.status)) account.status = patch.status
  if (Array.isArray(patch.permissions)) account.permissions = [...new Set(patch.permissions.map((item) => String(item)).filter((item) => /^[a-zA-Z][a-zA-Z0-9]*$/.test(item)))].slice(0, 60)
  account.updatedAt = new Date().toISOString()
  writeLocalDatabase(database)
  return { staff: localPublicAccount(account) }
}

export function getStaffAccessToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function isLocalStaffMode() {
  return localModeEnabled()
}

export function getStaffSessionState() {
  const user = readCachedUser()
  if (!user) return null
  return { ...user, publicProfile: toStaffProfile(user) }
}

export async function restoreStaffSession() {
  const token = getStaffAccessToken()
  if (!token) return null
  if (isLocalToken(token)) {
    const account = localSessionAccount()
    if (!account || account.status !== 'Активен' || !account.profileComplete) {
      clearSession()
      return null
    }
    const user = localPublicAccount(account)
    saveSession({ token, user })
    const staff = toStaffProfile(user)
    storeStaffProfile(staff)
    return staff
  }
  try {
    const result = await apiRequest('/api/staff/me', { token })
    saveSession({ token, user: result.user })
    const staff = toStaffProfile(result.user)
    if (!staff.profileComplete) { clearSession(); return null }
    storeStaffProfile(staff)
    return staff
  } catch (error) {
    if (error.status === 404) enableLocalMode()
    clearSession()
    return null
  }
}

export async function registerStaffAccount(payload) {
  if (localModeEnabled()) {
    try { return await localRegisterStaff(payload) } catch (error) { return { error: error.message } }
  }
  try {
    const result = await apiRequest('/api/staff/register', { method: 'POST', body: payload })
    return { ok: true, message: result.message }
  } catch (error) {
    if (error.status === 404) {
      enableLocalMode()
      try { return await localRegisterStaff(payload) } catch (localError) { return { error: localError.message } }
    }
    return { error: error.message }
  }
}

export async function bootstrapAdminAccount(payload) {
  if (localModeEnabled()) {
    try { return await localBootstrapAdmin(payload) } catch (error) { return { error: error.message } }
  }
  try {
    const result = await apiRequest('/api/staff/bootstrap-admin', { method: 'POST', body: payload })
    saveSession(result)
    return { account: { ...result.user, publicProfile: toStaffProfile(result.user) } }
  } catch (error) {
    if (error.status === 404) {
      enableLocalMode()
      try { return await localBootstrapAdmin(payload) } catch (localError) { return { error: localError.message } }
    }
    return { error: error.message }
  }
}

export async function loginStaffAccount(username, password) {
  if (localModeEnabled()) {
    try { return await localLogin(username, password) } catch (error) { return { error: error.message } }
  }
  try {
    const result = await apiRequest('/api/staff/login', { method: 'POST', body: { username, password } })
    saveSession(result)
    return { account: { ...result.user, publicProfile: toStaffProfile(result.user) } }
  } catch (error) {
    if (error.status === 404) {
      enableLocalMode()
      try { return await localLogin(username, password) } catch (localError) { return { error: localError.message } }
    }
    return { error: error.message }
  }
}

export async function saveStaffProfile(accountId, payload) {
  const token = getStaffAccessToken()
  if (!token) return { error: 'Сессия сотрудника не найдена. Войдите повторно.' }
  if (isLocalToken(token)) {
    try { return await localSaveProfile(payload) } catch (error) { return { error: error.message } }
  }
  try {
    const result = await apiRequest('/api/staff/profile', { method: 'PUT', body: payload, token })
    saveSession({ token, user: result.user })
    const staff = toStaffProfile(result.user)
    storeStaffProfile(staff)
    return { staff }
  } catch (error) {
    return { error: error.message }
  }
}

export async function updateCurrentStaffProfile(payload) {
  const session = getStaffSessionState()
  if (!session) return { error: 'Сессия сотрудника не найдена. Войдите повторно.' }
  return saveStaffProfile(session.id, payload)
}

export async function loadStaffAccounts() {
  if (localModeEnabled() || isLocalToken()) return localLoadStaffAccounts()
  try {
    return await apiRequest('/api/admin/staff', { token: getStaffAccessToken() })
  } catch (error) {
    if (error.status === 404) {
      enableLocalMode()
      return localLoadStaffAccounts()
    }
    throw error
  }
}

export async function updateStaffAccountAccess(id, patch) {
  if (localModeEnabled() || isLocalToken()) return localUpdateStaffAccess(id, patch)
  try {
    return await apiRequest(`/api/admin/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH', body: patch, token: getStaffAccessToken(),
    })
  } catch (error) {
    if (error.status === 404) {
      enableLocalMode()
      return localUpdateStaffAccess(id, patch)
    }
    throw error
  }
}

export async function logoutStaffSession() {
  const token = getStaffAccessToken()
  if (token && !isLocalToken(token)) {
    try { await apiRequest('/api/staff/logout', { method: 'POST', token }) } catch {}
  }
  clearSession()
}
