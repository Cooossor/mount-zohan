import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer, WebSocket } from 'ws'
import { answerSupportQuestion } from '../src/data/supportKnowledge.js'

const port = Number(process.env.PORT || process.env.CODE_BLUE_PORT || process.env.EMERGENCY_PORT || 8787)
const ADMIN_BOOTSTRAP_CODE = String(process.env.MZ_OWNER_SETUP_KEY || '')
const distDir = resolve(fileURLToPath(new URL('../dist/', import.meta.url)))
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}


const dataDir = resolve(process.env.MZ_DATA_DIR || fileURLToPath(new URL('../data/', import.meta.url)))
const dataFile = resolve(dataDir, 'mount-zonah-data.json')
const SUPABASE_URL = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '')
const SUPABASE_SERVICE_KEY = String(process.env.SUPABASE_SERVICE_KEY || '')
const STORAGE_KEY = 'mount-zonah-state'

let persistentData = { staffAccounts: [], prescriptionRequests: [], patientCards: [], clinicState: {} }
let persistQueue = Promise.resolve()
const staffSessions = new Map()

function supabaseHeaders() {
  return {
    'apikey': SUPABASE_SERVICE_KEY,
    'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
    'Content-Type': 'application/json',
    'Prefer': 'resolution=merge-duplicates',
  }
}

async function loadPersistentData() {
  if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/app_storage?key=eq.${STORAGE_KEY}&select=value`, {
        headers: supabaseHeaders(),
      })
      if (!res.ok) throw new Error(`Supabase HTTP ${res.status}: ${await res.text()}`)
      const rows = await res.json()
      const parsed = rows?.[0]?.value
      if (parsed && typeof parsed === 'object') {
        persistentData = {
  staffAccounts: Array.isArray(parsed.staffAccounts) ? parsed.staffAccounts : [],
  prescriptionRequests: Array.isArray(parsed.prescriptionRequests) ? parsed.prescriptionRequests : [],
  patientCards: Array.isArray(parsed.patientCards) ? parsed.patientCards : [],
  clinicState: parsed.clinicState && typeof parsed.clinicState === 'object' ? parsed.clinicState : {},
}
        console.log(`[Mount Zonah] Loaded from Supabase: ${persistentData.staffAccounts.length} staff, ${persistentData.prescriptionRequests.length} rx, ${persistentData.patientCards.length} patients.`)
        return
      }
      await persistData()
      console.log('[Mount Zonah] Initialized fresh Supabase record.')
      return
    } catch (error) {
      console.error('[Mount Zonah] Supabase load failed:', error)
      throw error
    }
  }

  await mkdir(dataDir, { recursive: true })
  try {
    const parsed = JSON.parse(await readFile(dataFile, 'utf8'))
    persistentData = {
      staffAccounts: Array.isArray(parsed.staffAccounts) ? parsed.staffAccounts : [],
      prescriptionRequests: Array.isArray(parsed.prescriptionRequests) ? parsed.prescriptionRequests : [],
      patientCards: Array.isArray(parsed.patientCards) ? parsed.patientCards : [],
    }
    console.log(`[Mount Zonah] Loaded local file: ${persistentData.staffAccounts.length} staff.`)
  } catch (error) {
    if (error?.code === 'ENOENT') {
      await writeFile(dataFile, JSON.stringify(persistentData, null, 2), 'utf8')
      return
    }
    throw error
  }
}

function persistData() {
  persistQueue = persistQueue.catch(() => {}).then(async () => {
    if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/app_storage`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify({
          key: STORAGE_KEY,
          value: persistentData,
          updated_at: new Date().toISOString(),
        }),
      })
      if (!res.ok) {
        console.error('[Mount Zonah] Supabase save error:', await res.text())
      }
      return
    }
    await mkdir(dataDir, { recursive: true })
    await writeFile(dataFile, JSON.stringify(persistentData, null, 2), 'utf8')
  })
  return persistQueue
}


function json(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  response.end(JSON.stringify(payload))
}

async function readJson(request) {
  let body = ''
  for await (const chunk of request) {
    body += chunk.toString()
    if (body.length > 5 * 1024 * 1024) throw new Error('Слишком большой запрос.')
  }
  if (!body) return {}
  return JSON.parse(body)
}

function normalizedUsername(value) {
  return String(value || '').trim().toLowerCase()
}

function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  const digest = scryptSync(String(password || ''), salt, 64).toString('hex')
  return `${salt}:${digest}`
}

function verifyPassword(password, stored) {
  const [salt, expectedHex] = String(stored || '').split(':')
  if (!salt || !expectedHex) return false
  const actual = scryptSync(String(password || ''), salt, 64)
  const expected = Buffer.from(expectedHex, 'hex')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

function publicStaffAccount(account) {
  if (!account) return null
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
  }
}

function createStaffSession(account) {
  const token = randomBytes(32).toString('hex')
  staffSessions.set(token, account.id)
  return token
}

