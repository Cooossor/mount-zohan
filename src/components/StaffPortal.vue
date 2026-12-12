<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
import { serviceGroups, services } from '../data/services'
import StaffReceipts from './StaffReceipts.vue'
import StaffPatients from './StaffPatients.vue'
import StaffCalendar from './StaffCalendar.vue'
import StaffApplications from './StaffApplications.vue'
import StaffReviews from './StaffReviews.vue'
import StaffPromotions from './StaffPromotions.vue'
import StaffMedia from './StaffMedia.vue'
import StaffNews from './StaffNews.vue'
import StaffGallery from './StaffGallery.vue'
import StaffOperations from './StaffOperations.vue'
import StaffPromoCodes from './StaffPromoCodes.vue'
import StaffCodeBlueButton from './StaffCodeBlueButton.vue'
import StaffAmberAlertButton from './StaffAmberAlertButton.vue'
import StaffEmergencyCenter from './StaffEmergencyCenter.vue'
import StaffSupportChat from './StaffSupportChat.vue'
import StaffInfectionControl from './StaffInfectionControl.vue'
import StaffLogistics from './StaffLogistics.vue'
import StaffClinicStatus from './StaffClinicStatus.vue'
import StaffPersonnel from './StaffPersonnel.vue'
import StaffPatientAccounts from './StaffPatientAccounts.vue'
import StaffMyProfile from './StaffMyProfile.vue'
import StaffPharmacyOrders from './StaffPharmacyOrders.vue'
import StaffPrescriptionRequests from './StaffPrescriptionRequests.vue'
import StaffAdmin from './StaffAdmin.vue'

const props = defineProps({ staff: { type: Object, default: () => ({}) } })
const emit = defineEmits(['back', 'toast', 'logout', 'profile-update'])
const {
  state,
  metrics,
  clearAppointments,
  savePatient,
  deletePatient,
  syncPatientCardsFromServer,
  saveChild,
  deleteChild,
  saveGuardian,
  deleteGuardian,
  addDocument,
  deleteDocument,
  clearLogs,
  patientById,
  guardianById,
  receiptsForPatient,
  prescriptionStatus,
  refreshPrescriptionStatuses,
} = useClinicStore()

const staffPageNames = ['guest','myProfile','dashboard','directory','calendar','patients','staffServices','receipts','pharmacyOrders','prescriptionRequests','patientAccounts','shelter','shelterChildren','shelterGuardians','research','epicrisis','prescriptions','applications','reviews','promotions','promoCodes','media','operations','emergency','gallery','news','personnel','clinicStatus','logistics','infectionControl','support','payments','logs','admin']
function pageFromStaffHash() {
  const match = window.location.hash.match(/^#staff(?:\/([^?]+))?/)
  const candidate = match?.[1] || 'guest'
  return staffPageNames.includes(candidate) ? candidate : 'guest'
}
const page = ref(pageFromStaffHash())
const isAdmin = computed(() => Boolean(props.staff?.isAdmin || props.staff?.role === 'admin'))
function canAccess(pageName) {
  if (['guest', 'myProfile'].includes(pageName) || isAdmin.value) return true
  return Array.isArray(props.staff?.permissions) && (props.staff.permissions.includes('*') || props.staff.permissions.includes(pageName))
}
function syncStaffHash() {
  const next = pageFromStaffHash()
  page.value = canAccess(next) ? next : 'guest'
  if (page.value !== next) history.replaceState(null, '', '#staff/guest')
}
const patientSearch = ref('')
const selectedPatient = ref(null)
const patientDialog = ref(null)

const shelterOpen = ref(false)
const childSearch = ref('')
const guardianSearch = ref('')
const selectedChild = ref(null)
const selectedGuardian = ref(null)
const childDialog = ref(null)
const guardianDialog = ref(null)

const staffTourOpen = ref(false)
const notificationOpen = ref(false)
const commandOpen = ref(false)
const commandQuery = ref('')
const currentTime = ref(new Date())
let clockTimer
let tourTimer
let prescriptionTimer

function localIsoDate(value = new Date()) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}
const todayIso = computed(() => localIsoDate())
const todayAppointments = computed(() =>
  state.appointments.filter((appointment) => (appointment.appointmentDate || appointment.requestedDate || appointment.date) === todayIso.value),
)
const totalRevenue = computed(() =>
  state.receipts
    .filter((receipt) => receipt.status !== 'Отменён')
    .reduce((sum, receipt) => sum + Number(receipt.total || 0), 0),
)
const recentPatients = computed(() => state.patients.slice(0, 5))
const commandItems = [
  { icon: '☆', title: 'Дашборд', subtitle: 'Сводка госпиталя', target: 'dashboard', key: '1' },
  { icon: '♙', title: 'Мой профиль', subtitle: 'Личные данные и публичная карточка', target: 'myProfile', key: 'M' },
  { icon: '♧', title: 'Пациенты', subtitle: 'База медицинских карт', target: 'patients', key: '2' },
  { icon: '◷', title: 'Календарь', subtitle: 'Записи на приём', target: 'calendar', key: '3' },
  { icon: '▤', title: 'Чеки', subtitle: 'Оплата и услуги', target: 'receipts', key: '4' },
  { icon: '▣', title: 'Заявки аптеки', subtitle: 'Резервирование аптечных товаров', target: 'pharmacyOrders', key: 'A' },
  { icon: '$', title: 'Кабинеты и баланс', subtitle: 'Пациентские счета и пополнения', target: 'patientAccounts', key: 'B' },
  { icon: '▧', title: 'Заявления', subtitle: 'Трудоустройство', target: 'applications', key: '5' },
  { icon: 'N', title: 'Новости', subtitle: 'Редактор публикаций', target: 'news', key: 'N' },
  { icon: '%', title: 'Промокоды', subtitle: 'Скидки аптеки', target: 'promoCodes', key: 'P' },
  { icon: 'G', title: 'Галерея', subtitle: 'Публичные изображения', target: 'gallery', key: 'G' },
  { icon: 'O', title: 'Операционный центр', subtitle: 'Смена и задачи', target: 'operations', key: 'O' },
  { icon: '!', title: 'Экстренные алерты', subtitle: 'Code Blue / Amber / hospital codes', target: 'emergency', key: 'E' },
  { icon: '●', title: 'Статус клиники', subtitle: 'Открыта / загружена / закрыта', target: 'clinicStatus', key: 'S' },
  { icon: '☏', title: 'Чат поддержки', subtitle: 'Вопросы посетителей', target: 'support', key: 'C' },
  { icon: '▦', title: 'Снабжение', subtitle: 'Склад и заявки', target: 'logistics', key: 'L' },
  { icon: '✚', title: 'Инфекционный контроль', subtitle: 'Проверки и санитарные риски', target: 'infectionControl', key: 'I' },
  { icon: '⌂', title: 'Приют', subtitle: 'Дети и опекуны', target: 'shelter', key: '5' },
  { icon: '↗', title: 'Исследования', subtitle: 'Медицинские документы', target: 'research', key: '6' },
  { icon: '▰', title: 'Эпикризы', subtitle: 'Архив эпикризов', target: 'epicrisis', key: '7' },
  { icon: '◉', title: 'Рецепты', subtitle: 'Архив назначений', target: 'prescriptions', key: '8' },
  { icon: 'Rx', title: 'Заявки на рецепты', subtitle: 'Проверка медицинских карт перед одобрением', target: 'prescriptionRequests', key: 'R' },
  { icon: '⚙', title: 'Администрирование', subtitle: 'Выдача и отзыв доступа сотрудников', target: 'admin', key: '9' },
]
const filteredCommandItems = computed(() => {
  const query = commandQuery.value.trim().toLowerCase()
  const available = commandItems.filter((item) => canAccess(item.target))
  if (!query) return available
  return available.filter((item) => `${item.title} ${item.subtitle}`.toLowerCase().includes(query))
})

