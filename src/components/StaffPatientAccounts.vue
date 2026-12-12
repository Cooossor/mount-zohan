<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast'])
const {
  state,
  patientById,
  patientAccountById,
  linkPatientAccount,
  unlinkPatientAccount,
  balanceRequestsForAccount,
  balanceTransactionsForAccount,
  adjustPatientBalance,
  resolveBalanceRequest,
  updatePatientAccount,
} = useClinicStore()

const search = ref('')
const selectedId = ref('')
const filter = ref('all')
const adjustment = reactive({ amount: 500, reason: '' })
const linkPatientId = ref('')

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return state.patientAccounts.filter((account) => {
    const patient = account.patientId ? patientById(account.patientId) : null
    const text = `${account.username} ${account.fullName} ${account.phone} ${account.discord} ${patient?.name || ''}`.toLowerCase()
    const filterOk =
      filter.value === 'all'
      || (filter.value === 'linked' && account.patientId)
      || (filter.value === 'unlinked' && !account.patientId)
      || (filter.value === 'blocked' && account.status === 'Заблокирован')
    return filterOk && (!q || text.includes(q))
  })
})

const selected = computed(() =>
  patientAccountById(selectedId.value)
  || filtered.value[0]
  || null,
)

const selectedPatient = computed(() =>
  selected.value?.patientId ? patientById(selected.value.patientId) : null,
)

const requests = computed(() =>
  selected.value ? balanceRequestsForAccount(selected.value.id) : [],
)

const transactions = computed(() =>
  selected.value ? balanceTransactionsForAccount(selected.value.id) : [],
)

const pendingRequests = computed(() => state.balanceRequests.filter((item) => item.status === 'Ожидает'))

watch(filtered, (items) => {
  if (!items.length) {
    selectedId.value = ''
    linkPatientId.value = ''
    return
  }
  if (!items.some((item) => item.id === selectedId.value)) {
    selectAccount(items[0])
  }
}, { immediate:true })

function money(value) {
  return new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' }).format(Number(value || 0))
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString('ru-RU') : '—'
}

function actor() {
  return localStorage.getItem('pillbox_staff_actor_v1') || 'Сотрудник'
}

function selectAccount(account) {
  selectedId.value = account.id
  linkPatientId.value = account.patientId || ''
  adjustment.amount = 500
  adjustment.reason = ''
}

function applyAdjustment(direction) {
  if (!selected.value) return
  const amount = Math.abs(Number(adjustment.amount || 0))
  if (!Number.isFinite(amount) || amount <= 0) {
    emit('toast', 'Укажите корректную сумму')
    return
  }
  if (!adjustment.reason.trim()) {
    emit('toast', 'Укажите причину изменения баланса')
    return
  }

  const delta = direction === 'credit' ? amount : -amount
  const action = direction === 'credit' ? 'зачислить' : 'списать'
  if (!window.confirm(`${action === 'зачислить' ? 'Зачислить' : 'Списать'} ${money(amount)} для @${selected.value.username}?`)) return

  adjustPatientBalance(selected.value.id, delta, adjustment.reason, actor())
  adjustment.reason = ''
  emit('toast', 'Баланс пациента обновлён')
}

function resolve(request, status) {
  const label = status === 'Одобрено' ? 'одобрить' : 'отклонить'
  if (!window.confirm(`${label === 'одобрить' ? 'Одобрить' : 'Отклонить'} запрос на ${money(request.amount)}?`)) return
  resolveBalanceRequest(request.id, status, actor())
  emit('toast', status === 'Одобрено' ? 'Пополнение зачислено' : 'Запрос отклонён')
}