function staffAccountFromRequest(request) {
  const authorization = String(request.headers.authorization || '')
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  const accountId = token ? staffSessions.get(token) : ''
  if (!accountId) return null
  const account = persistentData.staffAccounts.find((item) => item.id === accountId)
  if (!account || account.status !== 'Активен') {
    staffSessions.delete(token)
    return null
  }
  return account
}

function hasStaffPermission(account, permission) {
  return account?.role === 'admin' || account?.permissions?.includes('*') || account?.permissions?.includes(permission)
}

async function handleApiRequest(request, response, url) {
  const pathname = url.pathname.replace(/\/+$/, '') || '/'
  const method = request.method || 'GET'

  try {
    if (method === 'GET' && pathname === '/api/staff/discord/login') {
      const clientId = String(process.env.DISCORD_CLIENT_ID || '').trim()
      if (!clientId) {
        response.writeHead(302, { Location: '/#staff?discord_error=' + encodeURIComponent('Вход через Discord не настроен на сервере.') })
        response.end()
        return
      }
      const proto = request.headers['x-forwarded-proto'] || 'https'
      const host = request.headers['x-forwarded-host'] || request.headers.host
      const redirectUri = `${proto}://${host}/api/staff/discord/callback`
      const authUrl = 'https://discord.com' + '/api/oauth2/authorize?client_id=' + encodeURIComponent(clientId) + '&redirect_uri=' + encodeURIComponent(redirectUri) + '&response_type=code&scope=identify'
      response.writeHead(302, { Location: authUrl })
      response.end()
      return
    }

    if (method === 'GET' && pathname === '/api/staff/discord/callback') {
      const code = url.searchParams.get('code')
      const clientId = String(process.env.DISCORD_CLIENT_ID || '').trim()
      const clientSecret = String(process.env.DISCORD_CLIENT_SECRET || '').trim()
      const botToken = String(process.env.DISCORD_BOT_TOKEN || '').trim()
      const guildId = String(process.env.DISCORD_GUILD_ID || '').trim()
      const allowedRoles = String(process.env.DISCORD_STAFF_ROLE_ID || '').split(',').map((r) => r.trim()).filter(Boolean)

      const failRedirect = (msg) => {
        response.writeHead(302, { Location: '/#staff?discord_error=' + encodeURIComponent(msg) })
        response.end()
      }

      if (!code || !clientId || !clientSecret || !botToken || !guildId || !allowedRoles.length) {
        return failRedirect('Неверная конфигурация Discord на сервере.')
      }

      const proto = request.headers['x-forwarded-proto'] || 'https'
      const host = request.headers['x-forwarded-host'] || request.headers.host
      const redirectUri = `${proto}://${host}/api/staff/discord/callback`

      const tokenRes = await fetch('https://discord.com' + '/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
        }),
      })
      if (!tokenRes.ok) return failRedirect('Не удалось подтвердить вход через Discord.')
      const tokenData = await tokenRes.json()

      const userRes = await fetch('https://discord.com' + '/api/users/@me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      })
      if (!userRes.ok) return failRedirect('Не удалось получить профиль Discord.')
      const discordUser = await userRes.json()

      const memberRes = await fetch('https://discord.com' + '/api/guilds/' + encodeURIComponent(guildId) + '/members/' + encodeURIComponent(discordUser.id), {
        headers: { Authorization: `Bot ${botToken}` },
      })
      if (!memberRes.ok) return failRedirect('Вы не состоите на Discord-сервере госпиталя.')
      const member = await memberRes.json()

      const userRoles = Array.isArray(member.roles) ? member.roles : []
      if (!allowedRoles.some((roleId) => userRoles.includes(roleId))) {
        return failRedirect('Доступ закрыт: у вас нет роли сотрудника на сервере Discord.')
      }

      const username = `ds_${discordUser.id}`
      const displayName = String(member.nick || discordUser.global_name || discordUser.username || 'Сотрудник').trim()
      const avatarUrl = discordUser.avatar ? 'https://discordapp.com' + '/avatars/' + discordUser.id + '/' + discordUser.avatar + '.png' : ''

      let account = persistentData.staffAccounts.find((item) => item.username === username || item.discordId === discordUser.id)
      if (!account) {
        account = {
          id: uid('MZ-DS'),
          discordId: discordUser.id,
          username,
          fullName: displayName,
          passwordHash: '',
          role: 'employee',
          status: 'Активен',
          permissions: [],
          profile: avatarUrl ? { fullName: displayName, avatar: avatarUrl } : null,
          profileComplete: false,
          createdAt: now(),
          updatedAt: now(),
        }
        persistentData.staffAccounts.push(account)
      } else {
        if (account.status === 'Заблокирован') return failRedirect('Ваша учётная запись заблокирована администратором.')
        account.status = 'Активен'
        account.updatedAt = now()
      }

      await persistData()
      const sessionToken = createStaffSession(account)
      response.writeHead(302, { Location: `/#staff?discord_token=${encodeURIComponent(sessionToken)}` })
      response.end()
      return
    }
  if (method === 'POST' && pathname === '/api/staff/bootstrap-admin') {
      const body = await readJson(request)
      if (!ADMIN_BOOTSTRAP_CODE) return json(response, 503, { error: 'Выдача прав владельца не настроена хостингом. Задайте MZ_OWNER_SETUP_KEY в переменных окружения.' })
      if (String(body.bootstrapCode || '') !== ADMIN_BOOTSTRAP_CODE) return json(response, 403, { error: 'Неверный секрет владельца сайта.' })
      const username = normalizedUsername(body.username)
      const fullName = String(body.fullName || '').trim()
      const password = String(body.password || '')
      if (fullName.length < 3 || username.length < 4 || password.length < 10) {
        return json(response, 400, { error: 'Укажите ФИО, логин от 4 символов и пароль не короче 10 символов.' })
      }
      // A host-held secret can create the first root account or transfer root ownership
      // to an existing staff login. Previous root accounts are demoted atomically.
      let account = persistentData.staffAccounts.find((item) => item.username === username)
      if (account) {
        account.fullName = fullName
        account.passwordHash = passwordHash(password)
        account.role = 'admin'
        account.status = 'Активен'
        account.permissions = ['*']
        account.updatedAt = now()
      } else {
        account = {
          id: uid('MZ-ADMIN'), username, fullName, passwordHash: passwordHash(password),
          role: 'admin', status: 'Активен', permissions: ['*'], profile: null,
          profileComplete: false, createdAt: now(), updatedAt: now(),
        }
        persistentData.staffAccounts.push(account)
      }
      for (const other of persistentData.staffAccounts) {
        if (other.id !== account.id && other.role === 'admin') {
          other.role = 'employee'
          other.permissions = []
          other.updatedAt = now()
        }
      }
      await persistData()
      return json(response, 201, { token: createStaffSession(account), user: publicStaffAccount(account) })
    }

    if (method === 'POST' && pathname === '/api/staff/register') {
      const body = await readJson(request)
      const inviteCode = String(process.env.MZ_STAFF_INVITE_CODE || '994465')
      if (String(body.inviteCode || '').trim() !== inviteCode) return json(response, 403, { error: 'Неверный код доступа. Проверьте код, выданный администрацией.' })
      const username = normalizedUsername(body.username)
      const fullName = String(body.fullName || '').trim()
      const password = String(body.password || '')
      if (fullName.length < 3 || username.length < 4 || password.length < 8) return json(response, 400, { error: 'Проверьте ФИО, логин (от 4 символов) и пароль (от 8 символов).' })
      if (persistentData.staffAccounts.some((item) => item.username === username)) return json(response, 409, { error: 'Этот логин уже зарегистрирован.' })
      const account = {
        id: uid('MZ-STAFF'), username, fullName, passwordHash: passwordHash(password),
        role: 'employee', status: 'Ожидает активации', permissions: [], profile: null,
        profileComplete: false, createdAt: now(), updatedAt: now(),
      }
      persistentData.staffAccounts.push(account)
      await persistData()
      return json(response, 201, { message: 'Аккаунт создан. Дождитесь, пока администратор выдаст доступ к системе.' })
    }

    if (method === 'POST' && pathname === '/api/staff/login') {
      const body = await readJson(request)
      const username = normalizedUsername(body.username)
      const account = persistentData.staffAccounts.find((item) => item.username === username)
      if (!account || !verifyPassword(body.password, account.passwordHash)) return json(response, 401, { error: 'Неверный логин или пароль.' })
      if (account.status === 'Ожидает активации') return json(response, 403, { error: 'Регистрация получена. Дождитесь одобрения доступа администратором.' })
      if (account.status !== 'Активен') return json(response, 403, { error: 'Доступ к учётной записи отозван. Обратитесь к администратору.' })
      return json(response, 200, { token: createStaffSession(account), user: publicStaffAccount(account) })
    }

    if (method === 'GET' && pathname === '/api/staff/me') {
      const account = staffAccountFromRequest(request)
      if (!account) return json(response, 401, { error: 'Сессия истекла. Войдите повторно.' })
      return json(response, 200, { user: publicStaffAccount(account) })
    }

    if (method === 'PUT' && pathname === '/api/staff/profile') {
      const account = staffAccountFromRequest(request)
      if (!account) return json(response, 401, { error: 'Сессия истекла. Войдите повторно.' })
      const body = await readJson(request)
      const fullName = String(body.fullName || '').trim()
      if (fullName.length < 3 || !String(body.role || '').trim() || !String(body.department || '').trim()) {
        return json(response, 400, { error: 'Заполните ФИО, должность и отделение.' })
      }
      const services = Array.isArray(body.services) ? body.services.map((value) => String(value).trim()).filter(Boolean) : String(body.services || '').split('\n').map((value) => value.trim()).filter(Boolean)
      account.fullName = fullName
      account.profile = {
        fullName, phone: String(body.phone || '').trim(), role: String(body.role || '').trim(),
        qualification: String(body.qualification || '').trim(), department: String(body.department || '').trim(),
        workingHours: String(body.workingHours || '').trim(), avatar: String(body.avatar || ''),
        description: String(body.description || '').trim(), services, bookable: body.bookable !== false,
        rating: Number(account.profile?.rating || 0), ratingCount: Number(account.profile?.ratingCount || 0),
      }
      account.profileComplete = true
      account.updatedAt = now()
      await persistData()
      return json(response, 200, { user: publicStaffAccount(account) })
    }

    if (method === 'POST' && pathname === '/api/staff/logout') {
      const authorization = String(request.headers.authorization || '')
      const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
      if (token) staffSessions.delete(token)
      return json(response, 200, { ok: true })
    }

    if (method === 'GET' && pathname === '/api/admin/staff') {
      const account = staffAccountFromRequest(request)
      if (account?.role !== 'admin') return json(response, 403, { error: 'Раздел доступен только главному администратору.' })
      return json(response, 200, { staff: persistentData.staffAccounts.map(publicStaffAccount) })
    }

    const adminStaffMatch = pathname.match(/^\/api\/admin\/staff\/([^/]+)$/)
    if (method === 'PATCH' && adminStaffMatch) {
      const admin = staffAccountFromRequest(request)
      if (admin?.role !== 'admin') return json(response, 403, { error: 'Недостаточно прав.' })
      const body = await readJson(request)
      const account = persistentData.staffAccounts.find((item) => item.id === decodeURIComponent(adminStaffMatch[1]))
      if (!account) return json(response, 404, { error: 'Сотрудник не найден.' })
      if (account.id === admin.id && body.status && body.status !== 'Активен') return json(response, 400, { error: 'Нельзя отозвать доступ у текущего главного администратора.' })
      if (body.status && ['Активен', 'Заблокирован', 'Ожидает активации'].includes(body.status)) account.status = body.status
      if (Array.isArray(body.permissions)) account.permissions = [...new Set(body.permissions.map((item) => String(item)).filter((item) => /^[a-zA-Z][a-zA-Z0-9]*$/.test(item)))].slice(0, 60)
      if (account.role === 'admin') account.permissions = ['*']
      account.updatedAt = now()
      if (account.status !== 'Активен') {
        for (const [token, accountId] of staffSessions) if (accountId === account.id) staffSessions.delete(token)
      }
      await persistData()
      return json(response, 200, { staff: publicStaffAccount(account) })
    }

    if (method === 'GET' && pathname === '/api/staff/patients') {
      const account = staffAccountFromRequest(request)
      if (!account || !(hasStaffPermission(account, 'patients') || hasStaffPermission(account, 'prescriptionRequests'))) {
        return json(response, account ? 403 : 401, { error: 'Нет доступа к медицинским картам.' })
      }
      return json(response, 200, { patients: persistentData.patientCards })
    }

    if (method === 'PUT' && pathname === '/api/staff/patients') {
      const account = staffAccountFromRequest(request)
      if (!hasStaffPermission(account, 'patients')) return json(response, account ? 403 : 401, { error: 'Нет доступа к редактированию медицинских карт.' })
      const body = await readJson(request)
      const id = String(body.id || '').trim().slice(0, 100)
      const name = String(body.name || '').trim().slice(0, 180)
      if (!id || name.length < 2) return json(response, 400, { error: 'В карте должны быть ID и ФИО пациента.' })
      const allowedFields = ['id','name','dob','sex','status','phone','blood','discord','address','occupation','idNumber','height','weight','emergencyContact','familyDoctor','attendingPhysician','portalAccountId','chronicConditions','currentMedications','donor','allergies','notes','createdAt','updatedAt']
      const record = Object.fromEntries(allowedFields.filter((key) => body[key] !== undefined).map((key) => [key, typeof body[key] === 'string' ? body[key].slice(0, 5000) : body[key]]))
      record.id = id
      record.name = name
      record.updatedAt = now()
      const index = persistentData.patientCards.findIndex((item) => item.id === id)
      if (index >= 0) persistentData.patientCards[index] = { ...persistentData.patientCards[index], ...record }
      else persistentData.patientCards.unshift(record)
      await persistData()
      return json(response, 200, { patient: index >= 0 ? persistentData.patientCards[index] : record })
    }

    const patientCardMatch = pathname.match(/^\/api\/staff\/patients\/([^/]+)$/)
    if (method === 'DELETE' && patientCardMatch) {
      const account = staffAccountFromRequest(request)
      if (!hasStaffPermission(account, 'patients')) return json(response, account ? 403 : 401, { error: 'Нет доступа к удалению медицинских карт.' })
      const id = decodeURIComponent(patientCardMatch[1])
      const index = persistentData.patientCards.findIndex((item) => item.id === id)
      if (index < 0) return json(response, 404, { error: 'Медицинская карта не найдена.' })
      persistentData.patientCards.splice(index, 1)
      await persistData()
      return json(response, 200, { ok: true })
    }

    if (method === 'GET' && pathname === '/api/public/staff') {
      const staff = persistentData.staffAccounts
        .filter((item) => item.status === 'Активен' && item.profileComplete && item.profile?.bookable !== false)
        .map((item) => ({ id: item.id, name: item.profile?.fullName || item.fullName, role: item.profile?.role || '', qualification: item.profile?.qualification || '', department: item.profile?.department || '', workingHours: item.profile?.workingHours || '', phone: item.profile?.phone || '', avatar: item.profile?.avatar || '', description: item.profile?.description || '', services: item.profile?.services || [], rating: Number(item.profile?.rating || 0), ratingCount: Number(item.profile?.ratingCount || 0) }))
      return json(response, 200, { staff })
    }

    if (method === 'POST' && pathname === '/api/prescription-requests') {
      const body = await readJson(request)
      const medication = String(body.medication || '').trim()
      const phone = String(body.phone || '').trim()
      const fullName = String(body.fullName || '').trim()
      if (medication.length < 2 || phone.length < 5 || fullName.length < 3) return json(response, 400, { error: 'Укажите ФИО, телефон и название препарата.' })
      const record = {
        id: uid('RXREQ'), fullName, phone,
        documentNumber: String(body.documentNumber || '').trim().slice(0, 80),
        patientUsername: String(body.patientUsername || '').trim().slice(0, 80),
        patientAccountId: String(body.patientAccountId || '').trim().slice(0, 100),
        patientId: String(body.patientId || '').trim().slice(0, 100),
        medication, dosage: String(body.dosage || '').trim().slice(0, 300),
        comment: String(body.comment || '').trim().slice(0, 2000),
        status: 'Ожидает проверки карты', cardStatus: 'Не проверена',
        patientRating: null, cardSummary: '', staffNote: '',
        createdAt: now(), updatedAt: now(), reviewedBy: '',
      }
      persistentData.prescriptionRequests.unshift(record)
      await persistData()
      broadcast({ type: 'PRESCRIPTION_REQUEST_CREATED', request: record })
      return json(response, 201, { request: record, message: 'Заявка отправлена. До проверки медицинской карты рецепт не выдаётся.' })
    }

    if (method === 'GET' && pathname === '/api/staff/prescription-requests') {
      const account = staffAccountFromRequest(request)
      if (!hasStaffPermission(account, 'prescriptionRequests')) return json(response, account ? 403 : 401, { error: 'Нет доступа к очереди рецептурных заявок.' })
      return json(response, 200, { requests: persistentData.prescriptionRequests })
    }

    const rxMatch = pathname.match(/^\/api\/staff\/prescription-requests\/([^/]+)$/)
    if (method === 'PATCH' && rxMatch) {
      const account = staffAccountFromRequest(request)
      if (!hasStaffPermission(account, 'prescriptionRequests')) return json(response, account ? 403 : 401, { error: 'Нет доступа к очереди рецептурных заявок.' })
      const body = await readJson(request)
      const record = persistentData.prescriptionRequests.find((item) => item.id === decodeURIComponent(rxMatch[1]))
      if (!record) return json(response, 404, { error: 'Заявка не найдена.' })
      const allowedStatuses = ['Ожидает проверки карты', 'В проверке', 'Одобрена', 'Отклонена']
      if (body.status && !allowedStatuses.includes(body.status)) return json(response, 400, { error: 'Неизвестный статус заявки.' })
      const next = {
        patientId: body.patientId === undefined ? record.patientId : String(body.patientId || '').trim(),
        cardStatus: body.cardStatus === undefined ? record.cardStatus : String(body.cardStatus || ''),
        patientRating: body.patientRating === undefined ? record.patientRating : Number(body.patientRating),
      }
      const patientCardExists = next.patientId && persistentData.patientCards.some((patient) => patient.id === next.patientId)
      if (body.status === 'Одобрена' && (next.cardStatus !== 'Проверена' || !patientCardExists || !Number.isFinite(next.patientRating) || next.patientRating < 1 || next.patientRating > 5)) {
        return json(response, 409, { error: 'Одобрение заблокировано: привяжите существующую карту из серверного реестра, подтвердите её проверку и укажите оценку 1–5.' })
      }
      Object.assign(record, {
        ...next,
        ...(body.status ? { status: body.status } : {}),
        ...(body.cardSummary !== undefined ? { cardSummary: String(body.cardSummary || '').slice(0, 2000) } : {}),
        ...(body.staffNote !== undefined ? { staffNote: String(body.staffNote || '').slice(0, 2000) } : {}),
        updatedAt: now(), reviewedBy: account.profile?.fullName || account.fullName,
      })
      await persistData()
      broadcast({ type: 'PRESCRIPTION_REQUEST_UPDATED', request: record })
      return json(response, 200, { request: record })
    }
