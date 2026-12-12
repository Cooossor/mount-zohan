<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
import { generateTemporaryPortalPassword, hashPortalPassword } from '../composables/usePatientAuth'

const emit = defineEmits(['toast'])
const {
  state, savePatient, deletePatient, receiptsForPatient, addDocument, deleteDocument,
  addVisit, deleteVisit, visitsForPatient, addPatientNote, deletePatientNote, notesForPatient,
  prescriptionStatus, refreshPrescriptionStatuses,
  accountForPatient, patientAccountByUsername, createPatientPortalInvite,
  createPatientAccountForPatient, linkPatientAccount, unlinkPatientAccount,
  portalItemsForAccount, publishPatientPortalItem, revokePatientPortalItem,
} = useClinicStore()

const search = ref('')
const editorOpen = ref(false)
const patientEditorSnapshot = ref('')
const selectedId = ref('')
const activeTab = ref('visits')
const visitFormOpen = ref(false)
const epicrisisFormOpen = ref(false)
const examFormOpen = ref(false)
const noteFormOpen = ref(false)
const portalUsername = ref('')
const portalLinkUsername = ref('')
const portalNotice = reactive({ title:'', text:'' })
const portalCredentials = ref(null)
let prescriptionTimer

const blankPatient = () => ({
  id: '', name: '', dob: '', sex: '', phone: '', discord: '', address: '', occupation: '', idNumber: '',
  blood: '', height: '', weight: '', emergencyContact: '', familyDoctor: '', attendingPhysician: '',
  allergies: '', chronicConditions: '', currentMedications: '', donor: 'Не указано', status: 'Активен', notes: '',
})
const patientForm = reactive(blankPatient())
function localDateInput(value = new Date()) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}
const blankVisitDraft = () => ({
  date: localDateInput(), time: '', visitType: 'Первичный приём', department: 'Приёмное отделение', physician: '',
  reason: '', complaints: '', anamnesis: '', medicalHistory: '', allergies: '', objectiveStatus: '',
  bloodPressure: '', pulse: '', temperature: '', respiratoryRate: '', oxygenSaturation: '', height: '', weight: '',
  diagnosis: '', examinations: '', treatment: '', recommendations: '', followUpDate: '', notes: '',
})
const visitDraft = reactive(blankVisitDraft())
const blankEpicrisisDraft = () => ({
  title: '', date: localDateInput(), admissionDate: '', dischargeDate: '', department: 'Приёмное отделение', physician: '',
  admissionDiagnosis: '', finalDiagnosis: '', complaints: '', historyOfPresentIllness: '', medicalHistory: '',
  objectiveStatus: '', vitalSigns: '', examinations: '', treatmentCourse: '', conditionAtDischarge: '',
  outcome: 'Выписан', recommendations: '', notes: '',
})
const epicrisisDraft = reactive(blankEpicrisisDraft())
const examDraft = reactive({ title: '', date: localDateInput(), text: '' })
const noteDraft = reactive({ type: 'Обычная', author: 'Сотрудник', text: '' })

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return state.patients.filter((p) => !q || `${p.name} ${p.phone} ${p.discord} ${p.id} ${p.idNumber || ''}`.toLowerCase().includes(q))
})
const selected = computed(() => state.patients.find((p) => p.id === selectedId.value) || null)
const visits = computed(() => selected.value ? visitsForPatient(selected.value.id) : [])
const research = computed(() => selected.value ? state.docs.research.filter((d) => d.patientId === selected.value.id) : [])
const epicrisis = computed(() => selected.value ? state.docs.epicrisis.filter((d) => d.patientId === selected.value.id) : [])
const prescriptions = computed(() => selected.value ? state.docs.prescriptions.filter((d) => d.patientId === selected.value.id) : [])
const receipts = computed(() => selected.value ? receiptsForPatient(selected.value.id) : [])
const patientNotes = computed(() => selected.value ? notesForPatient(selected.value.id) : [])
const portalAccount = computed(() => selected.value ? accountForPatient(selected.value.id) : null)
const portalItems = computed(() => portalAccount.value ? portalItemsForAccount(portalAccount.value.id) : [])
const activePortalInvite = computed(() => {
  if (!selected.value) return null
  return state.portalInvites.find((invite) =>
    invite.patientId === selected.value.id
    && invite.status === 'Активно'
    && new Date(invite.expiresAt).getTime() > Date.now(),
  ) || null
})

function age(dob) {
  if (!dob) return '—'
  const born = new Date(`${dob}T12:00:00`); const now = new Date()
  let years = now.getFullYear() - born.getFullYear()
  const m = now.getMonth() - born.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < born.getDate())) years--
  return `${years} лет`
}
function formatDate(value) { return value ? new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU') : '—' }
function money(value) { return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(value||0)) }
function formatDateTime(value) { return value ? new Date(value).toLocaleString('ru-RU') : '—' }
function prescriptionDurationLabel(doc) {
  const units = { hours:'ч.', days:'дн.', weeks:'нед.', months:'мес.' }
  return `${doc.durationValue || 0} ${units[doc.durationUnit] || doc.durationUnit || ''}`.trim()
}
function openNew() { Object.assign(patientForm, blankPatient()); patientEditorSnapshot.value=JSON.stringify(patientForm); editorOpen.value = true }
function edit(patient) { Object.assign(patientForm, blankPatient(), patient); patientEditorSnapshot.value=JSON.stringify(patientForm); editorOpen.value = true }
function closeEditor(){if(editorOpen.value&&patientEditorSnapshot.value!==JSON.stringify(patientForm)){if(!window.confirm('Вы точно хотите выйти не сохранив информацию?'))return}editorOpen.value=false;patientEditorSnapshot.value=''}
function submitPatient() { const saved = savePatient({ ...patientForm }); patientEditorSnapshot.value=JSON.stringify(patientForm); editorOpen.value = false; emit('toast','Карта пациента сохранена'); if (selectedId.value === saved.id) selectedId.value = saved.id }
function remove(patient) { if (confirm(`Удалить карту «${patient.name}»?`)) { deletePatient(patient.id); if(selectedId.value===patient.id) selectedId.value='' } }
function openRecord(patient) {
  selectedId.value = patient.id
  activeTab.value = 'visits'
  visitFormOpen.value = false
  epicrisisFormOpen.value = false
  examFormOpen.value = false
  Object.assign(visitDraft, blankVisitDraft())
  Object.assign(epicrisisDraft, blankEpicrisisDraft())
  portalCredentials.value = null
  portalUsername.value = ''
  portalLinkUsername.value = ''
  Object.assign(portalNotice,{title:'',text:''})
  document.body.classList.add('recordOpen')
}
function closeRecord() {
  selectedId.value=''
  portalCredentials.value = null
  document.body.classList.remove('recordOpen')
}
function submitVisit() {
  if (!selected.value) return
  if (!visitDraft.reason.trim() || !visitDraft.physician.trim()) {
    emit('toast', 'Укажите причину обращения и специалиста')
    return
  }
  addVisit({ patientId: selected.value.id, ...visitDraft })
  Object.assign(visitDraft, blankVisitDraft())
  visitFormOpen.value = false
  emit('toast', 'Приём зарегистрирован по медицинскому шаблону')
}

