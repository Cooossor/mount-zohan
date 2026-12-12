<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
import { getStaffAccessToken } from '../composables/useStaffAuth'
import { loadPrescriptionRequests, updatePrescriptionRequest } from '../composables/usePrescriptionRequests'

const emit = defineEmits(['toast'])
const { state, syncPatientCardsFromServer } = useClinicStore()
const requests = ref([])
const loading = ref(true)
const error = ref('')
const search = ref('')
const statusFilter = ref('all')
const selected = ref(null)
const saving = ref(false)
const draft = reactive({ patientId: '', cardStatus: 'Не проверена', patientRating: 3, cardSummary: '', staffNote: '' })
let refreshTimer

const filtered = computed(() => {
  const query = search.value.trim().toLowerCase()
  return requests.value.filter((request) => {
    const matchesText = !query || `${request.id} ${request.fullName} ${request.phone} ${request.medication} ${request.patientUsername}`.toLowerCase().includes(query)
    return matchesText && (statusFilter.value === 'all' || request.status === statusFilter.value)
  })
})
const pendingCount = computed(() => requests.value.filter((item) => !['Одобрена', 'Отклонена'].includes(item.status)).length)
const selectedPatient = computed(() => state.patients.find((patient) => patient.id === draft.patientId) || null)
const canApprove = computed(() => Boolean(draft.patientId && draft.cardStatus === 'Проверена' && Number(draft.patientRating) >= 1 && Number(draft.patientRating) <= 5))

async function refresh(silent = false) {
  if (!silent) loading.value = true
  try {
    requests.value = await loadPrescriptionRequests(getStaffAccessToken())
    if (selected.value) selected.value = requests.value.find((item) => item.id === selected.value.id) || selected.value
    error.value = ''
  } catch (reason) {
    error.value = reason.message
  } finally {
    loading.value = false
  }
}

function openRequest(request) {
  selected.value = request
  Object.assign(draft, {
    patientId: request.patientId || '',
    cardStatus: request.cardStatus || 'Не проверена',
    patientRating: request.patientRating || 3,
    cardSummary: request.cardSummary || '',
    staffNote: request.staffNote || '',
  })
}

function closeRequest() { selected.value = null }

async function saveReview(status = 'В проверке') {
  if (!selected.value) return
  if (status === 'Одобрена' && !canApprove.value) {
    error.value = 'Сначала найдите карту пациента, подтвердите её проверку и выставьте оценку.'
    return
  }
  saving.value = true
  error.value = ''
  try {
    const updated = await updatePrescriptionRequest(selected.value.id, {
      status,
      patientId: draft.patientId,
      cardStatus: draft.cardStatus,
      patientRating: Number(draft.patientRating),
      cardSummary: draft.cardSummary,
      staffNote: draft.staffNote,
    }, getStaffAccessToken())
    selected.value = updated
    await refresh(true)
    selected.value = requests.value.find((item) => item.id === updated.id) || updated
    emit('toast', status === 'Одобрена' ? 'Заявка одобрена после проверки карты' : status === 'Отклонена' ? 'Заявка отклонена' : 'Проверка заявки сохранена')
    if (['Одобрена', 'Отклонена'].includes(status)) selected.value = null
  } catch (reason) {
    error.value = reason.message
  } finally {
    saving.value = false
  }
}

function dateLabel(value) {
  return value ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
}

onMounted(async () => {
  await syncPatientCardsFromServer()
  await refresh()
  refreshTimer = window.setInterval(() => refresh(true), 7000)
})
onBeforeUnmount(() => clearInterval(refreshTimer))
</script>