if (method === 'GET' && pathname === '/api/clinic-state') {
  return json(response, 200, { clinicState: persistentData.clinicState || {} })
}

 if (method === 'POST' && pathname === '/api/clinic-state') {
      const body = await readJson(request)
      const key = String(body.key || '').trim()
      if (!key || key.length > 100 || body.value === undefined) {
        return json(response, 400, { error: 'Некорректные данные состояния.' })
      }
      if (!persistentData.clinicState || typeof persistentData.clinicState !== 'object') {
        persistentData.clinicState = {}
      }

      const prevValue = persistentData.clinicState[key]
      persistentData.clinicState[key] = body.value
      await persistData()
      broadcast({ type: 'CLINIC_STATE_UPDATED', key, value: body.value })

      const webhookUrl = String(process.env.DISCORD_APPOINTMENTS_WEBHOOK || '').trim()
      if (webhookUrl && key.includes('appointments') && Array.isArray(body.value)) {
        const prevIds = new Set(Array.isArray(prevValue) ? prevValue.map((a) => a?.id) : [])
        const newItems = body.value.filter((a) => a && a.id && !prevIds.has(a.id))
        for (const item of newItems) {
          const patient = item.patientName || item.name || item.fullName || 'Не указано'
          const phone = item.phone || item.contact || 'Не указан'
          const doctor = item.doctorName || item.doctor || item.specialist || 'Любой свободный специалист'
          const date = item.date || 'Не указана'
          const time = item.time || item.slot || ''
          const reason = String(item.reason || item.complaint || item.service || item.comment || 'Без описания').slice(0, 500)

          fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              embeds: [{
                title: '🩺 Новая запись на приём',
                color: 0x38bdf8,
                fields: [
                  { name: 'Пациент', value: String(patient), inline: true },
                  { name: 'Телефон', value: String(phone), inline: true },
                  { name: 'Врач / Специалист', value: String(doctor), inline: false },
                  { name: 'Дата и время', value: `${date}${time ? ` в ${time}` : ''}`, inline: true },
                  { name: 'Причина / Жалоба', value: reason, inline: false },
                ],
                footer: { text: 'Mount Zonah Medical Center' },
                timestamp: new Date().toISOString(),
              }],
            }),
          }).catch((err) => console.error('[Discord Webhook Error]', err))
        }
      }

                return json(response, 200, { ok: true })
    }

    json(response, 404, { error: `API route not found: ${method} ${pathname}` })
  } catch (error) {
    const status = error instanceof SyntaxError ? 400 : String(error?.message || '').includes('Слишком большой') ? 413 : 500
    json(response, status, { error: status === 500 ? 'Внутренняя ошибка сервера.' : error.message })
  }
}