function epicrisisSections(doc) {
  return [
    ['Диагноз при поступлении', doc.admissionDiagnosis],
    ['Заключительный диагноз', doc.finalDiagnosis],
    ['Жалобы при поступлении', doc.complaints],
    ['Анамнез заболевания', doc.historyOfPresentIllness],
    ['Анамнез жизни', doc.medicalHistory],
    ['Объективный статус', doc.objectiveStatus],
    ['Показатели при осмотре', doc.vitalSigns],
    ['Проведённые исследования', doc.examinations],
    ['Проведённое лечение', doc.treatmentCourse],
    ['Состояние при выписке', doc.conditionAtDischarge],
    ['Рекомендации', doc.recommendations],
    ['Дополнительные заметки', doc.notes],
  ].filter(([, value]) => String(value || '').trim())
}

function submitEpicrisis() {
  if (!selected.value) return
  if (!epicrisisDraft.finalDiagnosis.trim() || !epicrisisDraft.conditionAtDischarge.trim()) {
    emit('toast', 'Заполните заключительный диагноз и состояние при выписке')
    return
  }
  const patientName = selected.value.name
  const title = epicrisisDraft.title.trim() || `Выписной эпикриз — ${patientName}`
  const text = epicrisisSections(epicrisisDraft).map(([label, value]) => `${label}:\n${value}`).join('\n\n')
  addDocument('epicrisis', {
    patientId: selected.value.id,
    ...epicrisisDraft,
    title,
    text,
    author: currentActor(),
  })
  Object.assign(epicrisisDraft, blankEpicrisisDraft())
  epicrisisFormOpen.value = false
  emit('toast', 'Структурированный эпикриз сохранён в медицинскую карту')
}
function submitExam() {
  if(!selected.value) return
  addDocument('research',{patientId:selected.value.id,...examDraft})
  Object.assign(examDraft,{title:'',date:new Date().toISOString().slice(0,10),text:''})
  examFormOpen.value=false; emit('toast','Обследование добавлено')
}
function submitNote() {
  if(!selected.value || !noteDraft.text.trim()) return
  addPatientNote({patientId:selected.value.id,...noteDraft})
  Object.assign(noteDraft,{type:'Обычная',author:'Сотрудник',text:''})
  noteFormOpen.value=false; emit('toast','Пометка добавлена')
}

function currentActor() {
  return localStorage.getItem('pillbox_staff_actor_v1') || 'Сотрудник'
}

async function copyValue(value, label = 'Данные') {
  try {
    await navigator.clipboard.writeText(String(value || ''))
    emit('toast', `${label} скопированы`)
  } catch {
    emit('toast', 'Не удалось скопировать')
  }
}

function createPortalInvite() {
  if (!selected.value) return
  const result = createPatientPortalInvite(selected.value.id, currentActor())
  if (result?.error === 'already_linked') {
    emit('toast', 'У пациента уже есть привязанный кабинет')
    return
  }
  if (result?.code) {
    emit('toast', `Код приглашения: ${result.code}`)
  }
}

async function createPortalAccountDirectly() {
  if (!selected.value) return
  const username = portalUsername.value.trim().toLowerCase()
  if (username.length < 4) {
    emit('toast', 'Логин должен содержать минимум 4 символа')
    return
  }

  const temporaryPassword = generateTemporaryPortalPassword()
  const passwordHash = await hashPortalPassword(temporaryPassword)
  const result = createPatientAccountForPatient(
    selected.value.id,
    { username, passwordHash },
    currentActor(),
  )

  if (result?.error === 'username_exists') {
    emit('toast', 'Такой логин уже занят')
    return
  }
  if (result?.error === 'already_linked') {
    emit('toast', 'У пациента уже есть кабинет')
    return
  }
  if (!result?.id) {
    emit('toast', 'Не удалось создать кабинет')
    return
  }

  portalCredentials.value = {
    username: result.username,
    password: temporaryPassword,
  }
  portalUsername.value = ''
  emit('toast', 'Кабинет пациента создан')
}

function linkExistingPortalAccount() {
  if (!selected.value) return
  const account = patientAccountByUsername(portalLinkUsername.value)
  if (!account) {
    emit('toast', 'Кабинет с таким логином не найден')
    return
  }

  linkPatientAccount(account.id, selected.value.id, currentActor())
  portalLinkUsername.value = ''
  emit('toast', `Кабинет @${account.username} привязан к карте`)
}

function unlinkPortalAccount() {
  if (!portalAccount.value) return
  if (!window.confirm(`Отвязать кабинет @${portalAccount.value.username} от карты пациента?`)) return
  unlinkPatientAccount(portalAccount.value.id, currentActor())
  emit('toast', 'Кабинет отвязан от медицинской карты')
}

function portalPublished(type, sourceId) {
  return portalItems.value.some((item) => item.type === type && item.sourceId === sourceId)
}

