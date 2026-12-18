import { seedReviews } from '../data/reviews'
import { defaultPromotions } from '../data/promotions'
import { defaultNews } from '../data/news'
import { defaultGallery } from '../data/gallery'
import { reactive, computed } from 'vue'
import { apiRequest } from './apiClient'

const KEYS = {
  appointments: 'pillbox_appointments_v2',
  patients: 'pillbox_patients_v2',
  research: 'pillbox_research_v1',
  epicrisis: 'pillbox_epicrisis_v1',
  prescriptions: 'pillbox_prescriptions_v1',
  children: 'pillbox_shelter_children_v1',
  guardians: 'pillbox_shelter_guardians_v2',
  receipts: 'pillbox_receipts_v1',
  applications: 'pillbox_employment_applications_v1',
  pharmacyOrders: 'mount_zonah_pharmacy_orders_v1',
  visits: 'pillbox_patient_visits_v1',
  patientNotes: 'pillbox_patient_notes_v1',
  reviews: 'pillbox_reviews_v1',
  promotions: 'pillbox_promotions_v1',
  promoCodes: 'pillbox_promo_codes_v1',
  news: 'pillbox_news_v1',
  gallery: 'pillbox_gallery_v1',
  operationTasks: 'pillbox_operation_tasks_v1',
  clinicRooms: 'pillbox_clinic_rooms_v1',
  staff: 'pillbox_staff_members_v1',
  clinicStatus: 'pillbox_clinic_status_v1',
  supplyRequests: 'pillbox_supply_requests_v1',
  infectionChecks: 'pillbox_infection_checks_v1',
  patientAccounts: 'pillbox_patient_accounts_v1',
  portalInvites: 'pillbox_patient_portal_invites_v1',
  portalItems: 'pillbox_patient_portal_items_v1',
  balanceRequests: 'pillbox_patient_balance_requests_v1',
  balanceTransactions: 'pillbox_patient_balance_transactions_v1',
  logs: 'pillbox_logs_v1',
}

const REBRAND_MIGRATION_KEY = 'mount_zonah_rebrand_migration_v1'
if (!localStorage.getItem(REBRAND_MIGRATION_KEY)) {
  [KEYS.staff, KEYS.reviews, KEYS.promotions, KEYS.promoCodes, KEYS.news, KEYS.gallery, KEYS.clinicStatus, KEYS.clinicRooms].forEach((key) => localStorage.removeItem(key))
  localStorage.removeItem('pillbox_staff_actor_v1')
  localStorage.setItem(REBRAND_MIGRATION_KEY, '1')
}

const LEGACY_KEYS = {
  appointments: 'pillbox_appointments_v1',
  patients: 'pillbox_patients_v1',
  guardians: 'pillbox_shelter_guardians_v1',
}

function load(key, fallback = []) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

function loadWithLegacy(key, legacyKey, fallback = []) {
  const current = load(key, null)
  if (current !== null) return current
  return load(legacyKey, fallback)
}

let isApplyingRemoteState = false

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
  if (!isApplyingRemoteState) {
    apiRequest('/api/clinic-state', {
      method: 'POST',
      body: { key, value },
    }).catch(() => {})
  }
}

function applyRemoteKey(key, value) {
  if (value === undefined || value === null) return
  isApplyingRemoteState = true
  try {
    localStorage.setItem(key, JSON.stringify(value))
    if (key === KEYS.appointments) state.appointments = Array.isArray(value) ? value.map(normalizeAppointment) : []
    else if (key === KEYS.patients) state.patients = Array.isArray(value) ? value.map(normalizePatient) : []
    else if (key === KEYS.patientAccounts) state.patientAccounts = Array.isArray(value) ? value.map(normalizePortalAccount) : []
    else if (key === KEYS.portalInvites) state.portalInvites = Array.isArray(value) ? value : []
    else if (key === KEYS.portalItems) state.portalItems = Array.isArray(value) ? value.map(normalizePortalItem) : []
    else if (key === KEYS.balanceRequests) state.balanceRequests = Array.isArray(value) ? value : []
    else if (key === KEYS.balanceTransactions) state.balanceTransactions = Array.isArray(value) ? value : []
    else if (key === KEYS.children) state.shelter.children = Array.isArray(value) ? value : []
    else if (key === KEYS.guardians) state.shelter.guardians = Array.isArray(value) ? value.map(normalizeGuardian) : []
    else if (key === KEYS.receipts) state.receipts = Array.isArray(value) ? value : []
    else if (key === KEYS.applications) state.applications = Array.isArray(value) ? value : []
    else if (key === KEYS.pharmacyOrders) state.pharmacyOrders = Array.isArray(value) ? value : []
    else if (key === KEYS.visits) state.visits = Array.isArray(value) ? value : []
    else if (key === KEYS.patientNotes) state.patientNotes = Array.isArray(value) ? value : []
    else if (key === KEYS.reviews) state.reviews = Array.isArray(value) ? value : []
    else if (key === KEYS.promotions) state.promotions = Array.isArray(value) ? value : []
    else if (key === KEYS.promoCodes) state.promoCodes = Array.isArray(value) ? value : []
    else if (key === KEYS.news) state.news = Array.isArray(value) ? value : []
    else if (key === KEYS.gallery) state.gallery = Array.isArray(value) ? value : []
    else if (key === KEYS.operationTasks) state.operationTasks = Array.isArray(value) ? value : []
    else if (key === KEYS.clinicRooms) state.clinicRooms = Array.isArray(value) ? value : []
    else if (key === KEYS.staff) state.staff = Array.isArray(value) ? value.map(normalizeStaffMember) : []
    else if (key === KEYS.clinicStatus) state.clinicStatus = normalizeClinicStatus(value)
    else if (key === KEYS.supplyRequests) state.supplyRequests = Array.isArray(value) ? value : []
    else if (key === KEYS.infectionChecks) state.infectionChecks = Array.isArray(value) ? value : []
    else if (key === KEYS.research) state.docs.research = Array.isArray(value) ? value : []
    else if (key === KEYS.epicrisis) state.docs.epicrisis = Array.isArray(value) ? value : []
    else if (key === KEYS.prescriptions) state.docs.prescriptions = Array.isArray(value) ? value.map(normalizePrescription) : []
    else if (key === KEYS.logs) state.logs = Array.isArray(value) ? value : []
  } finally {
    isApplyingRemoteState = false
  }
}

async function initClinicSync() {
  try {
    const res = await apiRequest('/api/clinic-state')
    const remote = res?.clinicState || {}
    for (const [key, value] of Object.entries(remote)) {
      applyRemoteKey(key, value)
    }
  } catch {}

  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const connectWs = () => {
      const ws = new WebSocket(`${protocol}//${window.location.host}/realtime`)
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg?.type === 'CLINIC_STATE_UPDATED' && msg.key) {
            applyRemoteKey(msg.key, msg.value)
          }
        } catch {}
      }
      ws.onclose = () => setTimeout(connectWs, 3000)
    }
    connectWs()
  }
}