const staffNotifications = computed(() => [
  { icon: 'N', title: 'Черновики новостей', text: `${state.news.filter((item)=>item.status==='Черновик').length} публикаций ожидают решения`, target: 'news' },
  { icon: 'O', title: 'Задачи смены', text: `${state.operationTasks.filter((item)=>item.status!=='Выполнена').length} открытых задач`, target: 'operations' },
  { icon: '▧', title: 'Новые заявления', text: `${metrics.value.pendingApplications} требуют подтверждения`, target: 'applications' },
  {
    icon: '◷',
    title: 'Записи на сегодня',
    text: `${todayAppointments.value.length} заявок в календаре`,
    target: 'calendar',
  },
  {
    icon: '▤',
    title: 'Чеки',
    text: `${state.receipts.length} чеков сохранено в системе`,
    target: 'receipts',
  },
  {
    icon: '▣',
    title: 'Заявки аптеки',
    text: `${metrics.value.pendingPharmacyOrders} ожидают обработки`,
    target: 'pharmacyOrders',
  },
  {
    icon: '$',
    title: 'Запросы пополнения',
    text: `${metrics.value.pendingBalanceRequests} ожидают решения`,
    target: 'patientAccounts',
  },
  {
    icon: '♧',
    title: 'База пациентов',
    text: `${state.patients.length} карт пациентов`,
    target: 'patients',
  },
])

function staffTime(value = currentTime.value) {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(value)
}

function staffDate(value = currentTime.value) {
  return new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(value)
}

function openCommand() {
  commandOpen.value = true
  window.setTimeout(() => document.querySelector('.commandPalette input')?.focus(), 30)
}

function handleStaffKeydown(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    commandOpen.value ? (commandOpen.value = false) : openCommand()
  }
  if (event.key === 'Escape') {
    commandOpen.value = false
    notificationOpen.value = false
  }
}

function finishStaffTour() {
  staffTourOpen.value = false
  localStorage.setItem('pillbox_staff_tour_seen_v2', '1')
}

onMounted(() => {
  if (!canAccess(page.value)) page.value = 'guest'
  if (!window.location.hash.startsWith('#staff/') || !canAccess(pageFromStaffHash())) history.replaceState(null, '', `#staff/${page.value}`)
  window.addEventListener('hashchange', syncStaffHash)
  if (props.staff?.name) localStorage.setItem('pillbox_staff_actor_v1', props.staff.name)
  clockTimer = window.setInterval(() => {
    currentTime.value = new Date()
  }, 1000)

  syncPatientCardsFromServer()
  refreshPrescriptionStatuses()
  prescriptionTimer = window.setInterval(refreshPrescriptionStatuses, 15000)

  window.addEventListener('keydown', handleStaffKeydown)

  if (!localStorage.getItem('pillbox_staff_tour_seen_v2')) {
    tourTimer = window.setTimeout(() => {
      staffTourOpen.value = true
    }, 500)
  }
})

onBeforeUnmount(() => {
  clearInterval(clockTimer)
  clearInterval(prescriptionTimer)
  clearTimeout(tourTimer)
  window.removeEventListener('keydown', handleStaffKeydown)
  window.removeEventListener('hashchange', syncStaffHash)
})

const titles = {
  guest: 'Рабочая панель',
  myProfile: 'Мой профиль',
  dashboard: 'Дашборд',
  directory: 'Справочник',
  calendar: 'Календарь записей',
  patients: 'Пациенты',
  staffServices: 'Услуги',
  receipts: 'Чеки',
  pharmacyOrders: 'Заявки аптеки',
  prescriptionRequests: 'Заявки на рецепты',
  admin: 'Администрирование',
  patientAccounts: 'Кабинеты и баланс',
  shelter: 'Приют',
  shelterChildren: 'Приют — база данных детей',
  shelterGuardians: 'Приют — база данных опекунов',
  research: 'Исследования',
  epicrisis: 'Эпикризы',
  prescriptions: 'Рецепты',
  applications: 'Заявления',
  reviews: 'Отзывы',
  promotions: 'Акции',
  promoCodes: 'Промокоды',
  media: 'Медиацентр',
  operations: 'Операционный центр',
  emergency: 'Экстренные алерты',
  gallery: 'Галерея',
  news: 'Новости',
  personnel: 'Персонал',
  clinicStatus: 'Статус клиники',
  logistics: 'Снабжение и склад',
  infectionControl: 'Инфекционный контроль',
  support: 'Чат поддержки',
  payments: 'Выплаты',
  logs: 'Лог изменений',
}

const patientForm = reactive({
  id: '',
  name: '',
  dob: '',
  sex: '',
  phone: '',
  blood: '',
  discord: '',
  allergies: '',
  notes: '',
})


const childForm = reactive({
  id: '',
  name: '',
  dob: '',
  sex: '',
  arrivalDate: '',
  status: 'В приюте',
  room: '',
  school: '',
  guardianId: '',
  height: '',
  hair: '',
  eyes: '',
  identifyingMarks: '',
  typicalClothing: '',
  medicalNotes: '',
  socialNotes: '',
  documents: '',
})

const guardianForm = reactive({
  id: '',
  name: '',
  dob: '',
  phone: '',
  discord: '',
  relation: '',
  status: 'Активный',
  address: '',
  documentNo: '',
  work: '',
  notes: '',
})

const docDrafts = reactive({
  research: { patientId: '', title: '', date: '', text: '' },
  epicrisis: {
    patientId: '', title: '', date: localIsoDate(), admissionDate: '', dischargeDate: '',
    department: 'Приёмное отделение', physician: '', admissionDiagnosis: '', finalDiagnosis: '',
    complaints: '', historyOfPresentIllness: '', medicalHistory: '', objectiveStatus: '', vitalSigns: '',
    examinations: '', treatmentCourse: '', conditionAtDischarge: '', outcome: 'Выписан', recommendations: '', notes: '', text: '',
  },
  prescriptions: {
    patientId: '',
    title: '',
    date: new Date().toISOString().slice(0, 10),
    text: '',
    prescriber: '',
    dosage: '',
    instructions: '',
    startAt: new Date().toISOString().slice(0, 16),
    durationValue: 30,
    durationUnit: 'days',
  },
})

const filteredPatients = computed(() => {
  const query = patientSearch.value.trim().toLowerCase()
  return state.patients.filter((patient) =>
    `${patient.name} ${patient.phone || ''} ${patient.discord || ''} ${patient.id}`
      .toLowerCase()
      .includes(query),
  )
})


const filteredChildren = computed(() => {
  const query = childSearch.value.trim().toLowerCase()
  return state.shelter.children.filter((child) =>
    `${child.name} ${child.id} ${child.room || ''} ${child.school || ''} ${child.status || ''}`
      .toLowerCase()
      .includes(query),
  )
})

const filteredGuardians = computed(() => {
  const query = guardianSearch.value.trim().toLowerCase()
  return state.shelter.guardians.filter((guardian) =>
    `${guardian.name} ${guardian.id} ${guardian.phone || ''} ${guardian.discord || ''} ${guardian.documentNo || ''}`
      .toLowerCase()
      .includes(query),
  )
})

const selectedGuardianChildren = computed(() => {
  if (!selectedGuardian.value) return []
  return state.shelter.children.filter((child) => child.guardianId === selectedGuardian.value.id)
})

const selectedPatientReceipts = computed(() => {
  if (!selectedPatient.value) return []
  return receiptsForPatient(selectedPatient.value.id)
})

const selectedRelatedDocs = computed(() => {
  if (!selectedPatient.value) return []
  return Object.entries(state.docs).flatMap(([type, items]) =>
    items
      .filter((item) => item.patientId === selectedPatient.value.id)
      .map((item) => ({ ...item, type })),
  )
})

