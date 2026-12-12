<script setup>
import { computed, reactive, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
import { usePatientAuth } from '../composables/usePatientAuth'
import { serviceGroups } from '../data/services'
import { createPrescriptionRequest } from '../composables/usePrescriptionRequests'

const emit = defineEmits(['toast', 'navigate'])

const {
  state,
  portalItemsForAccount,
  balanceRequestsForAccount,
  balanceTransactionsForAccount,
  requestBalanceTopUp,
  markPatientPortalItemRead,
  updatePatientAccount,
  patientById,
} = useClinicStore()

const {
  currentAccount,
  isAuthenticated,
  register,
  login,
  logout,
  changePassword,
} = usePatientAuth()

const mode = ref('login')
const tab = ref('home')
const authBusy = ref(false)
const authError = ref('')
const selectedItemId = ref('')
const topupOpen = ref(false)

const loginForm = reactive({ username: '', password: '' })
const registerForm = reactive({
  fullName: '',
  dob: '',
  phone: '',
  discord: '',
  username: '',
  password: '',
  passwordConfirm: '',
  inviteCode: '',
})
const topupForm = reactive({ amount: 500, note: '' })
const profileForm = reactive({ phone: '', discord: '' })
const passwordForm = reactive({ current: '', next: '', confirm: '' })
const prescriptionForm = reactive({ medication: '', phone: '', documentNumber: '', dosage: '', comment: '' })
const prescriptionBusy = ref(false)
const prescriptionMessage = ref('')

const account = computed(() => currentAccount.value)
const patient = computed(() => account.value?.patientId ? patientById(account.value.patientId) : null)
const portalItems = computed(() => account.value ? portalItemsForAccount(account.value.id) : [])
const unreadCount = computed(() => portalItems.value.filter((item) => !item.readAt).length)
const selectedItem = computed(() => portalItems.value.find((item) => item.id === selectedItemId.value) || null)
const balanceRequests = computed(() => account.value ? balanceRequestsForAccount(account.value.id) : [])
const transactions = computed(() => account.value ? balanceTransactionsForAccount(account.value.id) : [])
const pendingTopups = computed(() => balanceRequests.value.filter((item) => item.status === 'Ожидает'))
const activePrescriptions = computed(() =>
  portalItems.value.filter((item) =>
    item.type === 'prescription'
    && (!item.content?.expiresAt || new Date(item.content.expiresAt).getTime() > Date.now()),
  ),
)
const visits = computed(() => portalItems.value.filter((item) => item.type === 'visit'))
const documents = computed(() => portalItems.value.filter((item) => ['research','epicrisis','receipt','notice'].includes(item.type)))

const typeMeta = {
  prescription: { icon: 'Rx', label: 'Рецепт', tone: 'red' },
  visit: { icon: 'V', label: 'Визит', tone: 'blue' },
  research: { icon: 'D', label: 'Обследование', tone: 'green' },
  epicrisis: { icon: 'E', label: 'Эпикриз', tone: 'purple' },
  receipt: { icon: '$', label: 'Чек', tone: 'gray' },
  notice: { icon: 'i', label: 'Сообщение', tone: 'gray' },
}

function money(value) {
  return new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' }).format(Number(value || 0))
}

function formatDate(value) {
  if (!value) return '—'
  const raw = String(value)
  const date = raw.length <= 10 ? new Date(`${raw}T12:00:00`) : new Date(raw)
  return Number.isNaN(date.getTime()) ? raw : date.toLocaleDateString('ru-RU')
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('ru-RU', {
    day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit',
  })
}

async function submitLogin() {
  authError.value = ''
  authBusy.value = true
  const result = await login(loginForm.username, loginForm.password)
  authBusy.value = false
  if (result.error) {
    authError.value = result.error
    return
  }
  syncProfile()
  tab.value = 'home'
  emit('toast', 'Вход в кабинет выполнен')
}

async function submitRegister() {
  authError.value = ''
  if (registerForm.password !== registerForm.passwordConfirm) {
    authError.value = 'Пароли не совпадают.'
    return
  }

  authBusy.value = true
  const result = await register(registerForm)
  authBusy.value = false
  if (result.error) {
    authError.value = result.error
    return
  }

  syncProfile()
  tab.value = 'home'
  emit('toast', result.account.patientId ? 'Кабинет создан и связан с медицинской картой' : 'Кабинет создан')
}

function doLogout() {
  logout()
  mode.value = 'login'
  tab.value = 'home'
  selectedItemId.value = ''
  emit('toast', 'Вы вышли из личного кабинета')
}

function syncProfile() {
  profileForm.phone = account.value?.phone || ''
  profileForm.discord = account.value?.discord || ''
}

function switchTab(next) {
  tab.value = next
  selectedItemId.value = ''
  prescriptionMessage.value = ''
  if (next === 'profile') syncProfile()
  if (next === 'prescriptionRequest') prescriptionForm.phone = account.value?.phone || ''
}

function openItem(item) {
  selectedItemId.value = item.id
  if (!item.readAt && account.value) markPatientPortalItemRead(item.id, account.value.id)
}

function closeItem() {
  selectedItemId.value = ''
}

function submitTopup() {
  if (!account.value) return
  const amount = Number(topupForm.amount || 0)
  if (!Number.isFinite(amount) || amount <= 0) {
    emit('toast', 'Укажите сумму больше нуля')
    return
  }

  requestBalanceTopUp(account.value.id, amount, topupForm.note)
  Object.assign(topupForm, { amount: 500, note: '' })
  topupOpen.value = false
  emit('toast', 'Запрос на пополнение отправлен сотрудникам')
}

function saveProfile() {
  if (!account.value) return
  updatePatientAccount(account.value.id, {
    phone: profileForm.phone,
    discord: profileForm.discord,
  })
  emit('toast', 'Контактные данные обновлены')
}

async function submitPassword() {
  if (passwordForm.next !== passwordForm.confirm) {
    emit('toast', 'Новые пароли не совпадают')
    return
  }

  const result = await changePassword(passwordForm.current, passwordForm.next)
  if (result.error) {
    emit('toast', result.error)
    return
  }

  Object.assign(passwordForm, { current:'', next:'', confirm:'' })
  emit('toast', 'Пароль изменён')
}


async function submitPrescriptionRequest() {
  if (!account.value) return
  prescriptionMessage.value = ''
  if (!prescriptionForm.medication.trim()) {
    prescriptionMessage.value = 'Укажите название препарата.'
    return
  }
  if (String(prescriptionForm.phone || account.value.phone || '').trim().length < 5) {
    prescriptionMessage.value = 'Укажите актуальный номер телефона.'
    return
  }
  prescriptionBusy.value = true
  try {
    const result = await createPrescriptionRequest({
      fullName: account.value.fullName || account.value.username,
      phone: prescriptionForm.phone || account.value.phone,
      documentNumber: prescriptionForm.documentNumber,
      patientUsername: account.value.username,
      patientAccountId: account.value.id,
      patientId: account.value.patientId || '',
      medication: prescriptionForm.medication,
      dosage: prescriptionForm.dosage,
      comment: prescriptionForm.comment,
      source: 'patient-portal',
    })
    prescriptionMessage.value = `${result.request.id}: заявка отправлена. Сначала сотрудник проверит медицинскую карту.`
    Object.assign(prescriptionForm, { medication: '', documentNumber: '', dosage: '', comment: '', phone: account.value.phone || '' })
    emit('toast', 'Заявка на рецепт отправлена на проверку')
  } catch (error) {
    prescriptionMessage.value = error.message
  } finally {
    prescriptionBusy.value = false
  }
}

function itemMeta(item) {
  return typeMeta[item.type] || typeMeta.notice
}
</script>

<template>
  <section class="patientPortalPage">
    <template v-if="!isAuthenticated">
      <div class="patientAuthHero">
        <div class="shell patientAuthHeroInner">
          <div>
            <span class="kicker">MOUNT ZONAH PATIENT PORTAL</span>
            <h1>Личный кабинет пациента</h1>
            <p>Записи из медицинской карты, рецепты, визиты, результаты и баланс — в одном персональном разделе сайта.</p>
          </div>
          <div class="patientAuthHeroCards">
            <span><b>01</b>Создайте кабинет</span>
            <span><b>02</b>Свяжите его с картой</span>
            <span><b>03</b>Получайте документы</span>
          </div>
        </div>
      </div>

      <div class="shell patientAuthLayout">
        <section class="patientAuthCard">
          <div class="patientAuthSwitch">
            <button :class="{active:mode==='login'}" type="button" @click="mode='login';authError=''">Вход</button>
            <button :class="{active:mode==='register'}" type="button" @click="mode='register';authError=''">Регистрация</button>
          </div>

          <form v-if="mode==='login'" class="patientAuthForm" @submit.prevent="submitLogin">
            <div class="patientAuthTitle">
              <span>ДОБРО ПОЖАЛОВАТЬ</span>
              <h2>Войти в кабинет</h2>
              <p>Используйте логин и пароль, которые указали при регистрации.</p>
            </div>
            <label>Логин<input v-model="loginForm.username" autocomplete="username" required placeholder="patient.name" /></label>
            <label>Пароль<input v-model="loginForm.password" type="password" autocomplete="current-password" required placeholder="••••••••" /></label>
            <div v-if="authError" class="patientAuthError">{{ authError }}</div>
            <button class="patientAuthPrimary" :disabled="authBusy">{{ authBusy ? 'Проверка…' : 'Войти' }}</button>
            <button class="patientAuthLink" type="button" @click="mode='register';authError=''">Нет кабинета? Зарегистрироваться</button>
          </form>

          <form v-else class="patientAuthForm patientRegisterForm" @submit.prevent="submitRegister">
            <div class="patientAuthTitle">
              <span>НОВЫЙ КАБИНЕТ</span>
              <h2>Регистрация пациента</h2>
              <p>Если врач выдал код приглашения, укажите его — кабинет сразу привяжется к вашей медицинской карте.</p>
            </div>
            <div class="patientAuthGrid">
              <label class="wide">ФИО<input v-model="registerForm.fullName" required /></label>
              <label>Дата рождения<input v-model="registerForm.dob" type="date" /></label>
              <label>Телефон<input v-model="registerForm.phone" /></label>
              <label>Discord<input v-model="registerForm.discord" /></label>
              <label>Логин<input v-model="registerForm.username" autocomplete="username" required /></label>
              <label>Пароль<input v-model="registerForm.password" type="password" autocomplete="new-password" required /></label>
              <label>Повторите пароль<input v-model="registerForm.passwordConfirm" type="password" autocomplete="new-password" required /></label>
              <label class="wide patientInviteField">
                Код приглашения
                <input v-model="registerForm.inviteCode" placeholder="PBX-XXXXXXX — необязательно" />
                <small>Без кода кабинет будет создан без медицинской карты. Сотрудник сможет привязать его позднее.</small>
              </label>
            </div>
            <div v-if="authError" class="patientAuthError">{{ authError }}</div>
            <button class="patientAuthPrimary" :disabled="authBusy">{{ authBusy ? 'Создание…' : 'Создать кабинет' }}</button>
          </form>
        </section>

        <aside class="patientAuthInfo">
          <span class="kicker">ЧТО БУДЕТ В КАБИНЕТЕ</span>
          <h2>Только то, что клиника отправила вам</h2>
          <div class="patientAuthBenefits">
            <article><span>Rx</span><div><b>Рецепты</b><p>Активные назначения, дозировка, инструкции и срок действия.</p></div></article>
            <article><span>V</span><div><b>Визиты</b><p>Сводки визитов, диагнозы и назначения, опубликованные врачом.</p></div></article>
            <article><span>D</span><div><b>Обследования</b><p>Результаты исследований и документы, отправленные в кабинет.</p></div></article>
            <article><span>$</span><div><b>Баланс</b><p>Запросы на пополнение и история операций. Баланс изменяют только сотрудники.</p></div></article>
          </div>
        </aside>
      </div>
    </template>

    <template v-else>
      <div class="patientPortalShell">
        <aside class="patientPortalSidebar">
          <div class="patientPortalBrand">
            <span>✚</span>
            <div><b>Mount Zonah</b><small>PATIENT PORTAL</small></div>
          </div>

          <div class="patientPortalIdentity">
            <span>{{ account?.fullName?.charAt(0)?.toUpperCase() || 'P' }}</span>
            <div><b>{{ account?.fullName || account?.username }}</b><small>@{{ account?.username }}</small></div>
          </div>

          <nav>
            <button :class="{active:tab==='home'}" @click="switchTab('home')"><span>⌂</span>Обзор <b v-if="unreadCount">{{ unreadCount }}</b></button>
            <button :class="{active:tab==='medical'}" @click="switchTab('medical')"><span>✚</span>Мои документы</button>
            <button :class="{active:tab==='wallet'}" @click="switchTab('wallet')"><span>$</span>Баланс</button>
            <button :class="{active:tab==='services'}" @click="switchTab('services')"><span>₡</span>Услуги и цены</button>
            <button :class="{active:tab==='prescriptionRequest'}" @click="switchTab('prescriptionRequest')"><span>Rx</span>Запрос рецепта</button>
            <button :class="{active:tab==='profile'}" @click="switchTab('profile')"><span>♙</span>Профиль</button>
          </nav>

          <div class="patientPortalSideFoot">
            <button @click="$emit('navigate','appointment')">＋ Записаться на приём</button>
            <button class="logout" @click="doLogout">Выйти</button>
          </div>
        </aside>

        <main class="patientPortalMain">
          <header class="patientPortalTop">
            <div>
              <span class="kicker">{{ tab === 'home' ? 'PATIENT OVERVIEW' : tab === 'medical' ? 'MEDICAL RECORDS' : tab === 'wallet' ? 'PATIENT BALANCE' : tab === 'services' ? 'CLINIC PRICE LIST' : tab === 'prescriptionRequest' ? 'PRESCRIPTION REQUEST' : 'ACCOUNT SETTINGS' }}</span>
              <h1>{{ tab === 'home' ? 'Мой кабинет' : tab === 'medical' ? 'Документы и назначения' : tab === 'wallet' ? 'Баланс и пополнения' : tab === 'services' ? 'Услуги и цены' : tab === 'prescriptionRequest' ? 'Запрос рецепта' : 'Профиль' }}</h1>
            </div>
            <div class="patientPortalTopBalance">
              <small>БАЛАНС</small>
              <b>{{ money(account?.balance) }}</b>
            </div>
          </header>

          <section v-if="tab==='home'" class="patientPortalDashboard">
            <div v-if="!patient" class="patientPortalLinkNotice">
              <span>!</span>
              <div>
                <b>Кабинет пока не связан с медицинской картой</b>
                <p>Покажите сотруднику логин <strong>@{{ account?.username }}</strong> или получите у врача код приглашения для нового кабинета.</p>
              </div>
            </div>

            <div class="patientPortalMetrics">
              <article><span>Rx</span><div><small>АКТИВНЫЕ РЕЦЕПТЫ</small><b>{{ activePrescriptions.length }}</b></div></article>
              <article><span>V</span><div><small>ВИЗИТЫ В КАБИНЕТЕ</small><b>{{ visits.length }}</b></div></article>
              <article><span>D</span><div><small>ДОКУМЕНТЫ</small><b>{{ documents.length }}</b></div></article>
              <article><span>$</span><div><small>ЗАПРОСЫ ПОПОЛНЕНИЯ</small><b>{{ pendingTopups.length }}</b></div></article>
            </div>

            <div class="patientPortalDashboardGrid">
              <section class="patientPortalPanel">
                <header><div><small>НОВОЕ</small><h2>Последние документы</h2></div><button @click="switchTab('medical')">Все →</button></header>
                <div v-if="portalItems.length" class="patientPortalFeed">
                  <button v-for="item in portalItems.slice(0,6)" :key="item.id" @click="openItem(item)">
                    <span class="portalItemIcon" :data-tone="itemMeta(item).tone">{{ itemMeta(item).icon }}</span>
                    <div><b>{{ item.title }}</b><small>{{ itemMeta(item).label }} • {{ formatDateTime(item.createdAt) }}</small></div>
                    <i v-if="!item.readAt"></i><strong>→</strong>
                  </button>
                </div>
                <div v-else class="patientPortalEmpty">Врач пока ничего не отправлял в кабинет.</div>
              </section>

              <section class="patientPortalPanel patientPortalPatientCard">
                <header><div><small>МЕДИЦИНСКАЯ КАРТА</small><h2>Связь с клиникой</h2></div></header>
                <template v-if="patient">
                  <div class="patientPortalPatientName"><span>{{ patient.name?.charAt(0) }}</span><div><b>{{ patient.name }}</b><small>{{ patient.id }}</small></div></div>
                  <dl>
                    <div><dt>Дата рождения</dt><dd>{{ formatDate(patient.dob) }}</dd></div>
                    <div><dt>Группа крови</dt><dd>{{ patient.blood || '—' }}</dd></div>
                    <div><dt>Закреплённый врач</dt><dd>{{ patient.attendingPhysician || '—' }}</dd></div>
                    <div><dt>Статус карты</dt><dd>{{ patient.status || 'Активен' }}</dd></div>
                  </dl>
                </template>
                <div v-else class="patientPortalEmpty">Медицинская карта ещё не привязана.</div>
              </section>
            </div>
          </section>

          <section v-else-if="tab==='medical'" class="patientPortalMedical">
            <div class="patientPortalMedicalHeader">
              <p>Здесь отображаются только записи, которые врач или сотрудник клиники отправил в ваш кабинет.</p>
              <span>Непрочитано: <b>{{ unreadCount }}</b></span>
            </div>

            <div v-if="portalItems.length" class="patientPortalDocumentGrid">
              <button v-for="item in portalItems" :key="item.id" @click="openItem(item)">
                <div class="portalDocumentTop">
                  <span class="portalItemIcon" :data-tone="itemMeta(item).tone">{{ itemMeta(item).icon }}</span>
                  <span>{{ itemMeta(item).label }}</span>
                  <i v-if="!item.readAt">NEW</i>
                </div>
                <h3>{{ item.title }}</h3>
                <p>{{ item.subtitle || item.content?.summary || 'Документ из медицинской карты' }}</p>
                <footer><small>{{ formatDateTime(item.createdAt) }}</small><b>Открыть →</b></footer>
              </button>
            </div>
            <div v-else class="patientPortalEmpty large">Документов в кабинете пока нет.</div>
          </section>

          <section v-else-if="tab==='services'" class="patientPortalServicesPage">
            <div class="patientPortalMedicalHeader"><p>Официальный прейскурант Mount Zonah Medical Center.</p><span>Все суммы указаны в <b>USD</b></span></div>
            <section v-for="group in serviceGroups" :key="group.id" class="patientPortalPanel patientPortalPriceGroup">
              <header><div><small>{{ group.id.toUpperCase() }}</small><h2>{{ group.name }}</h2></div></header>
              <div class="patientPortalPriceRows"><article v-for="row in group.rows" :key="row.code"><span class="patientPriceCode">{{ row.code }}</span><div><b>{{ row.name }}</b><small v-if="row.info">{{ row.info }}</small></div><strong>{{ row.priceLabel }}</strong></article></div>
            </section>
          </section>

          <section v-else-if="tab==='prescriptionRequest'" class="patientPortalPrescriptionPage">
            <div class="patientPortalPanel patientPrescriptionRequestPanel">
              <header><div><small>PHARMACY • MEDICAL REVIEW</small><h2>Запросить рецептурный препарат</h2><p>Заявка поступит сотрудникам. До проверки медицинской карты рецепт не одобряется и не выдаётся.</p></div></header>
              <form class="patientPrescriptionRequestForm" @submit.prevent="submitPrescriptionRequest">
                <div class="patientPrescriptionIdentity"><span>{{ account?.fullName?.charAt(0)?.toUpperCase() || 'P' }}</span><div><b>{{ account?.fullName }}</b><small>Кабинет @{{ account?.username }} • {{ patient ? `Карта ${patient.id}` : 'Карта не привязана' }}</small></div></div>
                <label>Название препарата<input v-model="prescriptionForm.medication" required placeholder="Введите название препарата"/></label>
                <div class="patientPrescriptionFormTwo"><label>Телефон для связи<input v-model="prescriptionForm.phone" type="tel" required placeholder="Номер телефона"/></label><label>Номер документа / паспорта <small>(если карта не привязана)</small><input v-model="prescriptionForm.documentNumber" placeholder="Необязательно при привязанной карте"/></label></div>
                <label>Дозировка / форма препарата<input v-model="prescriptionForm.dosage" placeholder="Если известно"/></label>
                <label>Комментарий<textarea v-model="prescriptionForm.comment" rows="4" placeholder="Дополнительная информация для сотрудника"></textarea></label>
                <div class="patientPrescriptionWarning">Отправка заявки не является назначением врача. Сотрудник должен сверить личность, медицинскую карту, историю назначений и противопоказания.</div>
                <p v-if="prescriptionMessage" class="patientPrescriptionMessage">{{ prescriptionMessage }}</p>
                <button class="patientAuthPrimary" :disabled="prescriptionBusy">{{ prescriptionBusy ? 'Отправляем…' : 'Отправить на проверку' }}</button>
              </form>
            </div>
          </section>

          <section v-else-if="tab==='wallet'" class="patientWalletPage">
            <div class="patientWalletHero">
              <div><small>ДОСТУПНЫЙ БАЛАНС</small><h2>{{ money(account?.balance) }}</h2><p>Баланс изменяется только сотрудниками клиники после подтверждения запроса или ручной корректировки.</p></div>
              <button @click="topupOpen=true">＋ Запросить пополнение</button>
            </div>

            <div class="patientWalletGrid">
              <section class="patientPortalPanel">
                <header><div><small>ЗАПРОСЫ</small><h2>Пополнения</h2></div></header>
                <div v-if="balanceRequests.length" class="patientBalanceRequestList">
                  <article v-for="request in balanceRequests" :key="request.id">
                    <div><b>{{ money(request.amount) }}</b><small>{{ formatDateTime(request.createdAt) }}</small></div>
                    <span :data-status="request.status">{{ request.status }}</span>
                    <p>{{ request.note || 'Без комментария' }}</p>
                  </article>
                </div>
                <div v-else class="patientPortalEmpty">Запросов на пополнение пока нет.</div>
              </section>

              <section class="patientPortalPanel">
                <header><div><small>ИСТОРИЯ</small><h2>Операции с балансом</h2></div></header>
                <div v-if="transactions.length" class="patientBalanceTransactions">
                  <article v-for="transaction in transactions" :key="transaction.id">
                    <span :class="{credit:transaction.amount>0,debit:transaction.amount<0}">
                      {{ transaction.amount > 0 ? '+' : '' }}{{ money(transaction.amount) }}
                    </span>
                    <div><b>{{ transaction.reason }}</b><small>{{ formatDateTime(transaction.createdAt) }} • {{ transaction.actor }}</small></div>
                    <strong>{{ money(transaction.after) }}</strong>
                  </article>
                </div>
                <div v-else class="patientPortalEmpty">Операций пока нет.</div>
              </section>
            </div>
          </section>

          <section v-else class="patientProfilePage">
            <div class="patientProfileGrid">
              <form class="patientPortalPanel patientProfileForm" @submit.prevent="saveProfile">
                <header><div><small>КОНТАКТЫ</small><h2>Данные кабинета</h2></div></header>
                <label>ФИО<input :value="account?.fullName" disabled /></label>
                <label>Логин<input :value="account?.username" disabled /></label>
                <label>Телефон<input v-model="profileForm.phone" /></label>
                <label>Discord<input v-model="profileForm.discord" /></label>
                <button class="patientAuthPrimary">Сохранить данные</button>
              </form>

              <form class="patientPortalPanel patientProfileForm" @submit.prevent="submitPassword">
                <header><div><small>БЕЗОПАСНОСТЬ</small><h2>Изменить пароль</h2></div></header>
                <label>Текущий пароль<input v-model="passwordForm.current" type="password" required /></label>
                <label>Новый пароль<input v-model="passwordForm.next" type="password" required /></label>
                <label>Повторите новый пароль<input v-model="passwordForm.confirm" type="password" required /></label>
                <button class="patientAuthPrimary">Изменить пароль</button>
              </form>
            </div>
          </section>
        </main>
      </div>

      <Teleport to="body">
        <Transition name="modal-fade">
          <div v-if="selectedItem" class="patientPortalModalOverlay">
            <section class="patientPortalDocumentModal">
              <header>
                <div><span>{{ itemMeta(selectedItem).label }}</span><h2>{{ selectedItem.title }}</h2><small>{{ formatDateTime(selectedItem.createdAt) }} • {{ selectedItem.author }}</small></div>
                <button @click="closeItem">×</button>
              </header>

              <div class="patientPortalDocumentBody">
                <p v-if="selectedItem.subtitle" class="portalDocumentLead">{{ selectedItem.subtitle }}</p>

                <template v-if="selectedItem.type==='prescription'">
                  <div class="portalMedicalDetails">
                    <div><span>Врач</span><b>{{ selectedItem.content?.prescriber || '—' }}</b></div>
                    <div><span>Дозировка</span><b>{{ selectedItem.content?.dosage || '—' }}</b></div>
                    <div><span>Начало</span><b>{{ formatDateTime(selectedItem.content?.startAt) }}</b></div>
                    <div><span>Активен до</span><b>{{ formatDateTime(selectedItem.content?.expiresAt) }}</b></div>
                  </div>
                  <section v-if="selectedItem.content?.instructions"><small>ИНСТРУКЦИЯ</small><p>{{ selectedItem.content.instructions }}</p></section>
                  <section><small>НАЗНАЧЕНИЕ</small><p>{{ selectedItem.content?.text || '—' }}</p></section>
                </template>

                <template v-else-if="selectedItem.type==='visit'">
                  <div class="portalMedicalDetails">
                    <div><span>Дата</span><b>{{ formatDate(selectedItem.content?.date) }}</b></div>
                    <div><span>Время</span><b>{{ selectedItem.content?.time || '—' }}</b></div>
                    <div><span>Тип приёма</span><b>{{ selectedItem.content?.visitType || '—' }}</b></div>
                    <div><span>Отделение</span><b>{{ selectedItem.content?.department || '—' }}</b></div>
                    <div><span>Специалист</span><b>{{ selectedItem.content?.physician || '—' }}</b></div>
                    <div><span>Причина</span><b>{{ selectedItem.content?.reason || '—' }}</b></div>
                  </div>
                  <section v-for="section in [
                    ['Жалобы', selectedItem.content?.complaints], ['Анамнез', selectedItem.content?.anamnesis],
                    ['Анамнез жизни', selectedItem.content?.medicalHistory], ['Объективный статус', selectedItem.content?.objectiveStatus],
                    ['Диагноз', selectedItem.content?.diagnosis], ['Обследования', selectedItem.content?.examinations],
                    ['Лечение и назначения', selectedItem.content?.treatment], ['Рекомендации', selectedItem.content?.recommendations],
                    ['Дополнительные заметки', selectedItem.content?.notes], ['Показатели (старый формат)', selectedItem.content?.vitals]
                  ].filter(([, value]) => value)" :key="section[0]"><small>{{ section[0] }}</small><p>{{ section[1] }}</p></section>
                  <section v-if="selectedItem.content?.bloodPressure || selectedItem.content?.pulse || selectedItem.content?.temperature || selectedItem.content?.oxygenSaturation"><small>ПОКАЗАТЕЛИ</small><div class="portalMedicalDetails"><div v-if="selectedItem.content?.bloodPressure"><span>АД</span><b>{{ selectedItem.content.bloodPressure }}</b></div><div v-if="selectedItem.content?.pulse"><span>Пульс</span><b>{{ selectedItem.content.pulse }}</b></div><div v-if="selectedItem.content?.temperature"><span>Температура</span><b>{{ selectedItem.content.temperature }}</b></div><div v-if="selectedItem.content?.oxygenSaturation"><span>SpO₂</span><b>{{ selectedItem.content.oxygenSaturation }}</b></div></div></section>
                </template>

                <template v-else-if="selectedItem.type==='epicrisis'">
                  <div class="portalMedicalDetails">
                    <div><span>Дата документа</span><b>{{ formatDate(selectedItem.content?.date) }}</b></div>
                    <div><span>Поступление</span><b>{{ formatDate(selectedItem.content?.admissionDate) }}</b></div>
                    <div><span>Выписка</span><b>{{ formatDate(selectedItem.content?.dischargeDate) }}</b></div>
                    <div><span>Отделение</span><b>{{ selectedItem.content?.department || '—' }}</b></div>
                    <div><span>Лечащий врач</span><b>{{ selectedItem.content?.physician || '—' }}</b></div>
                    <div><span>Исход</span><b>{{ selectedItem.content?.outcome || '—' }}</b></div>
                  </div>
                  <section v-for="section in selectedItem.content?.sections || []" :key="section.label"><small>{{ section.label }}</small><p>{{ section.text }}</p></section>
                  <section v-if="!selectedItem.content?.sections?.length"><small>ДАННЫЕ ЭПИКРИЗА</small><p>{{ selectedItem.content?.text || '—' }}</p></section>
                </template>

                <template v-else-if="selectedItem.type==='receipt'">
                  <div class="portalMedicalDetails">
                    <div><span>Номер чека</span><b>{{ selectedItem.content?.receiptNumber || '—' }}</b></div>
                    <div><span>Дата</span><b>{{ formatDate(selectedItem.content?.date) }}</b></div>
                    <div><span>Статус</span><b>{{ selectedItem.content?.status || '—' }}</b></div>
                    <div><span>Итого</span><b>{{ money(selectedItem.content?.total) }}</b></div>
                  </div>
                  <section><small>УСЛУГИ</small><div class="portalReceiptItems"><div v-for="row in selectedItem.content?.items || []" :key="`${row.code}-${row.name}`"><span>{{ row.code }} • {{ row.name }}</span><b>{{ money(row.price) }}</b></div></div></section>
                </template>

                <template v-else>
                  <section><small>ДАННЫЕ</small><p>{{ selectedItem.content?.text || selectedItem.content?.summary || selectedItem.subtitle || '—' }}</p></section>
                </template>
              </div>

              <footer><button @click="closeItem">Закрыть</button></footer>
            </section>
          </div>
        </Transition>
      </Teleport>

      <Teleport to="body">
        <Transition name="modal-fade">
          <div v-if="topupOpen" class="patientPortalModalOverlay">
            <form class="patientTopupModal" @submit.prevent="submitTopup">
              <header><div><span>БАЛАНС</span><h2>Запрос на пополнение</h2></div><button type="button" @click="topupOpen=false">×</button></header>
              <div>
                <label>Сумма, $<input v-model.number="topupForm.amount" type="number" min="1" step="1" required /></label>
                <label>Комментарий<textarea v-model="topupForm.note" rows="4" placeholder="Необязательно"></textarea></label>
                <div class="patientTopupNotice">После отправки баланс не изменится автоматически. Запрос должен подтвердить сотрудник клиники.</div>
              </div>
              <footer><button class="patientAuthLink" type="button" @click="topupOpen=false">Отмена</button><button class="patientAuthPrimary">Отправить запрос</button></footer>
            </form>
          </div>
        </Transition>
      </Teleport>
    </template>
  </section>
</template>