await loadPersistentData()


const httpServer = createServer(async (request, response) => {
  const url = new URL(request.url || '/', 'http://localhost')
  const pathname = url.pathname

  if (pathname.startsWith('/api/')) {
    await handleApiRequest(request, response, url)
    return
  }

  if (pathname === '/healthz') {
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    response.end(JSON.stringify({ ok: true, service: 'mount-zonah-medical-center' }))
    return
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { allow: 'GET, HEAD' })
    response.end('Method Not Allowed')
    return
  }

  let decodedPath
  try {
    decodedPath = decodeURIComponent(pathname)
  } catch {
    response.writeHead(400)
    response.end('Bad Request')
    return
  }

  const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '')
  let filePath = resolve(distDir, relativePath)
  if (filePath !== distDir && !filePath.startsWith(distDir + sep)) {
    response.writeHead(403)
    response.end('Forbidden')
    return
  }

  let fileInfo
  try {
    fileInfo = await stat(filePath)
    if (fileInfo.isDirectory()) {
      filePath = resolve(filePath, 'index.html')
      fileInfo = await stat(filePath)
    }
  } catch {
    // A missing file with an extension is a real 404; extensionless URLs use the app entry point.
    if (extname(relativePath)) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      response.end('Not Found')
      return
    }

    try {
      filePath = resolve(distDir, 'index.html')
      fileInfo = await stat(filePath)
    } catch {
      response.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' })
      response.end('The site has not been built yet. Run: npm run build')
      return
    }
  }

  const extension = extname(filePath).toLowerCase()
  const isHtml = extension === '.html'
  const isHashedAsset = filePath.includes(`${sep}assets${sep}`)
  response.writeHead(200, {
    'content-type': mimeTypes[extension] || 'application/octet-stream',
    'content-length': fileInfo.size,
    'cache-control': isHtml ? 'no-cache' : isHashedAsset ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    'x-content-type-options': 'nosniff',
  })

  if (request.method === 'HEAD') {
    response.end()
    return
  }

  createReadStream(filePath).pipe(response)
})