<template>
  <section class="staffPage active staffPrescriptionRequestsPage">
    <div class="registryTitleRow">
      <div><span class="staffEyebrow">PHARMACY • MEDICAL REVIEW</span><h2>Заявки на рецептурные препараты</h2><p>Каждая заявка остаётся неподтверждённой до проверки медицинской карты сотрудником.</p></div>
      <div class="registryCounters"><span>Всего <b>{{ requests.length }}</b></span><span>На проверке <b>{{ pendingCount }}</b></span></div>
    </div>
    <div class="registryToolbar staffRxToolbar"><label class="registrySearch"><span>⌕</span><input v-model="search" placeholder="ФИО, препарат, телефон или номер заявки"/></label><select v-model="statusFilter"><option value="all">Все статусы</option><option>Ожидает проверки карты</option><option>В проверке</option><option>Одобрена</option><option>Отклонена</option></select><button class="staffSecondary" type="button" @click="refresh()">↻ Обновить</button></div>
    <div v-if="error" class="staffAccessError staffAdminError">{{ error }}</div>
    <div v-if="loading" class="staffAdminEmpty">Загружаем заявки…</div>
    <div v-else-if="!filtered.length" class="staffAdminEmpty">Заявок с такими параметрами нет.</div>
    <div v-else class="staffRxList">
      <button v-for="request in filtered" :key="request.id" type="button" class="staffRxCard" @click="openRequest(request)">
        <div class="staffRxCardIcon">Rx</div><div class="staffRxCardMain"><small>{{ request.id }} • {{ dateLabel(request.createdAt) }}</small><h3>{{ request.medication }}</h3><p>{{ request.fullName }} • {{ request.phone }}</p><span v-if="request.patientUsername">Кабинет: @{{ request.patientUsername }}</span></div><div class="staffRxCardStatus" :data-status="request.status">{{ request.status }}</div><strong>→</strong>
      </button>
    </div>

    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="selected" class="staffDetailOverlay staffRxOverlay" @click.self="closeRequest">
          <section class="staffRxReviewModal">
            <header><div><small>{{ selected.id }} • {{ dateLabel(selected.createdAt) }}</small><h2>Проверка рецептурной заявки</h2><p>{{ selected.medication }}</p></div><button type="button" @click="closeRequest">×</button></header>
            <div class="staffRxReviewBody">
              <section class="staffRxPatientInfo"><h3>Данные заявителя</h3><dl><div><dt>ФИО</dt><dd>{{ selected.fullName }}</dd></div><div><dt>Телефон</dt><dd>{{ selected.phone }}</dd></div><div><dt>Документ / паспорт</dt><dd>{{ selected.documentNumber || 'Не указан' }}</dd></div><div><dt>Кабинет пациента</dt><dd>{{ selected.patientUsername ? '@'+selected.patientUsername : 'Не использовался' }}</dd></div><div><dt>Дозировка / форма</dt><dd>{{ selected.dosage || 'Не указана' }}</dd></div><div><dt>Комментарий</dt><dd>{{ selected.comment || '—' }}</dd></div></dl></section>
              <section class="staffRxCardReview"><h3>Проверка медицинской карты</h3><label>Найти / привязать карту пациента<select v-model="draft.patientId"><option value="">Выберите карту пациента</option><option v-for="patient in state.patients" :key="patient.id" :value="patient.id">{{ patient.name }} — {{ patient.id }}</option></select></label>
                <div v-if="selectedPatient" class="staffRxMedicalCard"><div><b>{{ selectedPatient.name }}</b><span>{{ selectedPatient.status || 'Активен' }}</span></div><dl><div><dt>Дата рождения</dt><dd>{{ selectedPatient.dob || '—' }}</dd></div><div><dt>Группа крови</dt><dd>{{ selectedPatient.blood || '—' }}</dd></div><div><dt>Аллергии</dt><dd>{{ selectedPatient.allergies || 'Не указаны' }}</dd></div><div><dt>Хронические состояния</dt><dd>{{ selectedPatient.chronicConditions || 'Не указаны' }}</dd></div><div><dt>Текущие препараты</dt><dd>{{ selectedPatient.currentMedications || 'Не указаны' }}</dd></div><div><dt>Заметки карты</dt><dd>{{ selectedPatient.notes || '—' }}</dd></div></dl></div>
                <label>Статус проверки<select v-model="draft.cardStatus"><option>Не проверена</option><option>Проверена</option><option>Не найдена</option><option>Требует уточнения</option></select></label>
                <label>Оценка пациента / истории обращений<select v-model.number="draft.patientRating"><option :value="1">1 / 5 — требуется дополнительная проверка</option><option :value="2">2 / 5 — есть замечания</option><option :value="3">3 / 5 — стандартная история</option><option :value="4">4 / 5 — положительная история</option><option :value="5">5 / 5 — без замечаний</option></select></label>
                <label>Сводка проверки карты<textarea v-model="draft.cardSummary" rows="3" placeholder="Что проверено: идентификация, история назначений, аллергии и противопоказания…"/></label>
                <label>Внутренняя заметка сотрудника<textarea v-model="draft.staffNote" rows="3" placeholder="Комментарий для внутреннего использования"/></label>
              </section>
            </div>
            <div class="staffRxApprovalNotice" :data-ready="canApprove"><span>{{ canApprove ? '✓' : '!' }}</span><div><b>{{ canApprove ? 'Проверка пройдена' : 'Одобрение пока заблокировано' }}</b><p>{{ canApprove ? 'Карта привязана, проверка подтверждена и оценка выставлена.' : 'Для одобрения выберите медицинскую карту, установите статус «Проверена» и укажите оценку пациента.' }}</p></div></div>
            <footer><button class="staffSecondary" type="button" @click="closeRequest">Закрыть</button><button class="staffSecondary" type="button" :disabled="saving" @click="saveReview('В проверке')">Сохранить проверку</button><button class="staffDanger" type="button" :disabled="saving" @click="saveReview('Отклонена')">Отклонить</button><button class="staffPrimary" type="button" :disabled="saving || !canApprove" @click="saveReview('Одобрена')">{{ saving ? 'Сохраняем…' : 'Одобрить рецепт' }}</button></footer>
          </section>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>