function applyLink() {
  if (!selected.value) return
  if (!linkPatientId.value) {
    if (selected.value.patientId && window.confirm('Отвязать кабинет от медицинской карты?')) {
      unlinkPatientAccount(selected.value.id, actor())
      emit('toast', 'Кабинет отвязан от карты')
    }
    return
  }

  const patient = patientById(linkPatientId.value)
  if (!patient) return
  const existing = state.patientAccounts.find((account) => account.patientId === patient.id && account.id !== selected.value.id)
  if (existing && !window.confirm(`Карта уже связана с @${existing.username}. Перенести связь на @${selected.value.username}?`)) return

  linkPatientAccount(selected.value.id, patient.id, actor())
  emit('toast', `Кабинет привязан к карте ${patient.name}`)
}

function toggleBlock() {
  if (!selected.value) return
  const next = selected.value.status === 'Заблокирован' ? 'Активен' : 'Заблокирован'
  if (!window.confirm(`${next === 'Заблокирован' ? 'Заблокировать' : 'Разблокировать'} кабинет @${selected.value.username}?`)) return
  updatePatientAccount(selected.value.id, { status: next }, actor())
  emit('toast', `Статус кабинета: ${next}`)
}
</script>

<template>
  <section class="staffPage active patientAccountsAdminPage">
    <div class="registryTitleRow">
      <div>
        <span class="staffEyebrow">PATIENT ACCOUNTS & BALANCE</span>
        <h2>Кабинеты и баланс</h2>
        <p>Связь кабинетов с медицинскими картами, запросы на пополнение и ручные финансовые корректировки.</p>
      </div>
      <div class="registryCounters">
        <span>Кабинетов <b>{{ state.patientAccounts.length }}</b></span>
        <span>Привязано <b>{{ state.patientAccounts.filter(a=>a.patientId).length }}</b></span>
        <span>Ожидают пополнения <b>{{ pendingRequests.length }}</b></span>
      </div>
    </div>

    <div class="patientAccountsToolbar">
      <label class="registrySearch">
        <span>⌕</span>
        <input v-model="search" placeholder="Логин, ФИО, телефон, Discord или пациент" />
      </label>
      <select v-model="filter">
        <option value="all">Все кабинеты</option>
        <option value="linked">Привязанные</option>
        <option value="unlinked">Без карты</option>
        <option value="blocked">Заблокированные</option>
      </select>
    </div>

    <div class="patientAccountsAdminLayout">
      <aside class="patientAccountsList">
        <button
          v-for="account in filtered"
          :key="account.id"
          :class="{active:selected?.id===account.id,blocked:account.status==='Заблокирован'}"
          @click="selectAccount(account)"
        >
          <span class="patientAccountAvatar">{{ account.fullName?.charAt(0)?.toUpperCase() || 'P' }}</span>
          <div>
            <b>{{ account.fullName || account.username }}</b>
            <small>@{{ account.username }}</small>
            <p>{{ account.patientId ? patientById(account.patientId)?.name || account.patientId : 'Медицинская карта не привязана' }}</p>
          </div>
          <strong>{{ money(account.balance) }}</strong>
        </button>
        <div v-if="!filtered.length" class="registryEmpty">Кабинетов не найдено.</div>
      </aside>

      <main v-if="selected" class="patientAccountAdminMain">
        <section class="patientAccountAdminHero">
          <div class="patientAccountHeroIdentity">
            <span>{{ selected.fullName?.charAt(0)?.toUpperCase() || 'P' }}</span>
            <div>
              <small>{{ selected.id }}</small>
              <h3>{{ selected.fullName || selected.username }}</h3>
              <p>@{{ selected.username }} • {{ selected.status }}</p>
            </div>
          </div>
          <div class="patientAccountHeroBalance">
            <small>ТЕКУЩИЙ БАЛАНС</small>
            <b>{{ money(selected.balance) }}</b>
            <span>Последний вход: {{ formatDateTime(selected.lastLoginAt) }}</span>
          </div>
        </section>

        <div class="patientAccountAdminGrid">
          <section class="staffPanel patientAccountLinkPanel">
            <div class="staffPanelHead">
              <div><small>МЕДИЦИНСКАЯ КАРТА</small><h3>Связь с пациентом</h3></div>
            </div>
            <div v-if="selectedPatient" class="linkedPatientCard">
              <span>{{ selectedPatient.name?.charAt(0) }}</span>
              <div><b>{{ selectedPatient.name }}</b><small>{{ selectedPatient.id }} • {{ selectedPatient.phone || 'телефон не указан' }}</small></div>
            </div>
            <label>
              Привязать медицинскую карту
              <select v-model="linkPatientId">
                <option value="">Без медицинской карты</option>
                <option v-for="patient in state.patients" :key="patient.id" :value="patient.id">{{ patient.name }} — {{ patient.id }}</option>
              </select>
            </label>
            <div class="patientAccountLinkActions">
              <button class="staffPrimary" @click="applyLink">Сохранить связь</button>
              <button class="staffSecondary" @click="toggleBlock">{{ selected.status === 'Заблокирован' ? 'Разблокировать' : 'Заблокировать кабинет' }}</button>
            </div>
          </section>

          <section class="staffPanel patientBalanceControl">
            <div class="staffPanelHead">
              <div><small>STAFF ONLY</small><h3>Изменить баланс</h3><p>Пациент не имеет доступа к этой операции.</p></div>
            </div>
            <label>Сумма, $<input v-model.number="adjustment.amount" type="number" min="0.01" step="0.01" /></label>
            <label>Причина<textarea v-model="adjustment.reason" rows="3" placeholder="Обязательное основание корректировки"></textarea></label>
            <div class="patientBalanceButtons">
              <button class="credit" @click="applyAdjustment('credit')">＋ Зачислить</button>
              <button class="debit" @click="applyAdjustment('debit')">− Списать</button>
            </div>
          </section>
        </div>

        <section class="staffPanel patientTopupRequestsAdmin">
          <div class="staffPanelHead">
            <div><small>ЗАПРОСЫ ПАЦИЕНТА</small><h3>Пополнение баланса</h3></div>
          </div>
          <div v-if="requests.length" class="patientTopupAdminList">
            <article v-for="request in requests" :key="request.id">
              <div>
                <b>{{ money(request.amount) }}</b>
                <small>{{ formatDateTime(request.createdAt) }}</small>
                <p>{{ request.note || 'Без комментария' }}</p>
              </div>
              <span :data-status="request.status">{{ request.status }}</span>
              <div v-if="request.status==='Ожидает'" class="patientTopupAdminActions">
                <button class="approve" @click="resolve(request,'Одобрено')">Одобрить</button>
                <button class="reject" @click="resolve(request,'Отклонено')">Отклонить</button>
              </div>
              <small v-else>{{ request.actor || '—' }} • {{ formatDateTime(request.resolvedAt) }}</small>
            </article>
          </div>
          <div v-else class="registryEmpty">Запросов на пополнение нет.</div>
        </section>

        <section class="staffPanel patientBalanceHistoryAdmin">
          <div class="staffPanelHead">
            <div><small>АУДИТ</small><h3>История баланса</h3></div>
          </div>
          <div v-if="transactions.length" class="patientBalanceAdminTable">
            <div class="patientBalanceAdminRow head"><span>Дата</span><span>Операция</span><span>Основание</span><span>Сотрудник</span><span>Баланс после</span></div>
            <div v-for="transaction in transactions" :key="transaction.id" class="patientBalanceAdminRow">
              <span>{{ formatDateTime(transaction.createdAt) }}</span>
              <b :class="{credit:transaction.amount>0,debit:transaction.amount<0}">{{ transaction.amount > 0 ? '+' : '' }}{{ money(transaction.amount) }}</b>
              <p>{{ transaction.reason }}</p>
              <span>{{ transaction.actor }}</span>
              <strong>{{ money(transaction.after) }}</strong>
            </div>
          </div>
          <div v-else class="registryEmpty">Операций с балансом пока нет.</div>
        </section>
      </main>

      <div v-else class="staffPanel registryEmpty">Выберите кабинет пациента.</div>
    </div>
  </section>
</template>