function publishVisitToPortal(visit) {
  if (!selected.value) return
  const result = publishPatientPortalItem({
    patientId:selected.value.id,
    type:'visit',
    sourceId:visit.id,
    title:visit.reason || 'Медицинский визит',
    subtitle:`${formatDate(visit.date)}${visit.physician ? ` • ${visit.physician}` : ''}`,
    content:{
      date:visit.date,time:visit.time,visitType:visit.visitType,department:visit.department,physician:visit.physician,
      reason:visit.reason,complaints:visit.complaints,anamnesis:visit.anamnesis,medicalHistory:visit.medicalHistory,
      allergies:visit.allergies,objectiveStatus:visit.objectiveStatus,bloodPressure:visit.bloodPressure,pulse:visit.pulse,
      temperature:visit.temperature,respiratoryRate:visit.respiratoryRate,oxygenSaturation:visit.oxygenSaturation,
      height:visit.height,weight:visit.weight,vitals:visit.vitals,diagnosis:visit.diagnosis,examinations:visit.examinations,
      treatment:visit.treatment,recommendations:visit.recommendations,followUpDate:visit.followUpDate,notes:visit.notes,
    },
    author:currentActor(),
  })
  if (result?.error === 'account_missing') emit('toast','Сначала создайте или привяжите кабинет пациента')
  else if (result?.error === 'already_published') emit('toast','Этот визит уже отправлен в кабинет')
  else emit('toast','Визит отправлен в кабинет пациента')
}

function publishResearchToPortal(doc) {
  if (!selected.value) return
  const result = publishPatientPortalItem({
    patientId:selected.value.id,
    type:'research',
    sourceId:doc.id,
    title:doc.title,
    subtitle:`Результат обследования • ${formatDate(doc.date)}`,
    content:{date:doc.date,text:doc.text,summary:doc.text},
    author:currentActor(),
  })
  if (result?.error === 'account_missing') emit('toast','Сначала создайте или привяжите кабинет пациента')
  else if (result?.error === 'already_published') emit('toast','Документ уже отправлен')
  else emit('toast','Обследование отправлено пациенту')
}

function publishEpicrisisToPortal(doc) {
  if (!selected.value) return
  const result = publishPatientPortalItem({
    patientId:selected.value.id,
    type:'epicrisis',
    sourceId:doc.id,
    title:doc.title,
    subtitle:`Эпикриз • ${formatDate(doc.date)}`,
    content:{
      date:doc.date,admissionDate:doc.admissionDate,dischargeDate:doc.dischargeDate,department:doc.department,
      physician:doc.physician,outcome:doc.outcome,text:doc.text,
      sections:epicrisisSections(doc).map(([label, text]) => ({label, text})),
    },
    author:currentActor(),
  })
  if (result?.error === 'account_missing') emit('toast','Сначала создайте или привяжите кабинет пациента')
  else if (result?.error === 'already_published') emit('toast','Документ уже отправлен')
  else emit('toast','Эпикриз отправлен пациенту')
}

function publishPrescriptionToPortal(doc) {
  if (!selected.value) return
  const result = publishPatientPortalItem({
    patientId:selected.value.id,
    type:'prescription',
    sourceId:doc.id,
    title:doc.title,
    subtitle:`Рецепт • ${prescriptionStatus(doc)}`,
    content:{
      date:doc.date,prescriber:doc.prescriber,dosage:doc.dosage,instructions:doc.instructions,
      text:doc.text,startAt:doc.startAt,expiresAt:doc.expiresAt,durationValue:doc.durationValue,durationUnit:doc.durationUnit,
    },
    author:currentActor(),
  })
  if (result?.error === 'account_missing') emit('toast','Сначала создайте или привяжите кабинет пациента')
  else if (result?.error === 'already_published') emit('toast','Рецепт уже отправлен в кабинет')
  else emit('toast','Рецепт отправлен пациенту')
}


function publishReceiptToPortal(receipt) {
  if (!selected.value) return
  const result = publishPatientPortalItem({
    patientId:selected.value.id,
    type:'receipt',
    sourceId:receipt.id,
    title:`Чек ${receipt.receiptNumber}`,
    subtitle:`Медицинские услуги • ${money(receipt.total)}`,
    content:{
      receiptNumber:receipt.receiptNumber,
      date:receipt.date,
      items:receipt.items || [],
      subtotal:receipt.subtotal,
      discount:receipt.discount,
      total:receipt.total,
      status:receipt.status,
    },
    author:currentActor(),
  })
  if (result?.error === 'account_missing') emit('toast','Сначала создайте или привяжите кабинет пациента')
  else if (result?.error === 'already_published') emit('toast','Чек уже отправлен в кабинет')
  else emit('toast','Чек отправлен в кабинет пациента')
}

function publishCustomNotice() {
  if (!selected.value || !portalNotice.title.trim() || !portalNotice.text.trim()) return
  const result = publishPatientPortalItem({
    patientId:selected.value.id,
    type:'notice',
    title:portalNotice.title,
    subtitle:'Сообщение от клиники',
    content:{text:portalNotice.text,summary:portalNotice.text},
    author:currentActor(),
  })
  if (result?.error === 'account_missing') {
    emit('toast','Сначала создайте или привяжите кабинет пациента')
    return
  }
  Object.assign(portalNotice,{title:'',text:''})
  emit('toast','Сообщение отправлено в кабинет пациента')
}

function printRecord(){ window.print() }

onMounted(() => {
  refreshPrescriptionStatuses()
  prescriptionTimer = window.setInterval(refreshPrescriptionStatuses, 15000)
})
onBeforeUnmount(() => clearInterval(prescriptionTimer))
</script>