function uid(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`
}

function normalizeDateOnly(value) {
  if (!value) return ''
  const raw = String(value).trim()
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const russian = raw.match(/^(\d{2})[./](\d{2})[./](\d{4})$/)
  if (russian) return `${russian[3]}-${russian[2]}-${russian[1]}`
  return ''
}

function normalizeAppointment(item) {
  // The appointment date is a calendar date, not a timestamp. Never derive it
  // from createdAt: that is the submission date and can differ from the visit.
  const appointmentDate = normalizeDateOnly(
    item.appointmentDate || item.requestedDate || item.scheduledDate || item.date,
  )
  return {
    ...item,
    date: appointmentDate,
    appointmentDate,
    requestedDate: appointmentDate,
    discord: item.discord || item.email || '',
    status: item.status || 'Не подтверждена',
    pinned: Boolean(item.pinned),
    staffNote: item.staffNote || '',
  }
}

function normalizePatient(item) {
  return {
    status: 'Активен',
    discord: item.discord || item.email || '',
    address: '',
    occupation: '',
    idNumber: '',
    height: '',
    weight: '',
    emergencyContact: '',
    familyDoctor: '',
    attendingPhysician: '',
    portalAccountId: '',
    chronicConditions: '',
    currentMedications: '',
    donor: 'Не указано',
    ...item,
    discord: item.discord || item.email || '',
  }
}

function normalizeGuardian(item) {
  return {
    ...item,
    discord: item.discord || item.email || '',
  }
}


function addPrescriptionDuration(startAt, value = 30, unit = 'days') {
  const date = new Date(startAt || Date.now())
  const amount = Math.max(1, Number(value || 1))

  if (unit === 'hours') date.setHours(date.getHours() + amount)
  else if (unit === 'weeks') date.setDate(date.getDate() + amount * 7)
  else if (unit === 'months') date.setMonth(date.getMonth() + amount)
  else date.setDate(date.getDate() + amount)

  return date.toISOString()
}

function normalizePrescription(item) {
  const startAt = item.startAt || (item.date ? `${item.date}T09:00:00` : item.createdAt || new Date().toISOString())
  const durationValue = Math.max(1, Number(item.durationValue || 30))
  const durationUnit = item.durationUnit || 'days'
  const expiresAt = item.expiresAt || addPrescriptionDuration(startAt, durationValue, durationUnit)
  const status = new Date(expiresAt).getTime() > Date.now() ? 'Активен' : 'Неактивен'

  return {
    prescriber: '',
    dosage: '',
    instructions: '',
    startAt,
    durationValue,
    durationUnit,
    expiresAt,
    ...item,
    startAt,
    durationValue,
    durationUnit,
    expiresAt,
    status,
  }
}

function prescriptionStatus(record) {
  if (!record?.expiresAt) return 'Неактивен'
  return new Date(record.expiresAt).getTime() > Date.now() ? 'Активен' : 'Неактивен'
}

function refreshPrescriptionStatuses() {
  let changed = false

  state.docs.prescriptions.forEach((record) => {
    const next = prescriptionStatus(record)
    if (record.status !== next) {
      record.status = next
      changed = true
    }
  })

  if (changed) save(KEYS.prescriptions, state.docs.prescriptions)
}


function normalizeStaffMember(item) {
  return {
    id: item.id || uid('STAFF'), name: item.name || '', phone: item.phone || '',
    qualification: item.qualification || item.specialty || item.role || '',
    specialty: item.specialty || item.qualification || item.role || '',
    role: item.role || item.qualification || 'Medical Staff',
    department: item.department || 'Отделение не указано',
    workingHours: item.workingHours || 'По графику отделения', avatar: item.avatar || '',
    description: item.description || '', services: Array.isArray(item.services) ? item.services : [],
    bookable: item.bookable !== false, active: item.active !== false,
    rating: Math.max(0, Math.min(5, Number(item.rating ?? 0))), ratingCount: Math.max(0, Number(item.ratingCount ?? 0)),
    updatedAt: item.updatedAt || new Date().toISOString(),
  }
}
function normalizeClinicStatus(value) {
  return {mode:value?.mode||'auto',manualStatus:value?.manualStatus||'Открыта',openHourMsk:Number(value?.openHourMsk??0),closeHourMsk:Number(value?.closeHourMsk??24),busyMessage:value?.busyMessage||'Высокая загрузка — ожидание может быть увеличено.',closedMessage:value?.closedMessage||'Экстренная помощь и служба 9-1-1 доступны круглосуточно. Плановые услуги — по подтверждённой записи.',updatedAt:value?.updatedAt||new Date().toISOString()}
}
function moscowParts(date=new Date()) {
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(date)
  const get=(type)=>Number(parts.find((part)=>part.type===type)?.value||0)
  return {hour:get('hour'),minute:get('minute')}
}


function normalizePortalAccount(item) {
  return {
    id: item.id || uid('ACC'),
    username: String(item.username || '').trim().toLowerCase(),
    passwordHash: item.passwordHash || '',
    fullName: item.fullName || '',
    dob: item.dob || '',
    phone: item.phone || '',
    discord: item.discord || '',
    patientId: item.patientId || '',
    status: item.status || 'Активен',
    balance: Number(item.balance || 0),
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: item.updatedAt || new Date().toISOString(),
    lastLoginAt: item.lastLoginAt || '',
  }
}

function normalizePortalItem(item) {
  return {
    id: item.id || uid('PORTAL'),
    accountId: item.accountId || '',
    patientId: item.patientId || '',
    type: item.type || 'notice',
    sourceId: item.sourceId || '',
    title: item.title || 'Сообщение клиники',
    subtitle: item.subtitle || '',
    content: item.content || {},
    author: item.author || 'Сотрудник',
    createdAt: item.createdAt || new Date().toISOString(),
    readAt: item.readAt || '',
    revokedAt: item.revokedAt || '',
  }
}

function portalInviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let suffix = ''
  for (let i = 0; i < 7; i += 1) suffix += alphabet[Math.floor(Math.random() * alphabet.length)]
  return `PBX-${suffix}`
}

const state = reactive({
  appointments: loadWithLegacy(KEYS.appointments, LEGACY_KEYS.appointments).map(normalizeAppointment),
  patients: loadWithLegacy(KEYS.patients, LEGACY_KEYS.patients).map(normalizePatient),
  patientAccounts: load(KEYS.patientAccounts).map(normalizePortalAccount),
  portalInvites: load(KEYS.portalInvites),
  portalItems: load(KEYS.portalItems).map(normalizePortalItem),
  balanceRequests: load(KEYS.balanceRequests),
  balanceTransactions: load(KEYS.balanceTransactions),
  shelter: {
    children: load(KEYS.children),
    guardians: loadWithLegacy(KEYS.guardians, LEGACY_KEYS.guardians).map(normalizeGuardian),
  },
  receipts: load(KEYS.receipts),
  applications: load(KEYS.applications),
  pharmacyOrders: load(KEYS.pharmacyOrders),
  visits: load(KEYS.visits),
  patientNotes: load(KEYS.patientNotes),
  reviews: load(KEYS.reviews, seedReviews),
  promotions: load(KEYS.promotions, defaultPromotions),
  promoCodes: load(KEYS.promoCodes, defaultPromotions.map((promo) => ({
    id: `CODE-${promo.code}`,
    code: promo.code,
    discount: promo.discount,
    description: promo.text,
    minSubtotal: 0,
    expiresAt: '',
    active: Boolean(promo.active),
    createdAt: new Date().toISOString(),
  }))),
  news: load(KEYS.news, defaultNews),
  gallery: load(KEYS.gallery, defaultGallery),
  operationTasks: load(KEYS.operationTasks),
  clinicRooms: load(KEYS.clinicRooms, [
    { id:'ROOM-ER1', name:'ER-1', department:'Экстренная и травматологическая помощь', status:'Свободен', note:'' },
    { id:'ROOM-ER2', name:'ER-2', department:'Экстренная и травматологическая помощь', status:'Занят', note:'Наблюдение пациента' },
    { id:'ROOM-OR1', name:'OR-1', department:'Госпитальная помощь', status:'Подготовка', note:'Проверка оборудования' },
    { id:'ROOM-D01', name:'MRI-1', department:'Госпитальная диагностика', status:'Свободен', note:'' },
    { id:'ROOM-D02', name:'CT-1', department:'Госпитальная диагностика', status:'Занят', note:'Плановое исследование' },
    { id:'ROOM-MH1', name:'MH-1', department:'Профильная медицинская помощь', status:'Свободен', note:'' },
  ]),
  staff: load(KEYS.staff, []).map(normalizeStaffMember),
  clinicStatus: normalizeClinicStatus(load(KEYS.clinicStatus, null)),
  supplyRequests: load(KEYS.supplyRequests),
  infectionChecks: load(KEYS.infectionChecks),
  docs: {
    research: load(KEYS.research),
    epicrisis: load(KEYS.epicrisis),
    prescriptions: load(KEYS.prescriptions).map(normalizePrescription),
  },
  logs: load(KEYS.logs),
})

function addLog(message) {
  state.logs.unshift({ id: uid('log'), message, at: new Date().toISOString() })
  state.logs.splice(100)
  save(KEYS.logs, state.logs)
}

function addAppointment(payload) {
  const appointmentDate = normalizeDateOnly(
    payload.appointmentDate || payload.requestedDate || payload.scheduledDate || payload.date,
  )
  const record = normalizeAppointment({
    id: uid('appt'),
    ...payload,
    // Persist the patient's selected visit date in dedicated fields as well as
    // the legacy `date` field used by the calendar.
    date: appointmentDate,
    appointmentDate,
    requestedDate: appointmentDate,
    status: 'Не подтверждена',
    pinned: false,
    createdAt: new Date().toISOString(),
  })
  state.appointments.unshift(record)
  save(KEYS.appointments, state.appointments)
  addLog(`Новая запись на приём: ${record.name}`)
  return record
}

function addPharmacyOrder(payload) {
  const record = {
    ...payload,
    id: uid('PHARM'),
    status: 'Новая',
    items: Array.isArray(payload.items) ? payload.items.map((item) => ({
      id: item.id,
      name: String(item.name || 'Товар'),
      category: String(item.category || ''),
      price: Number(item.price || 0),
      qty: Math.max(1, Number(item.qty || 1)),
    })) : [],
    total: Number(payload.total || 0),
    discount: Number(payload.discount || 0),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  state.pharmacyOrders.unshift(record)
  save(KEYS.pharmacyOrders, state.pharmacyOrders)
  addLog(`Аптека: новая заявка ${record.id} от ${record.name || 'посетителя'}`)
  return record
}

function updatePharmacyOrder(id, patch) {
  const index = state.pharmacyOrders.findIndex((item) => item.id === id)
  if (index === -1) return null
  state.pharmacyOrders[index] = {
    ...state.pharmacyOrders[index],
    ...patch,
    updatedAt: new Date().toISOString(),
  }
  save(KEYS.pharmacyOrders, state.pharmacyOrders)
  if (patch.status) addLog(`Аптека: заявка ${id} — ${patch.status}`)
  return state.pharmacyOrders[index]
}

function updateAppointment(id, patch) {
  const index = state.appointments.findIndex((item) => item.id === id)
  if (index === -1) return
  state.appointments[index] = normalizeAppointment({ ...state.appointments[index], ...patch })
  save(KEYS.appointments, state.appointments)
}

function setAppointmentStatus(id, status) {
  const appointment = state.appointments.find((item) => item.id === id)
  if (!appointment) return
  updateAppointment(id, { status })
  addLog(`Запись ${appointment.name}: статус «${status}»`)
}

function toggleAppointmentPin(id) {
  const appointment = state.appointments.find((item) => item.id === id)
  if (!appointment) return
  updateAppointment(id, { pinned: !appointment.pinned })
  addLog(`${appointment.pinned ? 'Откреплена' : 'Закреплена'} запись: ${appointment.name}`)
}

function clearAppointments() {
  state.appointments.splice(0)
  save(KEYS.appointments, state.appointments)
  addLog('Очищен календарь записей')
}

function savePatient(payload) {
  const existing = payload.id ? state.patients.find((item) => item.id === payload.id) : null
  const record = normalizePatient({
    ...(existing || {}),
    ...payload,
    id: payload.id || uid('PT'),
    updatedAt: new Date().toISOString(),
  })

  if (payload.id) {
    const index = state.patients.findIndex((patient) => patient.id === payload.id)
    if (index !== -1) state.patients[index] = record
    addLog(`Обновлена карта пациента: ${record.name}`)
  } else {
    state.patients.unshift(record)
    addLog(`Создана карта пациента: ${record.name}`)
  }

  save(KEYS.patients, state.patients)
  const staffToken = localStorage.getItem('mount_zonah_staff_token_v2') || ''
  if (staffToken) apiRequest('/api/staff/patients', { method: 'PUT', body: record, token: staffToken }).catch(() => {})
  return record
}

function deletePatient(id) {
  const patient = state.patients.find((item) => item.id === id)
  const index = state.patients.findIndex((item) => item.id === id)
  if (index === -1) return

  const account = state.patientAccounts.find((item) => item.patientId === id)
  if (account) {
    account.patientId = ''
    account.updatedAt = new Date().toISOString()
    save(KEYS.patientAccounts, state.patientAccounts)
  }

  state.patients.splice(index, 1)
  save(KEYS.patients, state.patients)
  const staffToken = localStorage.getItem('mount_zonah_staff_token_v2') || ''
  if (staffToken) apiRequest(`/api/staff/patients/${encodeURIComponent(id)}`, { method: 'DELETE', token: staffToken }).catch(() => {})
  addLog(`Удалена карта пациента: ${patient?.name || id}`)
}


async function syncPatientCardsFromServer() {
  const token = localStorage.getItem('mount_zonah_staff_token_v2') || ''
  if (!token) return state.patients
  try {
    const result = await apiRequest('/api/staff/patients', { token })
    const remotePatients = Array.isArray(result.patients) ? result.patients : []
    const remoteIds = new Set(remotePatients.map((patient) => patient.id))
    for (const localPatient of state.patients) {
      if (!remoteIds.has(localPatient.id)) {
        try { await apiRequest('/api/staff/patients', { method: 'PUT', body: localPatient, token }) } catch {}
      }
    }
    const refreshed = await apiRequest('/api/staff/patients', { token })
    const merged = new Map(state.patients.map((patient) => [patient.id, patient]))
    for (const patient of refreshed.patients || []) merged.set(patient.id, normalizePatient(patient))
    state.patients = [...merged.values()]
    save(KEYS.patients, state.patients)
  } catch {}
  return state.patients
}

function addVisit(payload) {
  const record = { id: uid('visit'), ...payload, createdAt: new Date().toISOString() }
  state.visits.unshift(record)
  save(KEYS.visits, state.visits)
  const patient = state.patients.find((item) => item.id === record.patientId)
  addLog(`Зарегистрирован визит${patient ? `: ${patient.name}` : ''}`)
  return record
}

function deleteVisit(id) {
  const index = state.visits.findIndex((item) => item.id === id)
  if (index === -1) return
  state.visits.splice(index, 1)
  save(KEYS.visits, state.visits)
  addLog('Удалён визит из карты пациента')
}

function visitsForPatient(patientId) {
  return state.visits.filter((visit) => visit.patientId === patientId)
}

function addPatientNote(payload) {
  const record = { id: uid('note'), ...payload, createdAt: new Date().toISOString() }
  state.patientNotes.unshift(record)
  save(KEYS.patientNotes, state.patientNotes)
  addLog('Добавлена пометка в карту пациента')
  return record
}

function deletePatientNote(id) {
  const index = state.patientNotes.findIndex((item) => item.id === id)
  if (index === -1) return
  state.patientNotes.splice(index, 1)
  save(KEYS.patientNotes, state.patientNotes)
}

function notesForPatient(patientId) {
  return state.patientNotes.filter((note) => note.patientId === patientId)
}


function patientAccountById(id) {
  return state.patientAccounts.find((account) => account.id === id) || null
}

function patientAccountByUsername(username) {
  const normalized = String(username || '').trim().toLowerCase()
  return state.patientAccounts.find((account) => account.username === normalized) || null
}

function accountForPatient(patientId) {
  return state.patientAccounts.find((account) => account.patientId === patientId) || null
}

function portalItemsForAccount(accountId) {
  return state.portalItems
    .filter((item) => item.accountId === accountId && !item.revokedAt)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

function balanceRequestsForAccount(accountId) {
  return state.balanceRequests
    .filter((item) => item.accountId === accountId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

function balanceTransactionsForAccount(accountId) {
  return state.balanceTransactions
    .filter((item) => item.accountId === accountId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

function createPatientPortalInvite(patientId, actor = 'Сотрудник') {
  const patient = patientById(patientId)
  if (!patient) return null

  const existingAccount = accountForPatient(patientId)
  if (existingAccount) return { error: 'already_linked', account: existingAccount }

  const existingInvite = state.portalInvites.find((invite) =>
    invite.patientId === patientId
    && invite.status === 'Активно'
    && new Date(invite.expiresAt).getTime() > Date.now(),
  )
  if (existingInvite) return existingInvite

  let code = portalInviteCode()
  while (state.portalInvites.some((invite) => invite.code === code)) code = portalInviteCode()

  const record = {
    id: uid('INV'),
    code,
    patientId,
    status: 'Активно',
    createdBy: actor,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    usedAt: '',
    accountId: '',
  }

  state.portalInvites.unshift(record)
  save(KEYS.portalInvites, state.portalInvites)
  addLog(`Создано приглашение в кабинет пациента: ${patient.name} — ${record.code}`)
  return record
}

function revokePatientPortalInvite(id, actor = 'Сотрудник') {
  const invite = state.portalInvites.find((item) => item.id === id)
  if (!invite || invite.status !== 'Активно') return
  invite.status = 'Отменено'
  invite.revokedAt = new Date().toISOString()
  invite.revokedBy = actor
  save(KEYS.portalInvites, state.portalInvites)
  addLog(`Отменено приглашение в кабинет: ${invite.code}`)
}


function invalidatePortalInvites(patientId, actor = 'Сотрудник', reason = 'Связь кабинета изменена') {
  let changed = false
  state.portalInvites.forEach((invite) => {
    if (invite.patientId === patientId && invite.status === 'Активно') {
      invite.status = 'Отменено'
      invite.revokedAt = new Date().toISOString()
      invite.revokedBy = actor
      invite.revokeReason = reason
      changed = true
    }
  })
  if (changed) save(KEYS.portalInvites, state.portalInvites)
}

function linkPatientAccount(accountId, patientId, actor = 'Сотрудник') {
  const account = patientAccountById(accountId)
  const patient = patientById(patientId)
  if (!account || !patient) return null

  const previousForPatient = accountForPatient(patientId)
  if (previousForPatient && previousForPatient.id !== account.id) {
    previousForPatient.patientId = ''
    previousForPatient.updatedAt = new Date().toISOString()
  }

  if (account.patientId && account.patientId !== patientId) {
    const previousPatient = patientById(account.patientId)
    if (previousPatient?.portalAccountId === account.id) previousPatient.portalAccountId = ''
  }

  account.patientId = patientId
  account.fullName = account.fullName || patient.name
  account.phone = account.phone || patient.phone || ''
  account.discord = account.discord || patient.discord || ''
  account.dob = account.dob || patient.dob || ''
  account.updatedAt = new Date().toISOString()
  patient.portalAccountId = account.id
  patient.updatedAt = new Date().toISOString()

  invalidatePortalInvites(patientId, actor, 'Кабинет привязан сотрудником')
  save(KEYS.patientAccounts, state.patientAccounts)
  save(KEYS.patients, state.patients)
  addLog(`Кабинет ${account.username} привязан к пациенту ${patient.name} — ${actor}`)
  return account
}

function unlinkPatientAccount(accountId, actor = 'Сотрудник') {
  const account = patientAccountById(accountId)
  if (!account) return null
  const patient = patientById(account.patientId)
  if (patient?.portalAccountId === account.id) {
    patient.portalAccountId = ''
    patient.updatedAt = new Date().toISOString()
  }
  account.patientId = ''
  account.updatedAt = new Date().toISOString()
  save(KEYS.patientAccounts, state.patientAccounts)
  save(KEYS.patients, state.patients)
  addLog(`Кабинет ${account.username} отвязан от медицинской карты — ${actor}`)
  return account
}

function createPatientAccount(payload) {
  const username = String(payload.username || '').trim().toLowerCase()
  if (!username || patientAccountByUsername(username)) return { error: 'username_exists' }

  let linkedPatientId = ''
  let invite = null
  const inviteCode = String(payload.inviteCode || '').trim().toUpperCase()

  if (inviteCode) {
    invite = state.portalInvites.find((item) =>
      item.code === inviteCode
      && item.status === 'Активно'
      && new Date(item.expiresAt).getTime() > Date.now(),
    )
    if (!invite) return { error: 'invalid_invite' }
    linkedPatientId = invite.patientId
  }

  const record = normalizePortalAccount({
    id: uid('ACC'),
    username,
    passwordHash: payload.passwordHash || '',
    fullName: payload.fullName || '',
    dob: payload.dob || '',
    phone: payload.phone || '',
    discord: payload.discord || '',
    patientId: linkedPatientId,
    status: 'Активен',
    balance: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })

  state.patientAccounts.unshift(record)

  if (invite) {
    invite.status = 'Использовано'
    invite.usedAt = new Date().toISOString()
    invite.accountId = record.id
    const patient = patientById(invite.patientId)
    if (patient) {
      patient.portalAccountId = record.id
      patient.updatedAt = new Date().toISOString()
    }
  }

  save(KEYS.patientAccounts, state.patientAccounts)
  save(KEYS.portalInvites, state.portalInvites)
  save(KEYS.patients, state.patients)
  addLog(`Зарегистрирован кабинет пациента: ${record.username}${linkedPatientId ? ' — привязан к карте' : ''}`)
  return record
}

function createPatientAccountForPatient(patientId, payload, actor = 'Сотрудник') {
  const patient = patientById(patientId)
  if (!patient) return { error: 'patient_missing' }

  const linked = accountForPatient(patientId)
  if (linked) return { error: 'already_linked', account: linked }

  const username = String(payload.username || '').trim().toLowerCase()
  if (!username || patientAccountByUsername(username)) return { error: 'username_exists' }

  const record = normalizePortalAccount({
    id: uid('ACC'),
    username,
    passwordHash: payload.passwordHash || '',
    fullName: patient.name || payload.fullName || '',
    dob: patient.dob || payload.dob || '',
    phone: patient.phone || payload.phone || '',
    discord: patient.discord || payload.discord || '',
    patientId,
    status: 'Активен',
    balance: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })

  state.patientAccounts.unshift(record)
  invalidatePortalInvites(patientId, actor, 'Кабинет создан сотрудником')
  patient.portalAccountId = record.id
  patient.updatedAt = new Date().toISOString()
  save(KEYS.patientAccounts, state.patientAccounts)
  save(KEYS.patients, state.patients)
  addLog(`Сотрудник ${actor} создал кабинет ${record.username} для пациента ${patient.name}`)
  return record
}

function updatePatientAccount(accountId, patch, actor = 'Patient') {
  const account = patientAccountById(accountId)
  if (!account) return null

  const safePatch = { ...patch }
  delete safePatch.balance
  delete safePatch.patientId
  delete safePatch.id
  delete safePatch.username

  Object.assign(account, safePatch, { updatedAt: new Date().toISOString() })
  save(KEYS.patientAccounts, state.patientAccounts)
  if (actor !== 'Patient') addLog(`Обновлён кабинет ${account.username} — ${actor}`)
  return account
}

function recordPatientLogin(accountId) {
  const account = patientAccountById(accountId)
  if (!account) return
  account.lastLoginAt = new Date().toISOString()
  save(KEYS.patientAccounts, state.patientAccounts)
}

function publishPatientPortalItem(payload) {
  const account = payload.accountId
    ? patientAccountById(payload.accountId)
    : accountForPatient(payload.patientId)
  if (!account) return { error: 'account_missing' }

  const duplicate = payload.sourceId
    ? state.portalItems.find((item) =>
        item.accountId === account.id
        && item.type === payload.type
        && item.sourceId === payload.sourceId
        && !item.revokedAt,
      )
    : null
  if (duplicate) return { error: 'already_published', item: duplicate }

  const record = normalizePortalItem({
    id: uid('PORTAL'),
    accountId: account.id,
    patientId: account.patientId || payload.patientId || '',
    type: payload.type || 'notice',
    sourceId: payload.sourceId || '',
    title: payload.title || 'Сообщение клиники',
    subtitle: payload.subtitle || '',
    content: payload.content || {},
    author: payload.author || 'Сотрудник',
    createdAt: new Date().toISOString(),
  })

  state.portalItems.unshift(record)
  save(KEYS.portalItems, state.portalItems)
  addLog(`В кабинет ${account.username} отправлено: ${record.title}`)
  return record
}

function revokePatientPortalItem(id, actor = 'Сотрудник') {
  const item = state.portalItems.find((entry) => entry.id === id)
  if (!item || item.revokedAt) return
  item.revokedAt = new Date().toISOString()
  item.revokedBy = actor
  save(KEYS.portalItems, state.portalItems)
  addLog(`Отозвана публикация из кабинета пациента: ${item.title}`)
}

function markPatientPortalItemRead(id, accountId) {
  const item = state.portalItems.find((entry) => entry.id === id && entry.accountId === accountId)
  if (!item || item.readAt) return
  item.readAt = new Date().toISOString()
  save(KEYS.portalItems, state.portalItems)
}

function requestBalanceTopUp(accountId, amount, note = '') {
  const account = patientAccountById(accountId)
  const value = Number(amount || 0)
  if (!account || !Number.isFinite(value) || value <= 0) return null

  const record = {
    id: uid('TOPUP'),
    accountId,
    amount: Math.round(value * 100) / 100,
    note: String(note || '').trim(),
    status: 'Ожидает',
    createdAt: new Date().toISOString(),
    resolvedAt: '',
    actor: '',
  }

  state.balanceRequests.unshift(record)
  save(KEYS.balanceRequests, state.balanceRequests)
  addLog(`Запрос пополнения ${account.username}: ${record.amount}$`)
  return record
}

function adjustPatientBalance(accountId, delta, reason = '', actor = 'Сотрудник', meta = {}) {
  const account = patientAccountById(accountId)
  const value = Math.round(Number(delta || 0) * 100) / 100
  if (!account || !Number.isFinite(value) || value === 0) return null

  const before = Number(account.balance || 0)
  const after = Math.round((before + value) * 100) / 100
  account.balance = after
  account.updatedAt = new Date().toISOString()

  const transaction = {
    id: uid('BAL'),
    accountId,
    amount: value,
    before,
    after,
    reason: String(reason || '').trim() || (value > 0 ? 'Пополнение баланса' : 'Списание баланса'),
    actor,
    requestId: meta.requestId || '',
    createdAt: new Date().toISOString(),
  }

  state.balanceTransactions.unshift(transaction)
  save(KEYS.patientAccounts, state.patientAccounts)
  save(KEYS.balanceTransactions, state.balanceTransactions)
  addLog(`Баланс ${account.username}: ${value > 0 ? '+' : ''}${value}$ → ${after}$ — ${actor}`)
  return transaction
}

function resolveBalanceRequest(id, status, actor = 'Сотрудник') {
  const request = state.balanceRequests.find((item) => item.id === id)
  if (!request || request.status !== 'Ожидает') return null
  if (!['Одобрено', 'Отклонено'].includes(status)) return null

  request.status = status
  request.actor = actor
  request.resolvedAt = new Date().toISOString()

  if (status === 'Одобрено') {
    adjustPatientBalance(
      request.accountId,
      Number(request.amount || 0),
      'Пополнение по запросу пациента',
      actor,
      { requestId: request.id },
    )
  }

  save(KEYS.balanceRequests, state.balanceRequests)
  const account = patientAccountById(request.accountId)
  addLog(`Запрос пополнения ${account?.username || request.accountId}: ${status}`)
  return request
}

function addEmploymentApplication(payload) {
  const record = {
    id: uid('JOB'),
    ...payload,
    status: 'Нуждается в подтверждении',
    reviewerNote: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  state.applications.unshift(record)
  save(KEYS.applications, state.applications)
  addLog(`Получена заявка на трудоустройство: ${record.fullName}`)
  return record
}

function updateEmploymentApplication(id, patch) {
  const index = state.applications.findIndex((item) => item.id === id)
  if (index === -1) return
  state.applications[index] = {
    ...state.applications[index],
    ...patch,
    updatedAt: new Date().toISOString(),
  }
  save(KEYS.applications, state.applications)
  const item = state.applications[index]
  if (patch.status) addLog(`Заявка ${item.fullName}: статус «${patch.status}»`)
}


function addReview(payload) {
  const record = {
    id: uid('RV'),
    ...payload,
    rating: Number(payload.rating || 5),
    status: 'На модерации',
    featured: false,
    date: new Date().toISOString().slice(0, 10),
    createdAt: new Date().toISOString(),
  }
  state.reviews.unshift(record)
  save(KEYS.reviews, state.reviews)
  addLog(`Новый отзыв: ${record.name}`)
  return record
}

function updateReview(id, patch) {
  const index = state.reviews.findIndex((item) => item.id === id)
  if (index === -1) return
  state.reviews[index] = { ...state.reviews[index], ...patch }
  save(KEYS.reviews, state.reviews)
}

function updatePromotion(id, patch) {
  const index = state.promotions.findIndex((item) => item.id === id)
  if (index === -1) return
  const safePatch = { ...patch }
  if ('discount' in safePatch) safePatch.discount = Math.max(0, Math.min(40, Number(safePatch.discount || 0)))
  state.promotions[index] = { ...state.promotions[index], ...safePatch }
  save(KEYS.promotions, state.promotions)
  addLog(`Обновлена акция: ${state.promotions[index].title}`)
}

function addPromotion(payload) {
  const record = {
    id: uid('PROMO'),
    ...payload,
    discount: Math.max(0, Math.min(40, Number(payload.discount || 0))),
    active: true,
    featured: false,
  }
  state.promotions.unshift(record)
  save(KEYS.promotions, state.promotions)
  addLog(`Создана акция: ${record.title}`)
  return record
}



function normalizePromoCode(payload) {
  return {
    id: payload.id || uid('CODE'),
    code: String(payload.code || '').trim().toUpperCase().replace(/\s+/g, ''),
    discount: Math.max(1, Math.min(40, Number(payload.discount || 1))),
    description: payload.description || '',
    minSubtotal: Math.max(0, Number(payload.minSubtotal || 0)),
    expiresAt: payload.expiresAt || '',
    active: payload.active !== false,
    createdAt: payload.createdAt || new Date().toISOString(),
  }
}

function promoCodeStatus(record) {
  if (!record?.active) return 'Отключён'
  if (record.expiresAt && new Date(record.expiresAt).getTime() <= Date.now()) return 'Истёк'
  return 'Активен'
}

function addPromoCode(payload) {
  const record = normalizePromoCode(payload)
  if (!record.code) return null
  if (state.promoCodes.some((item) => item.code === record.code)) return null
  state.promoCodes.unshift(record)
  save(KEYS.promoCodes, state.promoCodes)
  addLog(`Создан промокод ${record.code} — ${record.discount}%`)
  return record
}

function updatePromoCode(id, patch) {
  const index = state.promoCodes.findIndex((item) => item.id === id)
  if (index === -1) return
  state.promoCodes[index] = normalizePromoCode({ ...state.promoCodes[index], ...patch, id })
  save(KEYS.promoCodes, state.promoCodes)
}

function deletePromoCode(id) {
  const item = state.promoCodes.find((entry) => entry.id === id)
  const index = state.promoCodes.findIndex((entry) => entry.id === id)
  if (index === -1) return
  state.promoCodes.splice(index, 1)
  save(KEYS.promoCodes, state.promoCodes)
  addLog(`Удалён промокод ${item?.code || id}`)
}

function findPromoCode(code) {
  const normalized = String(code || '').trim().toUpperCase().replace(/\s+/g, '')
  return state.promoCodes.find((item) => item.code === normalized) || null
}

function addNews(payload) {
  const record = {
    id: uid('NEWS'),
    ...payload,
    status: payload.status || 'Черновик',
    featured: Boolean(payload.featured),
    date: payload.date || new Date().toISOString().slice(0, 10),
    author: payload.author || 'Сотрудник',
    createdAt: new Date().toISOString(),
  }
  state.news.unshift(record)
  save(KEYS.news, state.news)
  addLog(`Создана новость: ${record.title}`)
  return record
}

function updateNews(id, patch) {
  const index = state.news.findIndex((item) => item.id === id)
  if (index === -1) return
  state.news[index] = { ...state.news[index], ...patch, updatedAt: new Date().toISOString() }
  save(KEYS.news, state.news)
  if (patch.status) addLog(`Новость «${state.news[index].title}»: ${patch.status}`)
}

function deleteNews(id) {
  const item = state.news.find((entry) => entry.id === id)
  const index = state.news.findIndex((entry) => entry.id === id)
  if (index === -1) return
  state.news.splice(index, 1)
  save(KEYS.news, state.news)
  addLog(`Удалена новость: ${item?.title || id}`)
}

function addGalleryItem(payload) {
  const record = {
    id: uid('GAL'),
    ...payload,
    status: payload.status || 'Черновик',
    featured: Boolean(payload.featured),
    createdAt: new Date().toISOString(),
  }
  state.gallery.unshift(record)
  save(KEYS.gallery, state.gallery)
  addLog(`Добавлено изображение в галерею: ${record.title}`)
  return record
}

function updateGalleryItem(id, patch) {
  const index = state.gallery.findIndex((item) => item.id === id)
  if (index === -1) return
  state.gallery[index] = { ...state.gallery[index], ...patch }
  save(KEYS.gallery, state.gallery)
}

function deleteGalleryItem(id) {
  const index = state.gallery.findIndex((item) => item.id === id)
  if (index === -1) return
  state.gallery.splice(index, 1)
  save(KEYS.gallery, state.gallery)
  addLog('Удалено изображение из галереи')
}

function addOperationTask(payload) {
  const record = {
    id: uid('TASK'),
    ...payload,
    status: payload.status || 'Открыта',
    priority: payload.priority || 'Обычный',
    createdAt: new Date().toISOString(),
  }
  state.operationTasks.unshift(record)
  save(KEYS.operationTasks, state.operationTasks)
  addLog(`Операционный центр: новая задача «${record.title}»`)
  return record
}

function updateOperationTask(id, patch) {
  const index = state.operationTasks.findIndex((item) => item.id === id)
  if (index === -1) return
  state.operationTasks[index] = { ...state.operationTasks[index], ...patch }
  save(KEYS.operationTasks, state.operationTasks)
}

function deleteOperationTask(id) {
  const index = state.operationTasks.findIndex((item) => item.id === id)
  if (index === -1) return
  state.operationTasks.splice(index, 1)
  save(KEYS.operationTasks, state.operationTasks)
}

function updateClinicRoom(id, patch) {
  const index = state.clinicRooms.findIndex((item) => item.id === id)
  if (index === -1) return
  state.clinicRooms[index] = { ...state.clinicRooms[index], ...patch }
  save(KEYS.clinicRooms, state.clinicRooms)
}

function saveChild(payload) {
  const record = { ...payload, id: payload.id || uid('CH'), updatedAt: new Date().toISOString() }
  if (payload.id) {
    const index = state.shelter.children.findIndex((child) => child.id === payload.id)
    if (index !== -1) state.shelter.children[index] = record
    addLog(`Приют: обновлено личное дело ребёнка — ${record.name}`)
  } else {
    state.shelter.children.unshift(record)
    addLog(`Приют: создано личное дело ребёнка — ${record.name}`)
  }
  save(KEYS.children, state.shelter.children)
  return record
}

function deleteChild(id) {
  const child = state.shelter.children.find((item) => item.id === id)
  const index = state.shelter.children.findIndex((item) => item.id === id)
  if (index === -1) return
  state.shelter.children.splice(index, 1)
  save(KEYS.children, state.shelter.children)
  addLog(`Приют: удалено личное дело ребёнка — ${child?.name || id}`)
}

function saveGuardian(payload) {
  const record = normalizeGuardian({ ...payload, id: payload.id || uid('GD'), updatedAt: new Date().toISOString() })
  if (payload.id) {
    const index = state.shelter.guardians.findIndex((guardian) => guardian.id === payload.id)
    if (index !== -1) state.shelter.guardians[index] = record
    addLog(`Приют: обновлено личное дело опекуна — ${record.name}`)
  } else {
    state.shelter.guardians.unshift(record)
    addLog(`Приют: создано личное дело опекуна — ${record.name}`)
  }
  save(KEYS.guardians, state.shelter.guardians)
  return record
}

function deleteGuardian(id) {
  const guardian = state.shelter.guardians.find((item) => item.id === id)
  const index = state.shelter.guardians.findIndex((item) => item.id === id)
  if (index === -1) return
  state.shelter.guardians.splice(index, 1)
  state.shelter.children.forEach((child) => {
    if (child.guardianId === id) child.guardianId = ''
  })
  save(KEYS.guardians, state.shelter.guardians)
  save(KEYS.children, state.shelter.children)
  addLog(`Приют: удалено личное дело опекуна — ${guardian?.name || id}`)
}

function makeReceiptNumber() {
  const now = new Date()
  const date = now.toISOString().slice(0, 10).replaceAll('-', '')
  const suffix = String(now.getTime()).slice(-6)
  return `PB-${date}-${suffix}`
}

function saveReceipt(payload) {
  const record = { id: uid('receipt'), receiptNumber: makeReceiptNumber(), ...payload, createdAt: new Date().toISOString() }
  state.receipts.unshift(record)
  save(KEYS.receipts, state.receipts)
  const patient = state.patients.find((item) => item.id === record.patientId)
  addLog(`Создан чек ${record.receiptNumber}${patient ? ` — ${patient.name}` : ''}`)
  return record
}

function deleteReceipt(id) {
  const receipt = state.receipts.find((item) => item.id === id)
  const index = state.receipts.findIndex((item) => item.id === id)
  if (index === -1) return
  state.receipts.splice(index, 1)
  save(KEYS.receipts, state.receipts)
  addLog(`Удалён чек ${receipt?.receiptNumber || id}`)
}

function receiptsForPatient(patientId) {
  return state.receipts.filter((receipt) => receipt.patientId === patientId)
}

function addDocument(type, payload) {
  if (!state.docs[type]) return

  const baseRecord = { id: uid(type), ...payload, createdAt: new Date().toISOString() }
  const record = type === 'prescriptions' ? normalizePrescription(baseRecord) : baseRecord

  state.docs[type].unshift(record)
  save(KEYS[type], state.docs[type])
  addLog(`Добавлен документ: ${record.title}`)
  return record
}

function deleteDocument(type, id) {
  if (!state.docs[type]) return
  const index = state.docs[type].findIndex((item) => item.id === id)
  if (index === -1) return
  state.docs[type].splice(index, 1)
  save(KEYS[type], state.docs[type])
  addLog('Удалён медицинский документ')
}


function saveStaffMember(payload) {
  const existing=payload.id?state.staff.find((item)=>item.id===payload.id):null
  const record=normalizeStaffMember({...(existing||{}),...payload,id:payload.id||uid('STAFF'),updatedAt:new Date().toISOString()})
  const index=state.staff.findIndex((item)=>item.id===record.id)
  if(index===-1){state.staff.unshift(record);addLog(`Персонал: добавлен сотрудник ${record.name}`)}else{state.staff[index]=record;addLog(`Персонал: обновлён сотрудник ${record.name}`)}
  save(KEYS.staff,state.staff);return record
}
function deleteStaffMember(id){const item=state.staff.find((e)=>e.id===id);const index=state.staff.findIndex((e)=>e.id===id);if(index===-1)return;state.staff.splice(index,1);save(KEYS.staff,state.staff);addLog(`Персонал: удалён сотрудник ${item?.name||id}`)}
function updateClinicStatusSettings(patch){state.clinicStatus=normalizeClinicStatus({...state.clinicStatus,...patch,updatedAt:new Date().toISOString()});save(KEYS.clinicStatus,state.clinicStatus);addLog(`Статус клиники: режим ${state.clinicStatus.mode==='auto'?'автоматический':'ручной'}`);return state.clinicStatus}
function getClinicOperationalStatus(date=new Date()){
  const config=state.clinicStatus
  if(config.mode==='manual'){const status=config.manualStatus||'Закрыта';return {status,tone:status==='Открыта'?'open':status==='Загружена'?'busy':'closed',message:status==='Загружена'?config.busyMessage:status==='Закрыта'?config.closedMessage:'Клиника принимает пациентов.',source:'manual'}}
  const {hour}=moscowParts(date)
  if(hour>=config.openHourMsk&&hour<config.closeHourMsk)return {status:'Открыта',tone:'open',message:'Клиника принимает пациентов в плановом режиме.',source:'auto'}
  return {status:'Экстренные случаи / по записи',tone:'limited',message:config.closedMessage,source:'auto'}
}
function addSupplyRequest(payload){const record={id:uid('SUP'),status:'Новая',priority:'Обычный',...payload,createdAt:new Date().toISOString()};state.supplyRequests.unshift(record);save(KEYS.supplyRequests,state.supplyRequests);addLog(`Снабжение: новая заявка «${record.item||record.title||'без названия'}»`);return record}
function updateSupplyRequest(id,patch){const index=state.supplyRequests.findIndex((i)=>i.id===id);if(index===-1)return;state.supplyRequests[index]={...state.supplyRequests[index],...patch};save(KEYS.supplyRequests,state.supplyRequests)}
function addInfectionCheck(payload){const record={id:uid('INF'),status:'Открыто',...payload,createdAt:new Date().toISOString()};state.infectionChecks.unshift(record);save(KEYS.infectionChecks,state.infectionChecks);addLog(`Инфекционный контроль: ${record.area||'новая проверка'}`);return record}
function updateInfectionCheck(id,patch){const index=state.infectionChecks.findIndex((i)=>i.id===id);if(index===-1)return;state.infectionChecks[index]={...state.infectionChecks[index],...patch};save(KEYS.infectionChecks,state.infectionChecks)}

function recordCodeBlue(location, actor = 'Сотрудник') {
  addLog(`CODE BLUE — ${location} — объявил ${actor}`)
}

function recordAmberAlert(event, actor = 'Сотрудник') {
  addLog(`AMBER ALERT — ${event?.child?.name || 'ребёнок'} — ${event?.lastSeenLocation || 'локация не указана'} — объявил ${actor}`)
}

function recordAmberClear(event, actor = 'Сотрудник') {
  addLog(`AMBER ALERT ЗАВЕРШЁН — ${event?.child?.name || 'ребёнок'} — завершил ${actor}`)
}

function clearLogs() {
  state.logs.splice(0)
  save(KEYS.logs, state.logs)
}

function patientById(id) { return state.patients.find((patient) => patient.id === id) }
function childById(id) { return state.shelter.children.find((child) => child.id === id) }
function guardianById(id) { return state.shelter.guardians.find((guardian) => guardian.id === id) }

initClinicSync()
export function useClinicStore() {
  return {
    state,
    metrics: computed(() => ({
      patients: state.patients.length,
      patientAccounts: state.patientAccounts.length,
      pendingBalanceRequests: state.balanceRequests.filter((item) => item.status === 'Ожидает').length,
      appointments: state.appointments.length,
      pendingAppointments: state.appointments.filter((item) => (item.status || 'Не подтверждена') === 'Не подтверждена').length,
      applications: state.applications.length,
      pharmacyOrders: state.pharmacyOrders.length,
      pendingPharmacyOrders: state.pharmacyOrders.filter((item) => !['Выдана', 'Отменена'].includes(item.status)).length,
      pendingApplications: state.applications.filter((item) => item.status === 'Нуждается в подтверждении').length,
      research: state.docs.research.length,
      epicrisis: state.docs.epicrisis.length,
      children: state.shelter.children.length,
      guardians: state.shelter.guardians.length,
      receipts: state.receipts.length,
      reviews: state.reviews.filter((item) => item.status === 'Опубликован').length,
      promotions: state.promotions.filter((item) => item.active).length,
      promoCodes: state.promoCodes.filter((item) => promoCodeStatus(item) === 'Активен').length,
      news: state.news.filter((item) => item.status === 'Опубликована').length,
      gallery: state.gallery.filter((item) => item.status === 'Опубликовано').length,
      operationTasks: state.operationTasks.filter((item) => item.status !== 'Выполнена').length,
      staff: state.staff.filter((item) => item.active).length,
      supplyRequests: state.supplyRequests.filter((item) => item.status !== 'Закрыта').length,
      infectionChecks: state.infectionChecks.filter((item) => item.status !== 'Закрыто').length,
    })),
    addAppointment,
    addPharmacyOrder,
    updatePharmacyOrder,
    updateAppointment,
    setAppointmentStatus,
    toggleAppointmentPin,
    clearAppointments,
    savePatient,
    deletePatient,
    syncPatientCardsFromServer,
    addVisit,
    deleteVisit,
    visitsForPatient,
    addPatientNote,
    deletePatientNote,
    notesForPatient,
    createPatientAccount,
    createPatientAccountForPatient,
    updatePatientAccount,
    recordPatientLogin,
    patientAccountById,
    patientAccountByUsername,
    accountForPatient,
    createPatientPortalInvite,
    revokePatientPortalInvite,
    linkPatientAccount,
    unlinkPatientAccount,
    portalItemsForAccount,
    publishPatientPortalItem,
    revokePatientPortalItem,
    markPatientPortalItemRead,
    requestBalanceTopUp,
    balanceRequestsForAccount,
    balanceTransactionsForAccount,
    adjustPatientBalance,
    resolveBalanceRequest,
    addEmploymentApplication,
    addReview,
    updateReview,
    addPromotion,
    updatePromotion,
    addPromoCode,
    updatePromoCode,
    deletePromoCode,
    findPromoCode,
    promoCodeStatus,
    addNews,
    updateNews,
    deleteNews,
    addGalleryItem,
    updateGalleryItem,
    deleteGalleryItem,
    addOperationTask,
    updateOperationTask,
    deleteOperationTask,
    updateClinicRoom,
    saveStaffMember,
    deleteStaffMember,
    updateClinicStatusSettings,
    getClinicOperationalStatus,
    addSupplyRequest,
    updateSupplyRequest,
    addInfectionCheck,
    updateInfectionCheck,
    updateEmploymentApplication,
    saveChild,
    deleteChild,
    saveGuardian,
    deleteGuardian,
    saveReceipt,
    deleteReceipt,
    receiptsForPatient,
    addDocument,
    deleteDocument,
    prescriptionStatus,
    refreshPrescriptionStatuses,
    recordCodeBlue,
    recordAmberAlert,
    recordAmberClear,
    clearLogs,
    patientById,
    childById,
    guardianById,
  }
}