const wss = new WebSocketServer({ server: httpServer, path: '/realtime' })

let activeCodeBlue = null
let activeAmberAlert = null
const activeHospitalAlerts = new Map()
const auditLogs = []
const supportSessions = new Map()

const now = () => new Date().toISOString()
const uid = (prefix = 'id') => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`

function stillActive(event) {
  return Boolean(event?.expiresAt && new Date(event.expiresAt).getTime() > Date.now())
}

function pruneAlerts() {
  if (activeCodeBlue && !stillActive(activeCodeBlue)) activeCodeBlue = null
  if (activeAmberAlert && !stillActive(activeAmberAlert)) activeAmberAlert = null
  for (const [code, event] of activeHospitalAlerts) {
    if (!stillActive(event)) activeHospitalAlerts.delete(code)
  }
}

function send(socket, payload) {
  if (socket.readyState !== WebSocket.OPEN) return
  try { socket.send(JSON.stringify(payload)) } catch {}
}

function broadcast(payload) {
  const serialized = JSON.stringify(payload)
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      try { client.send(serialized) } catch {}
    }
  }
}

function alertTypeFor(payload) {
  if (payload.type?.startsWith('CODE_BLUE')) return 'CODE_BLUE'
  if (payload.type?.startsWith('AMBER_ALERT')) return 'AMBER_ALERT'
  return payload.code || payload.alertType || 'HOSPITAL_ALERT'
}

function auditId(payload, action) {
  return `AUDIT:${payload.alertId || payload.id || 'x'}:${action}:${payload.updatedAt || payload.createdAt || now()}`
}

function auditDetails(payload, action) {
  if (payload.type?.startsWith('CODE_BLUE')) {
    const location = payload.location || 'локация не указана'
    return `${action === 'cancelled' ? 'Отменён' : action === 'extended' ? 'Продлён' : action === 'updated' ? 'Изменён' : 'Объявлен'} Code Blue: ${location}`
  }

  if (payload.type?.startsWith('AMBER_ALERT')) {
    const name = payload.child?.name || payload.childName || 'ребёнок'
    const location = payload.lastSeenLocation || ''
    return `${action === 'cancelled' ? 'Завершён' : action === 'extended' ? 'Продлён' : action === 'updated' ? 'Изменён' : 'Объявлен'} Amber Alert: ${name}${location ? ` — ${location}` : ''}`
  }

  const label = payload.label || payload.code || 'Hospital Alert'
  const location = payload.location || 'локация не указана'
  return `${label} ${action === 'cancelled' ? 'отменён' : action === 'extended' ? 'продлён' : action === 'updated' ? 'изменён' : 'объявлен'}: ${location}`
}

function appendAudit(payload, action, details = auditDetails(payload, action)) {
  const entry = {
    id: auditId(payload, action),
    type: 'EMERGENCY_AUDIT',
    alertType: alertTypeFor(payload),
    alertId: payload.alertId || payload.id || '',
    action,
    actor: payload.actor || 'Сотрудник',
    at: payload.updatedAt || payload.createdAt || now(),
    details,
  }

  if (!auditLogs.some((item) => item.id === entry.id)) {
    auditLogs.unshift(entry)
    auditLogs.splice(250)
  }

  broadcast(entry)
}

function supportSession(id, name = 'Посетитель') {
  let session = supportSessions.get(id)

  if (!session) {
    session = {
      id,
      name,
      status: 'FAQ-бот',
      createdAt: now(),
      updatedAt: now(),
      messages: [],
    }
    supportSessions.set(id, session)
  }

  if (name) session.name = name
  return session
}

function pushSupportMessage(session, message) {
  session.messages.push(message)

  if (session.messages.length > 150) {
    session.messages.splice(0, session.messages.length - 150)
  }

  session.updatedAt = message.at
  broadcast({
    type: 'SUPPORT_MESSAGE',
    sessionId: session.id,
    session,
    message,
  })
}

function supportSnapshot() {
  return [...supportSessions.values()]
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, 150)
}

function escalateSupport(session) {
  session.status = 'Нужен сотрудник'
  session.updatedAt = now()

  const alreadyWaiting = session.messages
    .slice(-3)
    .some((message) => message.sender === 'system' && message.kind === 'handoff')

  if (!alreadyWaiting) {
    pushSupportMessage(session, {
      id: uid('MSG'),
      sender: 'system',
      kind: 'handoff',
      author: 'Mount Zonah Support',
      text: 'На этот вопрос нет готового ответа в базе знаний. Я передал диалог сотрудникам клиники — их ответ появится здесь в реальном времени.',
      at: now(),
    })
  }

  broadcast({
    type: 'SUPPORT_ESCALATED',
    sessionId: session.id,
    session,
  })
}

function handleSupportUserMessage(payload) {
  const session = supportSession(payload.sessionId, payload.name)
  const text = String(payload.text || '').trim()
  if (!text) return

  const userMessage = {
    id: uid('MSG'),
    sender: 'user',
    author: session.name,
    text,
    at: now(),
  }
  pushSupportMessage(session, userMessage)

  const result = answerSupportQuestion(text)

  if (result.confident && result.answer) {
    session.status = 'FAQ-бот'
    pushSupportMessage(session, {
      id: uid('MSG'),
      sender: 'bot',
      author: 'Mount Zonah FAQ',
      topic: result.topic || 'faq',
      text: result.answer,
      at: now(),
    })
    return
  }

  escalateSupport(session)
}

wss.on('connection', (socket) => {
  pruneAlerts()

  send(socket, {
    type: 'SYSTEM',
    message: 'Mount Zonah realtime channel connected',
    at: now(),
  })

  if (activeCodeBlue) send(socket, activeCodeBlue)
  if (activeAmberAlert) send(socket, activeAmberAlert)
  for (const event of activeHospitalAlerts.values()) send(socket, event)

  send(socket, {
    type: 'EMERGENCY_AUDIT_SNAPSHOT',
    logs: auditLogs,
  })

  send(socket, {
    type: 'SUPPORT_SNAPSHOT',
    sessions: supportSnapshot(),
  })

  socket.on('message', (buffer) => {
    try {
      const payload = JSON.parse(buffer.toString())
      if (!payload?.type) return

      if (payload.type === 'SUPPORT_USER_MESSAGE') {
        if (payload.sessionId) handleSupportUserMessage(payload)
        return
      }

      if (payload.type === 'SUPPORT_REQUEST_STAFF') {
        if (!payload.sessionId) return
        const session = supportSession(payload.sessionId, payload.name)
        escalateSupport(session)
        return
      }

      if (payload.type === 'SUPPORT_STAFF_MESSAGE') {
        if (!payload.sessionId || !payload.text?.trim()) return
        const session = supportSession(payload.sessionId)
        session.status = 'Сотрудник отвечает'
        pushSupportMessage(session, {
          id: uid('MSG'),
          sender: 'staff',
          author: payload.actor || 'Сотрудник',
          text: String(payload.text).trim(),
          at: now(),
        })
        return
      }

      if (payload.type === 'SUPPORT_RETURN_TO_FAQ') {
        const session = supportSessions.get(payload.sessionId)
        if (!session) return
        session.status = 'FAQ-бот'
        session.updatedAt = now()
        broadcast({ type: 'SUPPORT_SESSION_UPDATED', session })
        return
      }

      if (payload.type === 'SUPPORT_CLOSE') {
        const session = supportSessions.get(payload.sessionId)
        if (!session) return
        session.status = 'Закрыт'
        session.updatedAt = now()
        broadcast({ type: 'SUPPORT_SESSION_UPDATED', session })
        return
      }

      if (!payload.id) return

      if (payload.type === 'CODE_BLUE') {
        if (!payload.location || !stillActive(payload)) return
        const action = payload.action || (activeCodeBlue?.id === payload.id ? 'updated' : 'created')
        activeCodeBlue = payload
        broadcast(payload)
        appendAudit(payload, action)
        return
      }

      if (payload.type === 'CODE_BLUE_CLEAR') {
        const previous = activeCodeBlue
        if (!payload.alertId) return
        if (!activeCodeBlue || activeCodeBlue.id === payload.alertId) activeCodeBlue = null
        broadcast(payload)
        appendAudit({ ...payload, location: payload.location || previous?.location || '' }, 'cancelled')
        return
      }

      if (payload.type === 'AMBER_ALERT') {
        if (!payload.child?.name || !payload.lastSeenLocation || !stillActive(payload)) return
        const action = payload.action || (activeAmberAlert?.id === payload.id ? 'updated' : 'created')
        activeAmberAlert = payload
        broadcast(payload)
        appendAudit(payload, action)
        return
      }

      if (payload.type === 'AMBER_ALERT_CLEAR') {
        const previous = activeAmberAlert
        if (!payload.alertId) return
        if (!activeAmberAlert || activeAmberAlert.id === payload.alertId) activeAmberAlert = null
        broadcast(payload)
        appendAudit({
          ...payload,
          childName: payload.childName || previous?.child?.name || '',
          lastSeenLocation: payload.lastSeenLocation || previous?.lastSeenLocation || '',
        }, 'cancelled')
        return
      }

      if (payload.type === 'HOSPITAL_ALERT') {
        if (!payload.code || !payload.location || !stillActive(payload)) return
        const previous = activeHospitalAlerts.get(payload.code)
        const action = payload.action || (previous?.id === payload.id ? 'updated' : 'created')
        activeHospitalAlerts.set(payload.code, payload)
        broadcast(payload)
        appendAudit(payload, action)
        return
      }

      if (payload.type === 'HOSPITAL_ALERT_CLEAR') {
        if (!payload.code) return
        const previous = activeHospitalAlerts.get(payload.code)
        activeHospitalAlerts.delete(payload.code)
        broadcast(payload)
        appendAudit({
          ...payload,
          label: payload.label || previous?.label,
          location: payload.location || previous?.location,
        }, 'cancelled')
      }
    } catch {}
  })
})

setInterval(pruneAlerts, 15000)

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`[Mount Zonah] Web app + realtime support listening on http://0.0.0.0:${port}`)
  console.log(`[Mount Zonah] WebSocket endpoint: ws://0.0.0.0:${port}/realtime`)
})
