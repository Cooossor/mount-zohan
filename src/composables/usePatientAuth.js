import { computed, ref } from 'vue'
import { useClinicStore } from './useClinicStore'

const SESSION_KEY = 'pillbox_patient_session_v1'
const sessionAccountId = ref(localStorage.getItem(SESSION_KEY) || '')

function normalizeUsername(value) {
  return String(value || '').trim().toLowerCase()
}

export async function hashPortalPassword(value) {
  const text = `pillbox-hill-portal-v1:${String(value || '')}`

  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(text)
    const digest = await crypto.subtle.digest('SHA-256', data)
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  }

  // Compatibility fallback for local non-secure test environments.
  // Production authentication should always live on a backend.
  let hashA = 2166136261
  let hashB = 0x9e3779b9
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    hashA ^= code
    hashA = Math.imul(hashA, 16777619)
    hashB ^= code + index
    hashB = Math.imul(hashB, 2246822519)
  }
  return `${(hashA >>> 0).toString(16).padStart(8, '0')}${(hashB >>> 0).toString(16).padStart(8, '0')}`
}

export function generateTemporaryPortalPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  let result = 'PB!'
  for (let index = 0; index < 9; index += 1) {
    result += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return result
}

export function usePatientAuth() {
  const {
    state,
    createPatientAccount,
    updatePatientAccount,
    patientAccountById,
    patientAccountByUsername,
    recordPatientLogin,
  } = useClinicStore()

  const currentAccount = computed(() =>
    sessionAccountId.value ? patientAccountById(sessionAccountId.value) : null,
  )
  const isAuthenticated = computed(() => Boolean(currentAccount.value))

  async function register(payload) {
    const username = normalizeUsername(payload.username)
    if (username.length < 4) return { error: 'Логин должен содержать минимум 4 символа.' }
    if (String(payload.password || '').length < 6) return { error: 'Пароль должен содержать минимум 6 символов.' }
    if (patientAccountByUsername(username)) return { error: 'Такой логин уже занят.' }

    const passwordHash = await hashPortalPassword(payload.password)
    const result = createPatientAccount({
      username,
      passwordHash,
      fullName: payload.fullName,
      dob: payload.dob,
      phone: payload.phone,
      discord: payload.discord,
      inviteCode: payload.inviteCode,
    })

    if (result?.error === 'invalid_invite') return { error: 'Код приглашения не найден, уже использован или истёк.' }
    if (result?.error === 'username_exists') return { error: 'Такой логин уже занят.' }
    if (!result?.id) return { error: 'Не удалось создать кабинет.' }

    sessionAccountId.value = result.id
    localStorage.setItem(SESSION_KEY, result.id)
    recordPatientLogin(result.id)
    return { account: result }
  }

  async function login(username, password) {
    const account = patientAccountByUsername(username)
    if (!account) return { error: 'Неверный логин или пароль.' }
    if (account.status === 'Заблокирован') return { error: 'Кабинет заблокирован. Обратитесь в поддержку.' }

    const passwordHash = await hashPortalPassword(password)
    if (!account.passwordHash || account.passwordHash !== passwordHash) {
      return { error: 'Неверный логин или пароль.' }
    }

    sessionAccountId.value = account.id
    localStorage.setItem(SESSION_KEY, account.id)
    recordPatientLogin(account.id)
    return { account }
  }

  function logout() {
    sessionAccountId.value = ''
    localStorage.removeItem(SESSION_KEY)
  }

  async function changePassword(currentPassword, newPassword) {
    const account = currentAccount.value
    if (!account) return { error: 'Сначала войдите в кабинет.' }
    if (String(newPassword || '').length < 6) return { error: 'Новый пароль должен содержать минимум 6 символов.' }

    const currentHash = await hashPortalPassword(currentPassword)
    if (currentHash !== account.passwordHash) return { error: 'Текущий пароль указан неверно.' }

    const passwordHash = await hashPortalPassword(newPassword)
    updatePatientAccount(account.id, { passwordHash })
    return { ok: true }
  }

  return {
    state,
    currentAccount,
    isAuthenticated,
    register,
    login,
    logout,
    changePassword,
  }
}