function open(pageName) {
  if (!canAccess(pageName)) {
    emit('toast', 'У вас нет доступа к этому разделу. Обратитесь к главному администратору.')
    return
  }
  page.value = pageName
  history.replaceState(null, '', `#staff/${pageName}`)
  commandOpen.value = false
  notificationOpen.value = false
  if (['shelter', 'shelterChildren', 'shelterGuardians'].includes(pageName)) {
    shelterOpen.value = true
  }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function toggleShelter() {
  shelterOpen.value = !shelterOpen.value
  if (shelterOpen.value && !['shelter', 'shelterChildren', 'shelterGuardians'].includes(page.value)) {
    open('shelter')
  }
}

function resetPatientForm() {
  Object.assign(patientForm, {
    id: '',
    name: '',
    dob: '',
    sex: '',
    phone: '',
    blood: '',
    discord: '',
    allergies: '',
    notes: '',
  })
}

function submitPatient() {
  savePatient({ ...patientForm })
  resetPatientForm()
  emit('toast', 'Карта пациента сохранена')
}

function editPatient(patient) {
  Object.assign(patientForm, patient)
  open('patients')
}

function removePatient(patient) {
  if (window.confirm(`Удалить карту «${patient.name}»?`)) {
    deletePatient(patient.id)
  }
}

function viewPatient(patient) {
  selectedPatient.value = patient
  patientDialog.value?.showModal()
}


function resetChildForm() {
  Object.assign(childForm, {
    id: '',
    name: '',
    dob: '',
    sex: '',
    arrivalDate: '',
    status: 'В приюте',
    room: '',
    school: '',
    guardianId: '',
    height: '',
    hair: '',
    eyes: '',
    identifyingMarks: '',
    typicalClothing: '',
    medicalNotes: '',
    socialNotes: '',
    documents: '',
  })
}

function submitChild() {
  saveChild({ ...childForm })
  resetChildForm()
  emit('toast', 'Личное дело ребёнка сохранено')
}

function editChild(child) {
  Object.assign(childForm, child)
  open('shelterChildren')
}

function removeChild(child) {
  if (window.confirm(`Удалить личное дело ребёнка «${child.name}»?`)) {
    deleteChild(child.id)
  }
}

function viewChild(child) {
  selectedChild.value = child
  childDialog.value?.showModal()
}

function resetGuardianForm() {
  Object.assign(guardianForm, {
    id: '',
    name: '',
    dob: '',
    phone: '',
    discord: '',
    relation: '',
    status: 'Активный',
    address: '',
    documentNo: '',
    work: '',
    notes: '',
  })
}

function submitGuardian() {
  saveGuardian({ ...guardianForm })
  resetGuardianForm()
  emit('toast', 'Личное дело опекуна сохранено')
}

function editGuardian(guardian) {
  Object.assign(guardianForm, guardian)
  open('shelterGuardians')
}

function removeGuardian(guardian) {
  if (window.confirm(`Удалить личное дело опекуна «${guardian.name}»? Связь с детьми будет снята.`)) {
    deleteGuardian(guardian.id)
  }
}

function viewGuardian(guardian) {
  selectedGuardian.value = guardian
  guardianDialog.value?.showModal()
}

function submitDocument(type) {
  const draft = docDrafts[type]
  if (!draft.patientId) {
    emit('toast', 'Выберите пациента')
    return
  }

  if (type === 'epicrisis' && (!draft.finalDiagnosis.trim() || !draft.conditionAtDischarge.trim() || !draft.physician.trim())) {
    emit('toast', 'Для эпикриза обязательны врач, заключительный диагноз и состояние при выписке')
    return
  }

  const patient = patientById(draft.patientId)
  const payload = type === 'epicrisis'
    ? {
        ...draft,
        title: draft.title.trim() || `Выписной эпикриз — ${patient?.name || 'Пациент'}`,
        text: [
          ['Диагноз при поступлении', draft.admissionDiagnosis], ['Заключительный диагноз', draft.finalDiagnosis],
          ['Жалобы', draft.complaints], ['Анамнез заболевания', draft.historyOfPresentIllness],
          ['Анамнез жизни', draft.medicalHistory], ['Объективный статус', draft.objectiveStatus],
          ['Показатели', draft.vitalSigns], ['Исследования', draft.examinations],
          ['Проведённое лечение', draft.treatmentCourse], ['Состояние при выписке', draft.conditionAtDischarge],
          ['Рекомендации', draft.recommendations], ['Дополнительные сведения', draft.notes],
        ].filter(([, value]) => String(value || '').trim()).map(([label, value]) => `${label}:\n${value}`).join('\n\n'),
        author: props.staff?.fullName || props.staff?.name || 'Сотрудник',
      }
    : { ...draft }

  addDocument(type, payload)

  if (type === 'prescriptions') {
    Object.assign(draft, {
      patientId: '',
      title: '',
      date: new Date().toISOString().slice(0, 10),
      text: '',
      prescriber: '',
      dosage: '',
      instructions: '',
      startAt: new Date().toISOString().slice(0, 16),
      durationValue: 30,
      durationUnit: 'days',
    })
    refreshPrescriptionStatuses()
  } else if (type === 'epicrisis') {
    Object.assign(draft, {
      patientId: '', title: '', date: localIsoDate(), admissionDate: '', dischargeDate: '',
      department: 'Приёмное отделение', physician: '', admissionDiagnosis: '', finalDiagnosis: '',
      complaints: '', historyOfPresentIllness: '', medicalHistory: '', objectiveStatus: '', vitalSigns: '',
      examinations: '', treatmentCourse: '', conditionAtDischarge: '', outcome: 'Выписан', recommendations: '', notes: '', text: '',
    })
  } else {
    Object.assign(draft, { patientId: '', title: '', date: '', text: '' })
  }

  emit('toast', type === 'prescriptions' ? 'Рецепт сохранён и добавлен в карту пациента' : type === 'epicrisis' ? 'Эпикриз сохранён в медицинскую карту' : 'Документ сохранён')
}

function removeDocument(type, id) {
  deleteDocument(type, id)
}

function confirmClearAppointments() {
  if (window.confirm('Очистить все демо-записи?')) clearAppointments()
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(`${value}T12:00:00`)
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function formatDateTime(value) {
  return new Date(value).toLocaleString('ru-RU')
}

function formatPrescriptionDateTime(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function prescriptionDurationLabel(doc) {
  const units = {
    hours: 'ч.',
    days: 'дн.',
    weeks: 'нед.',
    months: 'мес.',
  }
  return `${doc.durationValue || '—'} ${units[doc.durationUnit] || doc.durationUnit || ''}`
}

function money(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(value)
}
</script>

<template>
  <div class="staffApp active">
    <aside class="staffSide">
      <div class="staffLogo">
        <img class="staffBrandMark" src="/mount-zonah-mark.webp" alt="" />
        <div><b>Mount Zonah</b><small>MEDICAL CENTER • STAFF</small></div>
      </div>

      <nav id="staffNav" class="staffNavGrouped">
        <div class="staffNavGroup">
          <small>ОБЗОР</small>
          <button v-if="canAccess('guest')" :class="{ active: page === 'guest' }" @click="open('guest')"><span>✦</span>Главная</button>
          <button v-if="canAccess('dashboard')" :class="{ active: page === 'dashboard' }" @click="open('dashboard')"><span>☆</span>Дашборд</button>
          <button v-if="canAccess('operations')" :class="{ active: page === 'operations' }" @click="open('operations')"><span>◎</span>Операционный центр</button>
          <button v-if="canAccess('emergency')" :class="{ active: page === 'emergency' }" @click="open('emergency')"><span>!</span>Экстренные алерты</button>
          <button v-if="canAccess('calendar')" :class="{ active: page === 'calendar' }" @click="open('calendar')"><span>◷</span>Календарь</button>
          <button v-if="canAccess('clinicStatus')" :class="{ active: page === 'clinicStatus' }" @click="open('clinicStatus')"><span>●</span>Статус клиники</button>
        </div>

        <div class="staffNavGroup">
          <small>МЕДИЦИНА</small>
          <button v-if="canAccess('patients')" :class="{ active: page === 'patients' }" @click="open('patients')"><span>♧</span>Пациенты</button>
          <button v-if="canAccess('research')" :class="{ active: page === 'research' }" @click="open('research')"><span>↗</span>Исследования</button>
          <button v-if="canAccess('epicrisis')" :class="{ active: page === 'epicrisis' }" @click="open('epicrisis')"><span>▰</span>Эпикризы</button>
          <button v-if="canAccess('prescriptions')" :class="{ active: page === 'prescriptions' }" :disabled="!canAccess('prescriptions')" @click="open('prescriptions')"><span>◉</span>Рецепты</button>
          <button v-if="canAccess('prescriptionRequests')" :class="{ active: page === 'prescriptionRequests' }" :disabled="!canAccess('prescriptionRequests')" @click="open('prescriptionRequests')"><span>Rx</span>Заявки на рецепты</button>
          <button v-if="canAccess('staffServices')" :class="{ active: page === 'staffServices' }" @click="open('staffServices')"><span>➤</span>Услуги и прайс</button>
          <button v-if="canAccess('infectionControl')" :class="{ active: page === 'infectionControl' }" @click="open('infectionControl')"><span>✚</span>Инфекционный контроль</button>
        </div>

        <div class="staffNavGroup">
          <small>КОММУНИКАЦИИ</small>
          <button v-if="canAccess('news')" :class="{ active: page === 'news' }" @click="open('news')"><span>N</span>Новости</button>
          <button v-if="canAccess('gallery')" :class="{ active: page === 'gallery' }" @click="open('gallery')"><span>▣</span>Галерея</button>
          <button v-if="canAccess('reviews')" :class="{ active: page === 'reviews' }" @click="open('reviews')"><span>★</span>Отзывы</button>
          <button v-if="canAccess('promotions')" :class="{ active: page === 'promotions' }" @click="open('promotions')"><span>%</span>Акции</button>
          <button v-if="canAccess('promoCodes')" :class="{ active: page === 'promoCodes' }" @click="open('promoCodes')"><span>⌗</span>Промокоды</button>
          <button v-if="canAccess('media')" :class="{ active: page === 'media' }" @click="open('media')"><span>◫</span>Медиацентр</button>
          <button v-if="canAccess('support')" :class="{ active: page === 'support' }" @click="open('support')"><span>☏</span>Чат поддержки</button>
        </div>

        <div class="staffNavGroup">
          <small>АДМИНИСТРАЦИЯ</small>
          <button v-if="canAccess('receipts')" :class="{ active: page === 'receipts' }" @click="open('receipts')"><span>▤</span>Чеки</button>
          <button v-if="canAccess('pharmacyOrders')" :class="{ active: page === 'pharmacyOrders' }" @click="open('pharmacyOrders')"><span>▣</span>Заявки аптеки <b v-if="metrics.pendingPharmacyOrders" class="navCount">{{ metrics.pendingPharmacyOrders }}</b></button>
          <button v-if="canAccess('patientAccounts')" :class="{ active: page === 'patientAccounts' }" @click="open('patientAccounts')"><span>$</span>Кабинеты и баланс <b v-if="metrics.pendingBalanceRequests" class="navCount">{{ metrics.pendingBalanceRequests }}</b></button>
          <button v-if="canAccess('applications')" :class="{ active: page === 'applications' }" @click="open('applications')"><span>▧</span>Трудоустройство</button>
          <button v-if="canAccess('personnel')" :class="{ active: page === 'personnel' }" :disabled="!canAccess('personnel')" @click="open('personnel')"><span>♙</span>Персонал</button>
          <button v-if="isAdmin" :class="{ active: page === 'admin' }" @click="open('admin')"><span>⚙</span>Администрирование</button>
          <button v-if="canAccess('myProfile')" :class="{ active: page === 'myProfile' }" @click="open('myProfile')"><span>◎</span>Мой профиль</button>
          <button v-if="canAccess('logistics')" :class="{ active: page === 'logistics' }" @click="open('logistics')"><span>▦</span>Снабжение и склад</button>
          <button v-if="canAccess('payments')" :class="{ active: page === 'payments' }" @click="open('payments')"><span>$</span>Выплаты</button>
          <button v-if="canAccess('directory')" :class="{ active: page === 'directory' }" @click="open('directory')"><span>▣</span>Справочник</button>
          <button v-if="canAccess('logs')" :class="{ active: page === 'logs' }" @click="open('logs')"><span>◷</span>Лог изменений</button>
        </div>

        <div class="staffNavGroup">
          <small>СОЦИАЛЬНЫЕ СЛУЖБЫ</small>
          <button v-if="canAccess('shelter')" class="shelterRoot" :class="{ active: ['shelter','shelterChildren','shelterGuardians'].includes(page) }" @click="toggleShelter"><span>⌂</span>Приют <b class="navChevron">{{ shelterOpen ? '⌃' : '⌄' }}</b></button>
          <div v-if="shelterOpen" class="staffSubnav">
            <button v-if="canAccess('shelterChildren')" :class="{ active: page === 'shelterChildren' }" @click="open('shelterChildren')"><span>•</span>База детей</button>
            <button v-if="canAccess('shelterGuardians')" :class="{ active: page === 'shelterGuardians' }" @click="open('shelterGuardians')"><span>•</span>База опекунов</button>
          </div>
        </div>
      </nav>

      <StaffCodeBlueButton v-if="canAccess('emergency')"
        @toast="$emit('toast', $event)"
        @triggered="$emit('toast', `CODE BLUE: ${$event.location}`)"
      />

      <StaffAmberAlertButton v-if="canAccess('emergency')"
        @toast="$emit('toast', $event)"
        @triggered="$emit('toast', `AMBER ALERT: ${$event.child?.name}`)"
      />

      <button class="backBtn" type="button" @click="$emit('back')">← На сайт клиники</button>
    </aside>

    <main class="staffMain">
      <header class="staffTop staffTopModern">
        <div class="staffTitleBlock">
          <small>MOUNT ZONAH • CLINICAL OPERATIONS</small>
          <h1>{{ titles[page] }}</h1>
          <span>{{ staffDate() }} • {{ staffTime() }}</span>
        </div>

        <div class="staffTopTools">
          <button class="staffReturnPublicButton" type="button" @click="$emit('back')">← Сайт клиники</button>
          <button class="commandButton" type="button" @click="openCommand">
            <span>⌕</span> Быстрый переход <kbd>Ctrl K</kbd>
          </button>

          <div class="notificationWrap">
            <button class="staffIconButton" type="button" aria-label="Уведомления" @click="notificationOpen = !notificationOpen">
              ♢
              <b>{{ staffNotifications.length }}</b>
            </button>

            <Transition name="drop-fade">
              <div v-if="notificationOpen" class="notificationPanel">
                <div class="notificationHead">
                  <div><small>СИСТЕМА</small><h3>Уведомления</h3></div>
                  <button type="button" @click="notificationOpen = false">×</button>
                </div>
                <button
                  v-for="notice in staffNotifications"
                  :key="notice.title"
                  type="button"
                  class="notificationItem"
                  @click="open(notice.target)"
                >
                  <span>{{ notice.icon }}</span>
                  <div><b>{{ notice.title }}</b><small>{{ notice.text }}</small></div>
                  <strong>→</strong>
                </button>
              </div>
            </Transition>
          </div>

          <button class="user userModern staffCurrentUser" type="button" @click="open('myProfile')">
            <i></i>
            <img v-if="staff.avatar" :src="staff.avatar" :alt="staff.name" />
            <strong v-else>{{ (staff.name || 'M').slice(0, 1).toUpperCase() }}</strong>
            <span><b>{{ staff.name || 'Сотрудник' }}</b><small>{{ staff.role || staff.qualification || 'Смена активна' }}</small></span>
          </button>
        </div>
      </header>

      <section v-if="page === 'guest'" class="staffPage active">
        <div class="staffHeroModern">
          <img src="/promos/equipment.png" alt="" />
          <div class="staffHeroShade"></div>
          <div class="staffHeroContent">
            <span class="staffHeroKicker">ВНУТРЕННИЙ ПОРТАЛ • СМЕНА АКТИВНА</span>
            <h2>Добро пожаловать в Mount Zonah Medical Center</h2>
            <p>Единое рабочее пространство госпиталя: пациенты, записи, медицинская документация, экстренные службы и внутренние подразделения.</p>

            <div class="staffHeroActions">
              <button class="staffPrimary large" type="button" @click="open('patients')">+ Новая карта пациента</button>
              <button class="staffGlassButton" type="button" @click="open('receipts')">Создать чек</button>
              <button class="staffGlassButton" type="button" @click="open('calendar')">Открыть календарь</button>
            </div>
          </div>

          <div class="staffShiftCard">
            <span>ТЕКУЩАЯ СМЕНА</span>
            <b>{{ staffTime() }}</b>
            <small>{{ staffDate() }}</small>
            <div><i></i> Система работает штатно</div>
          </div>
        </div>

        <div class="staffQuickGrid">
          <button type="button" @click="open('patients')"><span>♧</span><div><b>Пациенты</b><small>{{ metrics.patients }} карт</small></div><strong>→</strong></button>
          <button type="button" @click="open('calendar')"><span>◷</span><div><b>Записи сегодня</b><small>{{ todayAppointments.length }} заявок</small></div><strong>→</strong></button>
          <button type="button" @click="open('receipts')"><span>▤</span><div><b>Чеки</b><small>{{ metrics.receipts }} документов</small></div><strong>→</strong></button>
          <button type="button" @click="open('shelter')"><span>⌂</span><div><b>Приют</b><small>{{ metrics.children }} детей • {{ metrics.guardians }} опекунов</small></div><strong>→</strong></button>
        </div>

        <div class="staffHomeGrid">
          <section class="staffPanel">
            <div class="staffPanelHead">
              <div><small>ПОСЛЕДНИЕ ПАЦИЕНТЫ</small><h3>Недавно добавленные карты</h3></div>
              <button class="staffSecondary" type="button" @click="open('patients')">Все пациенты</button>
            </div>

            <div v-if="recentPatients.length" class="recentPatientList">
              <button v-for="patient in recentPatients" :key="patient.id" type="button" @click="open('patients')">
                <span class="patientInitial">{{ patient.name?.charAt(0)?.toUpperCase() || 'P' }}</span>
                <div><b>{{ patient.name }}</b><small>{{ patient.phone || patient.discord || patient.id }}</small></div>
                <strong>{{ receiptsForPatient(patient.id).length }} чек.</strong>
              </button>
            </div>
            <div v-else class="empty modernEmpty">Пациентов пока нет. Создайте первую карту.</div>
          </section>

          <section class="staffPromoPanel">
            <img src="/promos/helicopter.png" alt="" />
            <div class="staffPromoShade"></div>
            <div>
              <small>MOUNT ZONAH EMS</small>
              <h3>Медицинская авиация</h3>
              <p>Эвакуация пациентов и транспортировка между медицинскими учреждениями.</p>
              <button type="button" @click="open('staffServices')">Посмотреть услуги →</button>
            </div>
          </section>
        </div>
      </section>

      <section v-else-if="page === 'dashboard'" class="staffPage active">
        <div class="dashboardIntro">
          <div>
            <span class="staffHeroKicker dark">ОПЕРАЦИОННАЯ СВОДКА</span>
            <h2>Состояние клиники</h2>
            <p>Ключевые показатели локальной системы за текущую сессию.</p>
          </div>
          <div class="dashboardDateCard"><small>СЕЙЧАС</small><b>{{ staffTime() }}</b><span>{{ staffDate() }}</span></div>
        </div>

        <div class="metrics metricsModern">
          <article><span class="metricIcon">♧</span><small>ПАЦИЕНТЫ</small><b>{{ metrics.patients }}</b><span>в локальной базе</span></article>
          <article><span class="metricIcon">◷</span><small>СЕГОДНЯ</small><b>{{ todayAppointments.length }}</b><span>записей на сегодня</span></article>
          <article><span class="metricIcon">▤</span><small>ЧЕКИ</small><b>{{ metrics.receipts }}</b><span>сохранённых чеков</span></article>
          <article><span class="metricIcon">$</span><small>ОБОРОТ</small><b>{{ money(totalRevenue) }}</b><span>по сохранённым чекам</span></article>
          <article><span class="metricIcon">↗</span><small>ИССЛЕДОВАНИЯ</small><b>{{ metrics.research }}</b><span>документов</span></article>
          <article><span class="metricIcon">⌂</span><small>ПРИЮТ</small><b>{{ metrics.children }}</b><span>детских личных дел</span></article>
        </div>

        <div class="dashboardColumns">
          <div class="staffPanel">
            <div class="staffPanelHead"><div><small>ПОСЛЕДНИЕ ДЕЙСТВИЯ</small><h3>Локальный журнал</h3></div><button class="staffSecondary" @click="open('logs')">Открыть лог</button></div>
            <div v-if="state.logs.length">
              <div v-for="log in state.logs.slice(0, 8)" :key="log.id" class="activity activityModern">
                <i></i><p>{{ log.message }}</p><small>{{ formatDateTime(log.at) }}</small>
              </div>
            </div>
            <div v-else class="empty modernEmpty">Лог пока пуст.</div>
          </div>

          <div class="staffPanel">
            <div class="staffPanelHead"><div><small>БЫСТРЫЕ ДЕЙСТВИЯ</small><h3>Рабочие инструменты</h3></div></div>
            <div class="dashboardActions">
              <button type="button" @click="open('patients')"><span>＋</span><div><b>Новый пациент</b><small>Создать медицинскую карту</small></div></button>
              <button type="button" @click="open('receipts')"><span>▤</span><div><b>Новый чек</b><small>Добавить услуги и оплату</small></div></button>
              <button type="button" @click="open('research')"><span>↗</span><div><b>Исследование</b><small>Добавить результат</small></div></button>
              <button type="button" @click="open('shelter')"><span>⌂</span><div><b>Приют</b><small>Дети и опекуны</small></div></button>
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="page === 'directory'" class="staffPage active">
        <div class="staffPanel placeholder"><span>▣</span><h2>Справочник</h2><p>Заготовка под диагнозы, шаблоны, классификаторы и внутренние контакты.</p></div>
      </section>

      <StaffCalendar v-else-if="page === 'calendar'" @toast="$emit('toast', $event)" />

      <StaffPatients v-else-if="page === 'patients'" @toast="$emit('toast', $event)" />

      <section v-else-if="page === 'shelter'" class="staffPage active">
        <div class="shelterHero">
          <div>
            <small>ВНУТРЕННИЙ РАЗДЕЛ</small>
            <h2>Приют</h2>
            <p>Личные дела детей и опекунов хранятся в отдельных локальных базах и могут быть связаны между собой.</p>
          </div>
          <div class="shelterHeroStats">
            <article><small>ДЕТИ</small><b>{{ metrics.children }}</b><span>личных дел</span></article>
            <article><small>ОПЕКУНЫ</small><b>{{ metrics.guardians }}</b><span>личных дел</span></article>
          </div>
        </div>

        <div class="shelterCards">
          <button type="button" @click="open('shelterChildren')">
            <span class="shelterCardIcon">♧</span>
            <div><small>ПРИЮТ</small><h3>База данных детей</h3><p>Создание и ведение личных дел детей.</p></div>
            <b>→</b>
          </button>
          <button type="button" @click="open('shelterGuardians')">
            <span class="shelterCardIcon">♙</span>
            <div><small>ПРИЮТ</small><h3>База данных опекунов</h3><p>Карточки опекунов и связь с личными делами детей.</p></div>
            <b>→</b>
          </button>
        </div>
      </section>

      <section v-else-if="page === 'shelterChildren'" class="staffPage active">
        <div class="patientLayout shelterLayout">
          <form class="staffPanel staffForm" @submit.prevent="submitChild">
            <div class="staffPanelHead">
              <div><small>ЛИЧНОЕ ДЕЛО РЕБЁНКА</small><h3>{{ childForm.id ? 'Редактирование' : 'Новое личное дело' }}</h3></div>
            </div>

            <label>ФИО ребёнка<input v-model="childForm.name" required placeholder="Имя Фамилия" /></label>

            <div class="two">
              <label>Дата рождения<input v-model="childForm.dob" type="date" /></label>
              <label>
                Пол
                <select v-model="childForm.sex">
                  <option value="">—</option><option>М</option><option>Ж</option><option>Другое</option>
                </select>
              </label>
            </div>

            <div class="two">
              <label>Дата поступления<input v-model="childForm.arrivalDate" type="date" /></label>
              <label>
                Статус
                <select v-model="childForm.status">
                  <option>В приюте</option>
                  <option>Временно выбыл</option>
                  <option>Передан опекуну</option>
                  <option>Выпущен</option>
                  <option>Архив</option>
                </select>
              </label>
            </div>

            <div class="two">
              <label>Комната / место<input v-model="childForm.room" placeholder="Например, A-12" /></label>
              <label>Школа / учреждение<input v-model="childForm.school" /></label>
            </div>


            <div class="shelterAppearanceGrid">
              <label>Рост<input v-model="childForm.height" placeholder="Например: 145 см" /></label>
              <label>Цвет волос<input v-model="childForm.hair" /></label>
              <label>Цвет глаз<input v-model="childForm.eyes" /></label>
            </div>

            <label>Особые приметы<textarea v-model="childForm.identifyingMarks" rows="2" placeholder="Шрамы, родинки, заметные особенности"></textarea></label>
            <label>Обычная одежда / описание одежды<textarea v-model="childForm.typicalClothing" rows="2"></textarea></label>

            <label>
              Привязанный опекун
              <select v-model="childForm.guardianId">
                <option value="">Без привязки</option>
                <option v-for="guardian in state.shelter.guardians" :key="guardian.id" :value="guardian.id">
                  {{ guardian.name }} — {{ guardian.id }}
                </option>
              </select>
            </label>

            <label>Медицинские отметки<textarea v-model="childForm.medicalNotes" rows="3"></textarea></label>
            <label>Социальные заметки<textarea v-model="childForm.socialNotes" rows="4"></textarea></label>
            <label>Документы / номера дел<textarea v-model="childForm.documents" rows="3" placeholder="Свидетельство, номер дела, внутренние документы"></textarea></label>

            <div class="formActions">
              <button class="staffPrimary" type="submit">Сохранить дело</button>
              <button class="staffSecondary" type="button" @click="resetChildForm">Очистить</button>
            </div>
          </form>

          <div class="staffPanel">
            <div class="staffPanelHead patientHead">
              <div><small>ПРИЮТ / БАЗА ДАННЫХ</small><h3>Дети</h3></div>
              <label class="staffSearch"><span>⌕</span><input v-model="childSearch" placeholder="Поиск" /></label>
            </div>

            <table v-if="filteredChildren.length" class="dataTable">
              <thead><tr><th>РЕБЁНОК</th><th>РОЖДЕНИЕ</th><th>СТАТУС</th><th>КОМНАТА</th><th>ОПЕКУН</th><th></th></tr></thead>
              <tbody>
                <tr v-for="child in filteredChildren" :key="child.id">
                  <td><b>{{ child.name }}</b><br /><small>{{ child.id }}</small></td>
                  <td>{{ formatDate(child.dob) }}</td>
                  <td><span class="recordStatus">{{ child.status || '—' }}</span></td>
                  <td>{{ child.room || '—' }}</td>
                  <td>{{ guardianById(child.guardianId)?.name || '—' }}</td>
                  <td>
                    <div class="rowActions">
                      <button type="button" @click="viewChild(child)">Открыть</button>
                      <button type="button" @click="editChild(child)">Изменить</button>
                      <button class="danger" type="button" @click="removeChild(child)">Удалить</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <div v-else class="empty" style="border:0">
              {{ state.shelter.children.length ? 'Ничего не найдено' : 'Личных дел детей пока нет.' }}
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="page === 'shelterGuardians'" class="staffPage active">
        <div class="patientLayout shelterLayout">
          <form class="staffPanel staffForm" @submit.prevent="submitGuardian">
            <div class="staffPanelHead">
              <div><small>ЛИЧНОЕ ДЕЛО ОПЕКУНА</small><h3>{{ guardianForm.id ? 'Редактирование' : 'Новое личное дело' }}</h3></div>
            </div>

            <label>ФИО опекуна<input v-model="guardianForm.name" required placeholder="Имя Фамилия" /></label>

            <div class="two">
              <label>Дата рождения<input v-model="guardianForm.dob" type="date" /></label>
              <label>
                Статус
                <select v-model="guardianForm.status">
                  <option>Активный</option>
                  <option>На проверке</option>
                  <option>Приостановлен</option>
                  <option>Архив</option>
                </select>
              </label>
            </div>

            <div class="two">
              <label>Телефон<input v-model="guardianForm.phone" /></label>
              <label>Discord<input v-model="guardianForm.discord" type="text" /></label>
            </div>

            <div class="two">
              <label>Степень родства / тип связи<input v-model="guardianForm.relation" placeholder="Родитель, родственник..." /></label>
              <label>Документ / ID<input v-model="guardianForm.documentNo" /></label>
            </div>

            <label>Адрес<textarea v-model="guardianForm.address" rows="2"></textarea></label>
            <label>Работа / занятость<input v-model="guardianForm.work" /></label>
            <label>Заметки<textarea v-model="guardianForm.notes" rows="4"></textarea></label>

            <div class="formActions">
              <button class="staffPrimary" type="submit">Сохранить дело</button>
              <button class="staffSecondary" type="button" @click="resetGuardianForm">Очистить</button>
            </div>
          </form>

          <div class="staffPanel">
            <div class="staffPanelHead patientHead">
              <div><small>ПРИЮТ / БАЗА ДАННЫХ</small><h3>Опекуны</h3></div>
              <label class="staffSearch"><span>⌕</span><input v-model="guardianSearch" placeholder="Поиск" /></label>
            </div>

            <table v-if="filteredGuardians.length" class="dataTable">
              <thead><tr><th>ОПЕКУН</th><th>ТЕЛЕФОН</th><th>СТАТУС</th><th>ДОКУМЕНТ</th><th>ДЕТЕЙ</th><th></th></tr></thead>
              <tbody>
                <tr v-for="guardian in filteredGuardians" :key="guardian.id">
                  <td><b>{{ guardian.name }}</b><br /><small>{{ guardian.id }}</small></td>
                  <td>{{ guardian.phone || '—' }}</td>
                  <td><span class="recordStatus">{{ guardian.status || '—' }}</span></td>
                  <td>{{ guardian.documentNo || '—' }}</td>
                  <td>{{ state.shelter.children.filter((child) => child.guardianId === guardian.id).length }}</td>
                  <td>
                    <div class="rowActions">
                      <button type="button" @click="viewGuardian(guardian)">Открыть</button>
                      <button type="button" @click="editGuardian(guardian)">Изменить</button>
                      <button class="danger" type="button" @click="removeGuardian(guardian)">Удалить</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <div v-else class="empty" style="border:0">
              {{ state.shelter.guardians.length ? 'Ничего не найдено' : 'Личных дел опекунов пока нет.' }}
            </div>
          </div>
        </div>
      </section>

      <StaffReceipts v-else-if="page === 'receipts'" @toast="$emit('toast', $event)" />
      <StaffPharmacyOrders v-else-if="page === 'pharmacyOrders'" @toast="$emit('toast', $event)" />
      <StaffPrescriptionRequests v-else-if="page === 'prescriptionRequests'" @toast="$emit('toast', $event)" />
      <StaffAdmin v-else-if="page === 'admin' && isAdmin" :staff="staff" @toast="$emit('toast', $event)" />
      <StaffPatientAccounts v-else-if="page === 'patientAccounts'" @toast="$emit('toast', $event)" />

      <section v-else-if="page === 'staffServices'" class="staffPage active">
        <div class="staffPanel">
          <div class="staffPanelHead"><div><small>КАТАЛОГ</small><h3>Услуги и цены</h3></div></div>

          <div class="staffServiceGroups">
            <section v-for="group in serviceGroups" :key="group.id" class="staffServiceGroup">
              <h4>{{ group.name }}</h4>
              <div v-for="row in group.rows" :key="row.code" class="staffServiceRowDetailed">
                <b>{{ row.code }}</b>
                <span>{{ row.name }}</span>
                <strong>{{ row.priceLabel }}</strong>
              </div>
            </section>
          </div>
        </div>
      </section>

      <template v-else-if="['research', 'epicrisis', 'prescriptions'].includes(page)">
        <section class="staffPage active">
          <div class="docLayout">
            <form class="staffPanel staffForm docForm" @submit.prevent="submitDocument(page)">
              <div class="staffPanelHead">
                <div>
                  <small>{{ page === 'research' ? 'ИССЛЕДОВАНИЕ' : page === 'epicrisis' ? 'ЭПИКРИЗ' : 'РЕЦЕПТ' }}</small>
                  <h3>Новый документ</h3>
                </div>
              </div>

              <label>
                Пациент
                <select v-model="docDrafts[page].patientId" required>
                  <option value="">{{ state.patients.length ? 'Выберите пациента' : 'Сначала создайте пациента' }}</option>
                  <option v-for="patient in state.patients" :key="patient.id" :value="patient.id">
                    {{ patient.name }} — {{ patient.id }}
                  </option>
                </select>
              </label>

              <template v-if="page === 'prescriptions'">
                <label>
                  Название / назначение
                  <input v-model="docDrafts.prescriptions.title" required placeholder="Название препарата или назначения" />
                </label>

                <div class="two prescriptionFormTwo">
                  <label>
                    Врач / специалист
                    <input v-model="docDrafts.prescriptions.prescriber" required placeholder="ФИО специалиста" />
                  </label>
                  <label>
                    Дата документа
                    <input v-model="docDrafts.prescriptions.date" type="date" required />
                  </label>
                </div>

                <div class="two prescriptionFormTwo">
                  <label>
                    Начало действия
                    <input v-model="docDrafts.prescriptions.startAt" type="datetime-local" required />
                  </label>
                  <label>
                    Срок действия
                    <div class="prescriptionDurationInput">
                      <input v-model.number="docDrafts.prescriptions.durationValue" type="number" min="1" max="365" required />
                      <select v-model="docDrafts.prescriptions.durationUnit">
                        <option value="hours">часов</option>
                        <option value="days">дней</option>
                        <option value="weeks">недель</option>
                        <option value="months">месяцев</option>
                      </select>
                    </div>
                  </label>
                </div>

                <label>
                  Дозировка / форма
                  <input v-model="docDrafts.prescriptions.dosage" placeholder="Например: дозировка, форма, частота" />
                </label>

                <label>
                  Инструкция
                  <textarea v-model="docDrafts.prescriptions.instructions" rows="4" placeholder="Порядок применения / внутриигровое назначение"></textarea>
                </label>

                <label>
                  Дополнительный текст
                  <textarea v-model="docDrafts.prescriptions.text" rows="5" required></textarea>
                </label>

                <div class="prescriptionAutoStatusHint">
                  <span>◷</span>
                  <div>
                    <b>Статус рассчитывается автоматически</b>
                    <small>После окончания указанного срока рецепт перейдёт из «Активен» в «Неактивен».</small>
                  </div>
                </div>
              </template>

              <template v-else-if="page === 'epicrisis'">
                <div class="medicalTemplateIntro"><span>DISCHARGE SUMMARY</span><b>Структурированный выписной эпикриз</b><small>Заполняется по разделам; обязательны лечащий врач, заключительный диагноз и состояние при выписке.</small></div>
                <label>Название документа<input v-model="docDrafts.epicrisis.title" placeholder="Выписной эпикриз — ФИО пациента" /></label>
                <div class="two"><label>Дата составления<input v-model="docDrafts.epicrisis.date" type="date" required /></label><label>Отделение<input v-model="docDrafts.epicrisis.department" /></label></div>
                <div class="two"><label>Дата поступления<input v-model="docDrafts.epicrisis.admissionDate" type="date" /></label><label>Дата выписки<input v-model="docDrafts.epicrisis.dischargeDate" type="date" /></label></div>
                <div class="two"><label>Лечащий врач<input v-model="docDrafts.epicrisis.physician" required /></label><label>Исход<select v-model="docDrafts.epicrisis.outcome"><option>Выписан</option><option>Переведён</option><option>Направлен на амбулаторное наблюдение</option><option>Иное</option></select></label></div>
                <div class="medicalTemplateSection"><h4>Диагностическая часть</h4>
                  <label>Диагноз при поступлении<textarea v-model="docDrafts.epicrisis.admissionDiagnosis" rows="2"></textarea></label>
                  <label>Заключительный диагноз<textarea v-model="docDrafts.epicrisis.finalDiagnosis" rows="3" required></textarea></label>
                  <label>Жалобы при поступлении<textarea v-model="docDrafts.epicrisis.complaints" rows="2"></textarea></label>
                  <label>Анамнез заболевания<textarea v-model="docDrafts.epicrisis.historyOfPresentIllness" rows="3"></textarea></label>
                  <label>Анамнез жизни и сопутствующие состояния<textarea v-model="docDrafts.epicrisis.medicalHistory" rows="3"></textarea></label>
                </div>
                <div class="medicalTemplateSection"><h4>Обследование и лечение</h4>
                  <label>Объективный статус<textarea v-model="docDrafts.epicrisis.objectiveStatus" rows="3"></textarea></label>
                  <label>Показатели состояния<textarea v-model="docDrafts.epicrisis.vitalSigns" rows="2" placeholder="АД, пульс, температура, SpO₂"></textarea></label>
                  <label>Лабораторные и инструментальные исследования<textarea v-model="docDrafts.epicrisis.examinations" rows="3"></textarea></label>
                  <label>Проведённое лечение и динамика<textarea v-model="docDrafts.epicrisis.treatmentCourse" rows="4"></textarea></label>
                </div>
                <div class="medicalTemplateSection"><h4>Выписка и рекомендации</h4>
                  <label>Состояние пациента при выписке<textarea v-model="docDrafts.epicrisis.conditionAtDischarge" rows="3" required></textarea></label>
                  <label>Рекомендации и дальнейшее наблюдение<textarea v-model="docDrafts.epicrisis.recommendations" rows="3"></textarea></label>
                  <label>Дополнительные сведения<textarea v-model="docDrafts.epicrisis.notes" rows="2"></textarea></label>
                </div>
              </template>

              <template v-else>
                <label>Название<input v-model="docDrafts.research.title" required /></label>
                <label>Дата<input v-model="docDrafts.research.date" type="date" required /></label>
                <label>Результат<textarea v-model="docDrafts.research.text" rows="7" required></textarea></label>
              </template>

              <button class="staffPrimary" type="submit">Сохранить</button>
            </form>

            <div class="staffPanel">
              <div class="staffPanelHead">
                <div>
                  <small>АРХИВ</small>
                  <h3>{{ page === 'research' ? 'Исследования' : page === 'epicrisis' ? 'Эпикризы' : 'Рецепты' }}</h3>
                </div>
              </div>

              <div class="docList">
                <article v-for="doc in state.docs[page]" :key="doc.id" class="docCard" :class="{prescriptionArchiveCard:page==='prescriptions'}">
                  <div v-if="page === 'prescriptions'" class="prescriptionCardTop">
                    <span class="prescriptionStatus" :data-status="prescriptionStatus(doc)">{{ prescriptionStatus(doc) }}</span>
                    <small>{{ doc.id }}</small>
                  </div>

                  <h4>{{ doc.title }}</h4>
                  <small>{{ formatDate(doc.date) }}</small>

                  <template v-if="page === 'prescriptions'">
                    <div class="prescriptionArchiveMeta">
                      <div><span>Врач</span><b>{{ doc.prescriber || '—' }}</b></div>
                      <div><span>Дозировка</span><b>{{ doc.dosage || '—' }}</b></div>
                      <div><span>Активен</span><b>{{ prescriptionDurationLabel(doc) }}</b></div>
                      <div><span>До</span><b>{{ formatPrescriptionDateTime(doc.expiresAt) }}</b></div>
                    </div>
                    <p v-if="doc.instructions"><b>Инструкция:</b> {{ doc.instructions }}</p>
                    <p>{{ doc.text }}</p>
                  </template>
                  <template v-else-if="page === 'epicrisis'">
                    <div class="medicalDocumentMeta"><span>Поступление: {{ formatDate(doc.admissionDate) }}</span><span>Выписка: {{ formatDate(doc.dischargeDate) }}</span><span>{{ doc.department || 'Отделение не указано' }}</span><span>Врач: {{ doc.physician || '—' }}</span></div>
                    <div v-if="doc.finalDiagnosis" class="medicalDocumentDiagnosis"><b>Заключительный диагноз</b><p>{{ doc.finalDiagnosis }}</p></div>
                    <details v-if="doc.text" class="medicalDocumentText"><summary>Открыть полный эпикриз</summary><p>{{ doc.text }}</p></details>
                  </template>
                  <p v-else>{{ doc.text }}</p>

                  <div class="docFoot">
                    <span>{{ patientById(doc.patientId)?.name || 'Пациент удалён' }}</span>
                    <button type="button" @click="removeDocument(page, doc.id)">Удалить</button>
                  </div>
                </article>
                <div v-if="!state.docs[page].length" class="empty" style="border:0">Документов пока нет.</div>
              </div>
            </div>
          </div>
        </section>
      </template>

      <StaffApplications v-else-if="page === 'applications'" @toast="$emit('toast', $event)" />
      <StaffReviews v-else-if="page === 'reviews'" />
      <StaffPromotions v-else-if="page === 'promotions'" @toast="$emit('toast', $event)" />
      <StaffMedia v-else-if="page === 'media'" />
      <StaffNews v-else-if="page === 'news'" @toast="$emit('toast', $event)" />
      <StaffGallery v-else-if="page === 'gallery'" @toast="$emit('toast', $event)" />
      <StaffOperations v-else-if="page === 'operations'" @toast="$emit('toast', $event)" />
      <StaffEmergencyCenter v-else-if="page === 'emergency'" @toast="$emit('toast', $event)" />
      <StaffPromoCodes v-else-if="page === 'promoCodes'" @toast="$emit('toast', $event)" />

      <StaffPersonnel v-else-if="page === 'personnel'" @toast="$emit('toast', $event)" />
      <StaffMyProfile v-else-if="page === 'myProfile'" :staff="staff" @profile-update="$emit('profile-update', $event)" @logout="$emit('logout')" @toast="$emit('toast', $event)" />
      <StaffClinicStatus v-else-if="page === 'clinicStatus'" @toast="$emit('toast', $event)" />
      <StaffLogistics v-else-if="page === 'logistics'" @toast="$emit('toast', $event)" />
      <StaffInfectionControl v-else-if="page === 'infectionControl'" @toast="$emit('toast', $event)" />
      <StaffSupportChat v-else-if="page === 'support'" @toast="$emit('toast', $event)" />

      <section v-else-if="page === 'payments'" class="staffPage active">
        <div class="staffPanel placeholder"><span>•••</span><h2>Выплаты</h2><p>Заготовка под внутренние начисления.</p></div>
      </section>

      <section v-else-if="page === 'logs'" class="staffPage active">
        <div class="staffPanel">
          <div class="staffPanelHead">
            <div><small>АУДИТ</small><h3>Лог изменений</h3></div>
            <button class="staffSecondary" type="button" @click="clearLogs">Очистить</button>
          </div>

          <div v-if="state.logs.length">
            <div v-for="log in state.logs" :key="log.id" class="activity">
              <i></i><p>{{ log.message }}</p><small>{{ formatDateTime(log.at) }}</small>
            </div>
          </div>
          <div v-else class="empty" style="border:0">Лог пока пуст.</div>
        </div>
      </section>
    </main>


    <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="commandOpen" class="staffOverlay" @click.self="commandOpen = false">
        <section class="commandPalette">
          <div class="commandSearch">
            <span>⌕</span>
            <input v-model="commandQuery" placeholder="Быстрый переход по системе…" />
            <kbd>ESC</kbd>
          </div>
          <div class="commandList">
            <button v-for="item in filteredCommandItems" :key="item.target" type="button" @click="open(item.target)">
              <span>{{ item.icon }}</span>
              <div><b>{{ item.title }}</b><small>{{ item.subtitle }}</small></div>
              <kbd>{{ item.key }}</kbd>
            </button>
            <div v-if="!filteredCommandItems.length" class="commandNoResults">Ничего не найдено</div>
          </div>
          <div class="commandFooter">Подсказка: нажмите <b>Ctrl + K</b> в любой момент.</div>
        </section>
      </div>
    </Transition>
    </Teleport>

    <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="staffTourOpen" class="staffOverlay staffTourOverlay">
        <section class="staffTourModal">
          <div class="staffTourVisual">
            <img src="/promos/hospital-sign.png" alt="" />
            <div></div>
            <span>MOUNT ZONAH • STAFF SYSTEM</span>
          </div>
          <div class="staffTourContent">
            <span class="staffHeroKicker dark">ПЕРВЫЙ ВХОД</span>
            <h2>Рабочий портал стал больше и удобнее</h2>
            <p>Основные разделы всегда слева. Вверху доступны уведомления и быстрый переход по <b>Ctrl + K</b>.</p>
            <div class="staffTourSteps">
              <div><b>01</b><span><strong>Пациенты</strong><small>Карты, документы и история чеков.</small></span></div>
              <div><b>02</b><span><strong>Чеки</strong><small>Неограниченное число услуг из прайс-листа.</small></span></div>
              <div><b>03</b><span><strong>Приют</strong><small>Личные дела детей и опекунов.</small></span></div>
            </div>
            <button class="staffPrimary large" type="button" @click="finishStaffTour">Начать работу</button>
          </div>
        </section>
      </div>
    </Transition>
    </Teleport>

    <dialog ref="childDialog" class="recordDialog">
      <button class="dialogClose" type="button" @click="childDialog?.close()">×</button>
      <div v-if="selectedChild" class="dialogBody">
        <small>{{ selectedChild.id }}</small>
        <h2>{{ selectedChild.name }}</h2>

        <div class="dialogMeta">
          <div><span>ДАТА РОЖДЕНИЯ</span><b>{{ formatDate(selectedChild.dob) }}</b></div>
          <div><span>ПОСТУПЛЕНИЕ</span><b>{{ formatDate(selectedChild.arrivalDate) }}</b></div>
          <div><span>СТАТУС</span><b>{{ selectedChild.status || '—' }}</b></div>
        </div>

        <div class="dialogSection"><span>КОМНАТА / МЕСТО</span><p>{{ selectedChild.room || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>ШКОЛА / УЧРЕЖДЕНИЕ</span><p>{{ selectedChild.school || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>ОПЕКУН</span><p>{{ guardianById(selectedChild.guardianId)?.name || 'Не привязан' }}</p></div>
        <div class="dialogMeta shelterDialogAppearance">
          <div><span>РОСТ</span><b>{{ selectedChild.height || '—' }}</b></div>
          <div><span>ВОЛОСЫ</span><b>{{ selectedChild.hair || '—' }}</b></div>
          <div><span>ГЛАЗА</span><b>{{ selectedChild.eyes || '—' }}</b></div>
        </div>
        <div class="dialogSection"><span>ОСОБЫЕ ПРИМЕТЫ</span><p>{{ selectedChild.identifyingMarks || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>ОПИСАНИЕ ОДЕЖДЫ</span><p>{{ selectedChild.typicalClothing || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>МЕДИЦИНСКИЕ ОТМЕТКИ</span><p>{{ selectedChild.medicalNotes || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>СОЦИАЛЬНЫЕ ЗАМЕТКИ</span><p>{{ selectedChild.socialNotes || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>ДОКУМЕНТЫ / НОМЕРА ДЕЛ</span><p>{{ selectedChild.documents || 'Нет данных' }}</p></div>
      </div>
    </dialog>

    <dialog ref="guardianDialog" class="recordDialog">
      <button class="dialogClose" type="button" @click="guardianDialog?.close()">×</button>
      <div v-if="selectedGuardian" class="dialogBody">
        <small>{{ selectedGuardian.id }}</small>
        <h2>{{ selectedGuardian.name }}</h2>

        <div class="dialogMeta">
          <div><span>ТЕЛЕФОН</span><b>{{ selectedGuardian.phone || '—' }}</b></div>
          <div><span>СТАТУС</span><b>{{ selectedGuardian.status || '—' }}</b></div>
          <div><span>ДОКУМЕНТ</span><b>{{ selectedGuardian.documentNo || '—' }}</b></div>
        </div>

        <div class="dialogSection"><span>DISCORD</span><p>{{ selectedGuardian.discord || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>ТИП СВЯЗИ / РОДСТВО</span><p>{{ selectedGuardian.relation || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>АДРЕС</span><p>{{ selectedGuardian.address || 'Нет данных' }}</p></div>
        <div class="dialogSection"><span>РАБОТА / ЗАНЯТОСТЬ</span><p>{{ selectedGuardian.work || 'Нет данных' }}</p></div>
        <div class="dialogSection">
          <span>ПРИВЯЗАННЫЕ ДЕТИ ({{ selectedGuardianChildren.length }})</span>
          <p v-if="selectedGuardianChildren.length">
            <template v-for="child in selectedGuardianChildren" :key="child.id">{{ child.name }} — {{ child.id }}<br /></template>
          </p>
          <p v-else>Нет привязанных личных дел</p>
        </div>
        <div class="dialogSection"><span>ЗАМЕТКИ</span><p>{{ selectedGuardian.notes || 'Нет данных' }}</p></div>
      </div>
    </dialog>
  </div>
</template>