<template>
  <section class="staffPage active patientRegistryPage">
    <div class="registryTitleRow">
      <div><span class="staffEyebrow">МЕДИЦИНА</span><h2>Реестр пациентов</h2><p>Поиск, фильтрация и быстрый доступ к полной медицинской карте.</p></div>
      <div class="registryCounters"><span>Все <b>{{ state.patients.length }}</b></span><button class="staffPrimary registryNew" type="button" @click="openNew">＋ Новая карта</button></div>
    </div>

    <div class="registryToolbar patientRegistryToolbar">
      <label class="registrySearch"><span>⌕</span><input v-model="search" placeholder="ФИО, телефон, Discord, ID пациента или документ" /></label>
      <select><option>Все статусы</option><option>Активен</option><option>Наблюдение</option><option>Архив</option></select>
    </div>

    <div class="patientRegistryTableWrap" v-if="filtered.length">
      <table class="patientRegistryTable">
        <thead><tr><th>ПАЦИЕНТ</th><th>ВОЗРАСТ</th><th>ПОЛ</th><th>КОНТАКТ</th><th>ГР. КРОВИ</th><th>ВИЗИТЫ</th><th>ДОКУМЕНТЫ</th><th></th></tr></thead>
        <tbody>
          <tr v-for="patient in filtered" :key="patient.id" @dblclick="openRecord(patient)">
            <td><div class="patientIdentity"><span>{{ patient.name?.charAt(0)?.toUpperCase() }}</span><div><b>{{ patient.name }}</b><small>карта • {{ patient.id }}</small></div></div></td>
            <td><b>{{ formatDate(patient.dob) }}</b><small>{{ age(patient.dob) }}</small></td>
            <td>{{ patient.sex || '—' }}</td>
            <td><b>☎ {{ patient.phone || '—' }}</b><small>Discord: {{ patient.discord || '—' }}</small></td>
            <td><span v-if="patient.blood" class="bloodBadge">◊ {{ patient.blood }}</span><span v-else>—</span></td>
            <td>{{ visitsForPatient(patient.id).length }}</td>
            <td><span class="docOk">✓ {{ state.docs.research.filter(d=>d.patientId===patient.id).length }} обслед.</span><small>{{ receiptsForPatient(patient.id).length }} чек.</small></td>
            <td><div class="rowActions"><button type="button" @click="openRecord(patient)">Карта</button><button type="button" @click="edit(patient)">Изм.</button><button class="danger" type="button" @click="remove(patient)">×</button></div></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="registryEmpty">Пациентов пока нет.</div>

    <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="editorOpen" class="staffDetailOverlay editorOverlay">
        <form class="patientEditor" @submit.prevent="submitPatient">
          <header><div><span>МЕДИЦИНСКАЯ КАРТА</span><h2>{{ patientForm.id ? 'Редактирование пациента' : 'Новая карта пациента' }}</h2></div><button type="button" @click="closeEditor">×</button></header>
          <div class="patientEditorScroll">
            <section><h3>Основные данные</h3><div class="editorGrid"><label>ФИО<input v-model="patientForm.name" required /></label><label>Дата рождения<input v-model="patientForm.dob" type="date" /></label><label>Пол<select v-model="patientForm.sex"><option value="">—</option><option>М</option><option>Ж</option><option>Другое</option></select></label><label>Статус<select v-model="patientForm.status"><option>Активен</option><option>Наблюдение</option><option>Архив</option></select></label></div></section>
            <section><h3>Контакты и документы</h3><div class="editorGrid"><label>Телефон<input v-model="patientForm.phone" /></label><label>Discord<input v-model="patientForm.discord" /></label><label class="span2">Адрес проживания<input v-model="patientForm.address" /></label><label>Документ / ID<input v-model="patientForm.idNumber" /></label><label>Работа / должность<input v-model="patientForm.occupation" /></label><label class="span2">Экстренный контакт<input v-model="patientForm.emergencyContact" placeholder="Имя, телефон, связь" /></label></div></section>
            <section><h3>Медицинские данные</h3><div class="editorGrid"><label>Группа крови<select v-model="patientForm.blood"><option value="">—</option><option>O+</option><option>O-</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option></select></label><label>Рост, см<input v-model="patientForm.height" type="number" /></label><label>Вес, кг<input v-model="patientForm.weight" type="number" /></label><label>Донорство<select v-model="patientForm.donor"><option>Не указано</option><option>Да</option><option>Нет</option></select></label><label>Семейный врач<input v-model="patientForm.familyDoctor" /></label><label>Закреплённый врач<input v-model="patientForm.attendingPhysician" /></label><label class="span2">Аллергии<textarea v-model="patientForm.allergies" rows="3"></textarea></label><label class="span2">Хронические заболевания<textarea v-model="patientForm.chronicConditions" rows="3"></textarea></label><label class="span2">Текущие препараты<textarea v-model="patientForm.currentMedications" rows="3"></textarea></label><label class="span2">Общие заметки<textarea v-model="patientForm.notes" rows="4"></textarea></label></div></section>
          </div>
          <footer><button class="staffSecondary" type="button" @click="closeEditor">Отмена</button><button class="staffPrimary" type="submit">Сохранить карту</button></footer>
        </form>
      </div>
    </Transition>

    <Transition name="record-slide">
      <div v-if="selected" class="recordFullscreen patientRecordFullscreen">
        <header class="recordFullscreenTop patientRecordTop">
          <button type="button" @click="closeRecord">← Реестр пациентов</button>
          <div class="recordPatientTitle"><span class="recordAvatar">{{ selected.name?.charAt(0)?.toUpperCase() }}</span><div><small>{{ selected.id }}</small><h2>{{ selected.name }}</h2><p>{{ selected.sex || '—' }} • {{ age(selected.dob) }} • {{ formatDate(selected.dob) }}</p></div></div>
          <div class="recordTopActions"><button class="staffPrimary" type="button" @click="visitFormOpen=true;activeTab='visits'">＋ Визит</button><button class="staffSecondary" type="button" @click="edit(selected)">✎ Карта</button><button class="staffSecondary" type="button" @click="printRecord">Печать</button></div>
        </header>

        <div class="patientRecordBody">
          <aside class="patientRecordSidebar">
            <section><span>КОНТАКТЫ</span><dl><div><dt>Телефон</dt><dd>{{ selected.phone || '—' }}</dd></div><div><dt>Discord</dt><dd>{{ selected.discord || '—' }}</dd></div><div><dt>Адрес</dt><dd>{{ selected.address || '—' }}</dd></div><div><dt>Работа</dt><dd>{{ selected.occupation || '—' }}</dd></div><div><dt>Документ / ID</dt><dd>{{ selected.idNumber || '—' }}</dd></div></dl></section>
            <section><span>ВРАЧИ</span><dl><div><dt>Семейный врач</dt><dd>{{ selected.familyDoctor || '—' }}</dd></div><div><dt>Закреплённый врач</dt><dd>{{ selected.attendingPhysician || '—' }}</dd></div></dl></section>
            <section><span>КЛИНИКА</span><dl><div><dt>Группа крови</dt><dd>{{ selected.blood || '—' }}</dd></div><div><dt>Рост / вес</dt><dd>{{ selected.height || '—' }} см / {{ selected.weight || '—' }} кг</dd></div><div><dt>Аллергии</dt><dd>{{ selected.allergies || 'Не указаны' }}</dd></div><div><dt>Хронические заболевания</dt><dd>{{ selected.chronicConditions || 'Нет данных' }}</dd></div><div><dt>Донор органов</dt><dd>{{ selected.donor || 'Не указано' }}</dd></div></dl></section>
          </aside>

          <main class="patientRecordMain">
            <nav class="patientRecordTabs"><button :class="{active:activeTab==='visits'}" @click="activeTab='visits'">Визиты <b>{{ visits.length }}</b></button><button :class="{active:activeTab==='research'}" @click="activeTab='research'">Обследования <b>{{ research.length }}</b></button><button :class="{active:activeTab==='epicrisis'}" @click="activeTab='epicrisis'">Эпикризы <b>{{ epicrisis.length }}</b></button><button :class="{active:activeTab==='prescriptions'}" @click="activeTab='prescriptions'">Рецепты <b>{{ prescriptions.length }}</b></button><button :class="{active:activeTab==='receipts'}" @click="activeTab='receipts'">Чеки <b>{{ receipts.length }}</b></button><button :class="{active:activeTab==='notes'}" @click="activeTab='notes'">Пометки <b>{{ patientNotes.length }}</b></button><button :class="{active:activeTab==='portal'}" @click="activeTab='portal'">Кабинет <b>{{ portalItems.length }}</b></button></nav>

            <section v-if="activeTab==='visits'" class="recordTabPanel">
              <header><div><small>ИСТОРИЯ И ОСМОТР</small><h3>Приёмы и визиты</h3></div><button class="staffSecondary" @click="visitFormOpen=!visitFormOpen">＋ Заполнить приём</button></header>
              <form v-if="visitFormOpen" class="inlineRecordForm medicalTemplateForm" @submit.prevent="submitVisit">
                <div class="medicalTemplateIntro"><span>КАРТА ПРИЁМА</span><b>Структурированная запись осмотра</b><small>Заполните основные сведения, жалобы, анамнез, объективный статус, диагноз и план.</small></div>
                <section class="medicalTemplateSection"><h4>01 · Данные приёма</h4><div class="editorGrid">
                  <label>Дата приёма<input v-model="visitDraft.date" type="date" required /></label><label>Время<input v-model="visitDraft.time" type="time" /></label>
                  <label>Тип приёма<select v-model="visitDraft.visitType"><option>Первичный приём</option><option>Повторный приём</option><option>Экстренный осмотр</option><option>Контрольный осмотр</option></select></label>
                  <label>Отделение<input v-model="visitDraft.department" placeholder="Например: хирургия" /></label>
                  <label>Врач / специалист<input v-model="visitDraft.physician" required /></label><label>Причина обращения<input v-model="visitDraft.reason" required /></label>
                </div></section>
                <section class="medicalTemplateSection"><h4>02 · Жалобы и анамнез</h4><div class="editorGrid">
                  <label class="span2">Жалобы пациента<textarea v-model="visitDraft.complaints" rows="3" placeholder="Основные жалобы, начало и характер симптомов"></textarea></label>
                  <label class="span2">Анамнез настоящего заболевания<textarea v-model="visitDraft.anamnesis" rows="3" placeholder="Развитие текущего состояния, обстоятельства обращения"></textarea></label>
                  <label class="span2">Анамнез жизни и сопутствующие сведения<textarea v-model="visitDraft.medicalHistory" rows="3"></textarea></label>
                  <label class="span2">Аллергии / непереносимость<textarea v-model="visitDraft.allergies" rows="2" placeholder="Указать известные реакции или «не указаны»"></textarea></label>
                </div></section>
                <section class="medicalTemplateSection"><h4>03 · Объективный статус и показатели</h4><div class="editorGrid">
                  <label class="span2">Объективный осмотр<textarea v-model="visitDraft.objectiveStatus" rows="3" placeholder="Общее состояние, сознание, результаты осмотра по системам"></textarea></label>
                  <label>Артериальное давление<input v-model="visitDraft.bloodPressure" placeholder="120/80 мм рт. ст." /></label><label>Пульс<input v-model="visitDraft.pulse" placeholder="уд/мин" /></label>
                  <label>Температура<input v-model="visitDraft.temperature" placeholder="°C" /></label><label>Частота дыхания<input v-model="visitDraft.respiratoryRate" placeholder="в мин" /></label>
                  <label>SpO₂<input v-model="visitDraft.oxygenSaturation" placeholder="%" /></label><label>Рост / вес<input v-model="visitDraft.height" placeholder="Рост, см" /></label>
                  <label>Вес, кг<input v-model="visitDraft.weight" placeholder="кг" /></label>
                </div></section>
                <section class="medicalTemplateSection"><h4>04 · Заключение и план</h4><div class="editorGrid">
                  <label class="span2">Предварительный / клинический диагноз<textarea v-model="visitDraft.diagnosis" rows="3"></textarea></label>
                  <label class="span2">Назначенные обследования<textarea v-model="visitDraft.examinations" rows="3"></textarea></label>
                  <label class="span2">Проведённое лечение / назначения<textarea v-model="visitDraft.treatment" rows="3"></textarea></label>
                  <label class="span2">Рекомендации пациенту<textarea v-model="visitDraft.recommendations" rows="3"></textarea></label>
                  <label>Дата повторного визита<input v-model="visitDraft.followUpDate" type="date" /></label>
                  <label class="span2">Дополнительные заметки<textarea v-model="visitDraft.notes" rows="2"></textarea></label>
                </div></section>
                <div class="medicalTemplateActions"><small>Запись будет добавлена в историю выбранного пациента.</small><button class="staffPrimary">Сохранить приём</button></div>
              </form>
              <div v-if="visits.length" class="medicalTimeline"><article v-for="visit in visits" :key="visit.id"><span class="timelineDot"></span><div>
                <small>{{ formatDate(visit.date) }} {{ visit.time }} • {{ visit.visitType || 'Приём' }} • {{ visit.physician || 'Специалист не указан' }}</small><h4>{{ visit.reason || 'Медицинский визит' }}</h4>
                <p v-if="visit.complaints"><b>Жалобы:</b> {{ visit.complaints }}</p><p v-if="visit.anamnesis"><b>Анамнез:</b> {{ visit.anamnesis }}</p>
                <p v-if="visit.objectiveStatus"><b>Объективный статус:</b> {{ visit.objectiveStatus }}</p><p v-if="visit.diagnosis"><b>Диагноз:</b> {{ visit.diagnosis }}</p>
                <p v-if="visit.examinations"><b>Обследования:</b> {{ visit.examinations }}</p><p v-if="visit.treatment"><b>Лечение:</b> {{ visit.treatment }}</p>
                <p v-if="visit.recommendations"><b>Рекомендации:</b> {{ visit.recommendations }}</p><p v-if="visit.notes">{{ visit.notes }}</p>
                <div class="visitVitalsChips"><span v-if="visit.bloodPressure">АД: {{ visit.bloodPressure }}</span><span v-if="visit.pulse">Пульс: {{ visit.pulse }}</span><span v-if="visit.temperature">Температура: {{ visit.temperature }}</span><span v-if="visit.oxygenSaturation">SpO₂: {{ visit.oxygenSaturation }}</span></div>
              </div><div class="recordItemActions"><button class="sendPortal" :disabled="portalPublished('visit',visit.id)" @click="publishVisitToPortal(visit)">{{ portalPublished('visit',visit.id) ? 'Отправлено' : 'В кабинет' }}</button><button @click="deleteVisit(visit.id)">×</button></div></article></div><div v-else class="recordTabEmpty">Приёмов пока нет — заполните первый шаблон.</div>
            </section>

            <section v-if="activeTab==='research'" class="recordTabPanel"><header><div><small>ДИАГНОСТИКА</small><h3>Обследования и исследования</h3></div><button class="staffSecondary" @click="examFormOpen=!examFormOpen">＋ Добавить</button></header><form v-if="examFormOpen" class="inlineRecordForm" @submit.prevent="submitExam"><div class="editorGrid"><label>Название<input v-model="examDraft.title" required /></label><label>Дата<input v-model="examDraft.date" type="date" required /></label><label class="span2">Результат / заключение<textarea v-model="examDraft.text" rows="5" required></textarea></label></div><button class="staffPrimary">Сохранить обследование</button></form><div class="recordDocList" v-if="research.length"><article v-for="doc in research" :key="doc.id"><div><small>{{ formatDate(doc.date) }}</small><h4>{{ doc.title }}</h4><p>{{ doc.text }}</p></div><div class="recordItemActions"><button class="sendPortal" :disabled="portalPublished('research',doc.id)" @click="publishResearchToPortal(doc)">{{ portalPublished('research',doc.id) ? 'Отправлено' : 'В кабинет' }}</button><button @click="deleteDocument('research',doc.id)">Удалить</button></div></article></div><div v-else class="recordTabEmpty">Обследований пока нет.</div></section>

            <section v-if="activeTab==='epicrisis'" class="recordTabPanel">
              <header><div><small>ВЫПИСНАЯ ДОКУМЕНТАЦИЯ</small><h3>Эпикризы</h3></div><button class="staffSecondary" @click="epicrisisFormOpen=!epicrisisFormOpen">＋ Создать эпикриз</button></header>
              <form v-if="epicrisisFormOpen" class="inlineRecordForm medicalTemplateForm" @submit.prevent="submitEpicrisis">
                <div class="medicalTemplateIntro"><span>DISCHARGE SUMMARY</span><b>Шаблон выписного эпикриза</b><small>Структурированный документ с данными госпитализации, диагнозом, ходом лечения и рекомендациями.</small></div>
                <section class="medicalTemplateSection"><h4>01 · Общие сведения</h4><div class="editorGrid">
                  <label class="span2">Название документа<input v-model="epicrisisDraft.title" :placeholder="`Выписной эпикриз — ${selected.name}`" /></label>
                  <label>Дата составления<input v-model="epicrisisDraft.date" type="date" required /></label><label>Отделение<input v-model="epicrisisDraft.department" /></label>
                  <label>Дата поступления<input v-model="epicrisisDraft.admissionDate" type="date" /></label><label>Дата выписки<input v-model="epicrisisDraft.dischargeDate" type="date" /></label>
                  <label>Лечащий врач<input v-model="epicrisisDraft.physician" required /></label><label>Исход<select v-model="epicrisisDraft.outcome"><option>Выписан</option><option>Переведён</option><option>Направлен на амбулаторное наблюдение</option><option>Иное</option></select></label>
                </div></section>
                <section class="medicalTemplateSection"><h4>02 · Диагностическая часть</h4><div class="editorGrid">
                  <label class="span2">Диагноз при поступлении<textarea v-model="epicrisisDraft.admissionDiagnosis" rows="2"></textarea></label>
                  <label class="span2">Заключительный клинический диагноз<textarea v-model="epicrisisDraft.finalDiagnosis" rows="3" required></textarea></label>
                  <label class="span2">Жалобы при поступлении<textarea v-model="epicrisisDraft.complaints" rows="2"></textarea></label>
                  <label class="span2">Анамнез заболевания<textarea v-model="epicrisisDraft.historyOfPresentIllness" rows="3"></textarea></label>
                  <label class="span2">Анамнез жизни и сопутствующие состояния<textarea v-model="epicrisisDraft.medicalHistory" rows="3"></textarea></label>
                </div></section>
                <section class="medicalTemplateSection"><h4>03 · Обследование и лечение</h4><div class="editorGrid">
                  <label class="span2">Объективный статус при поступлении<textarea v-model="epicrisisDraft.objectiveStatus" rows="3"></textarea></label>
                  <label class="span2">Ключевые показатели состояния<textarea v-model="epicrisisDraft.vitalSigns" rows="2" placeholder="АД, пульс, температура, SpO₂ и другие показатели"></textarea></label>
                  <label class="span2">Лабораторные и инструментальные исследования<textarea v-model="epicrisisDraft.examinations" rows="3"></textarea></label>
                  <label class="span2">Проведённое лечение и динамика состояния<textarea v-model="epicrisisDraft.treatmentCourse" rows="4"></textarea></label>
                </div></section>
                <section class="medicalTemplateSection"><h4>04 · Выписка и рекомендации</h4><div class="editorGrid">
                  <label class="span2">Состояние пациента при выписке<textarea v-model="epicrisisDraft.conditionAtDischarge" rows="3" required></textarea></label>
                  <label class="span2">Рекомендации и дальнейший план наблюдения<textarea v-model="epicrisisDraft.recommendations" rows="4"></textarea></label>
                  <label class="span2">Дополнительные сведения<textarea v-model="epicrisisDraft.notes" rows="2"></textarea></label>
                </div></section>
                <div class="medicalTemplateActions"><small>Документ сохранится в эпикризах и медицинской карте пациента.</small><button class="staffPrimary">Сохранить эпикриз</button></div>
              </form>
              <div class="recordDocList" v-if="epicrisis.length"><article v-for="doc in epicrisis" :key="doc.id" class="medicalDocumentCard"><div class="medicalDocumentContent"><small>{{ formatDate(doc.date) }} • {{ doc.department || 'Отделение не указано' }} • {{ doc.physician || 'Врач не указан' }}</small><h4>{{ doc.title }}</h4><div class="medicalDocumentMeta"><span>Поступление: {{ formatDate(doc.admissionDate) }}</span><span>Выписка: {{ formatDate(doc.dischargeDate) }}</span><span>Исход: {{ doc.outcome || '—' }}</span></div><div v-if="doc.finalDiagnosis" class="medicalDocumentDiagnosis"><b>Заключительный диагноз</b><p>{{ doc.finalDiagnosis }}</p></div><div v-if="doc.text" class="medicalDocumentText"><details><summary>Полный текст эпикриза</summary><p>{{ doc.text }}</p></details></div></div><div class="recordItemActions"><button class="sendPortal" :disabled="portalPublished('epicrisis',doc.id)" @click="publishEpicrisisToPortal(doc)">{{ portalPublished('epicrisis',doc.id) ? 'Отправлено' : 'В кабинет' }}</button></div></article></div><div v-else class="recordTabEmpty">Эпикризов пока нет — создайте первый по шаблону.</div>
            </section>

            <section v-if="activeTab==='prescriptions'" class="recordTabPanel prescriptionPatientTab">
              <header><div><small>НАЗНАЧЕНИЯ</small><h3>Рецепты пациента</h3></div><span class="recordTabHint">Создаются в разделе «Рецепты»</span></header>
              <div class="patientPrescriptionList" v-if="prescriptions.length">
                <article v-for="doc in prescriptions" :key="doc.id">
                  <div class="patientPrescriptionHeader">
                    <div><span class="prescriptionStatus" :data-status="prescriptionStatus(doc)">{{ prescriptionStatus(doc) }}</span><small>{{ doc.id }} • {{ formatDate(doc.date) }}</small></div>
                    <b>{{ doc.title }}</b>
                  </div>
                  <div class="patientPrescriptionGrid">
                    <div><span>Врач</span><b>{{ doc.prescriber || '—' }}</b></div>
                    <div><span>Дозировка</span><b>{{ doc.dosage || '—' }}</b></div>
                    <div><span>Срок действия</span><b>{{ prescriptionDurationLabel(doc) }}</b></div>
                    <div><span>Активен до</span><b>{{ formatDateTime(doc.expiresAt) }}</b></div>
                  </div>
                  <p v-if="doc.instructions"><strong>Инструкция:</strong> {{ doc.instructions }}</p>
                  <p>{{ doc.text }}</p>
                  <div class="recordItemActions prescriptionPortalAction"><button class="sendPortal" :disabled="portalPublished('prescription',doc.id)" @click="publishPrescriptionToPortal(doc)">{{ portalPublished('prescription',doc.id) ? 'Отправлено в кабинет' : 'Отправить в кабинет' }}</button></div>
                </article>
              </div>
              <div v-else class="recordTabEmpty">Рецептов пока нет. Создайте рецепт в основном разделе «Рецепты», выбрав этого пациента.</div>
            </section>

            <section v-if="activeTab==='receipts'" class="recordTabPanel"><header><div><small>ФИНАНСЫ</small><h3>Чеки пациента</h3></div></header><div class="recordReceiptList" v-if="receipts.length"><article v-for="receipt in receipts" :key="receipt.id"><div><small>{{ receipt.receiptNumber }} • {{ formatDate(receipt.date) }}</small><h4>{{ receipt.items?.map(i=>i.code).join(', ') }}</h4><p>{{ receipt.items?.map(i=>i.name).join(' • ') }}</p></div><div class="receiptPortalActions"><strong>{{ money(receipt.total) }}</strong><button class="sendPortal" :disabled="portalPublished('receipt',receipt.id)" @click="publishReceiptToPortal(receipt)">{{ portalPublished('receipt',receipt.id) ? 'Отправлено' : 'В кабинет' }}</button></div></article></div><div v-else class="recordTabEmpty">Чеков пока нет.</div></section>


            <section v-if="activeTab==='portal'" class="recordTabPanel patientPortalStaffTab">
              <header>
                <div><small>PATIENT PORTAL</small><h3>Личный кабинет пациента</h3></div>
                <span v-if="portalAccount" class="patientPortalLinkStatus linked">● Привязан</span>
                <span v-else class="patientPortalLinkStatus">Не создан</span>
              </header>

              <template v-if="portalAccount">
                <div class="patientPortalStaffAccount">
                  <div class="patientPortalStaffAccountIdentity">
                    <span>{{ portalAccount.fullName?.charAt(0)?.toUpperCase() || 'P' }}</span>
                    <div><small>{{ portalAccount.id }}</small><h4>{{ portalAccount.fullName || selected.name }}</h4><p>@{{ portalAccount.username }} • {{ portalAccount.status }}</p></div>
                  </div>
                  <div class="patientPortalStaffBalance"><small>БАЛАНС</small><b>{{ money(portalAccount.balance) }}</b><span>Изменяется только в разделе «Кабинеты и баланс»</span></div>
                  <button class="staffSecondary" @click="unlinkPortalAccount">Отвязать кабинет</button>
                </div>

                <div class="patientPortalStaffGrid">
                  <form class="patientPortalNoticeForm" @submit.prevent="publishCustomNotice">
                    <span class="staffEyebrow">СООБЩЕНИЕ ПАЦИЕНТУ</span>
                    <h4>Отправить данные в кабинет</h4>
                    <label>Заголовок<input v-model="portalNotice.title" required placeholder="Комментарий врача / памятка" /></label>
                    <label>Текст<textarea v-model="portalNotice.text" rows="5" required></textarea></label>
                    <button class="staffPrimary">Отправить пациенту</button>
                  </form>

                  <section class="patientPortalStaffPublished">
                    <div class="patientPortalStaffPublishedHead"><div><span class="staffEyebrow">ОТПРАВЛЕНО</span><h4>Документы в кабинете</h4></div><b>{{ portalItems.length }}</b></div>
                    <div v-if="portalItems.length" class="patientPortalStaffPublishedList">
                      <article v-for="item in portalItems" :key="item.id">
                        <div><span>{{ item.type === 'prescription' ? 'Rx' : item.type === 'visit' ? 'V' : item.type === 'research' ? 'D' : item.type === 'epicrisis' ? 'E' : 'i' }}</span><div><b>{{ item.title }}</b><small>{{ formatDateTime(item.createdAt) }} • {{ item.readAt ? 'прочитано' : 'не прочитано' }}</small></div></div>
                        <button @click="revokePatientPortalItem(item.id,currentActor())">Отозвать</button>
                      </article>
                    </div>
                    <div v-else class="recordTabEmpty compact">В кабинет пока ничего не отправлялось.</div>
                  </section>
                </div>
              </template>

              <template v-else>
                <div class="patientPortalCreateIntro">
                  <span>♙</span>
                  <div><h4>У пациента ещё нет привязанного кабинета</h4><p>Можно создать приглашение для самостоятельной регистрации, привязать уже зарегистрированный кабинет или создать кабинет прямо из медицинской карты.</p></div>
                </div>

                <div class="patientPortalCreateOptions">
                  <section>
                    <span class="staffEyebrow">ВАРИАНТ 1</span>
                    <h4>Код приглашения</h4>
                    <p>Пациент зарегистрируется самостоятельно и введёт код. Кабинет автоматически привяжется к этой карте.</p>
                    <div v-if="activePortalInvite" class="patientPortalInviteCode">
                      <div><small>КОД</small><b>{{ activePortalInvite.code }}</b><span>до {{ formatDateTime(activePortalInvite.expiresAt) }}</span></div>
                      <button @click="copyValue(activePortalInvite.code,'Код приглашения')">Копировать</button>
                    </div>
                    <button v-else class="staffPrimary" @click="createPortalInvite">Создать код приглашения</button>
                  </section>

                  <section>
                    <span class="staffEyebrow">ВАРИАНТ 2</span>
                    <h4>Привязать существующий кабинет</h4>
                    <p>Если пациент уже зарегистрировался без кода, укажите его логин.</p>
                    <label>Логин пациента<input v-model="portalLinkUsername" placeholder="patient.username" /></label>
                    <button class="staffPrimary" @click="linkExistingPortalAccount">Привязать кабинет</button>
                  </section>

                  <section>
                    <span class="staffEyebrow">ВАРИАНТ 3</span>
                    <h4>Создать кабинет сотрудником</h4>
                    <p>Система создаст временный пароль. Передайте его пациенту — после входа он сможет сменить пароль.</p>
                    <label>Логин<input v-model="portalUsername" placeholder="patient.username" /></label>
                    <button class="staffPrimary" @click="createPortalAccountDirectly">Создать кабинет</button>
                  </section>
                </div>

                <div v-if="portalCredentials" class="patientPortalCredentials">
                  <div><span>КАБИНЕТ СОЗДАН</span><h4>Передайте данные пациенту</h4><p>Временный пароль показывается здесь после создания кабинета.</p></div>
                  <div><small>ЛОГИН</small><b>{{ portalCredentials.username }}</b><button @click="copyValue(portalCredentials.username,'Логин')">Копировать</button></div>
                  <div><small>ВРЕМЕННЫЙ ПАРОЛЬ</small><b>{{ portalCredentials.password }}</b><button @click="copyValue(portalCredentials.password,'Пароль')">Копировать</button></div>
                </div>
              </template>
            </section>

            <section v-if="activeTab==='notes'" class="recordTabPanel"><header><div><small>ВНУТРЕННИЕ ПОМЕТКИ</small><h3>Пометки пациента</h3></div><button class="staffSecondary" @click="noteFormOpen=!noteFormOpen">＋ Добавить</button></header><form v-if="noteFormOpen" class="inlineRecordForm" @submit.prevent="submitNote"><div class="editorGrid"><label>Тип<select v-model="noteDraft.type"><option>Обычная</option><option>Важная</option><option>Предупреждение</option></select></label><label>Автор<input v-model="noteDraft.author" /></label><label class="span2">Пометка<textarea v-model="noteDraft.text" required rows="4"></textarea></label></div><button class="staffPrimary">Сохранить пометку</button></form><div class="patientNotesList" v-if="patientNotes.length"><article v-for="note in patientNotes" :key="note.id" :data-type="note.type"><div><span>{{ note.type }}</span><small>{{ new Date(note.createdAt).toLocaleString('ru-RU') }} • {{ note.author }}</small><p>{{ note.text }}</p></div><button @click="deletePatientNote(note.id)">×</button></article></div><div v-else class="recordTabEmpty">Пометок пока нет.</div></section>
          </main>
        </div>
      </div>
    </Transition>
    </Teleport>
  </section>
</template>
