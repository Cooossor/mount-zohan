<script setup>
import { onMounted, reactive, ref } from 'vue'
import {
  bootstrapAdminAccount,
  completeDiscordLogin,
  loginStaffAccount,
  registerStaffAccount,
  saveStaffProfile,
  isLocalStaffMode,
} from '../composables/useStaffAuth'

const emit = defineEmits(['back', 'authenticated'])
const mode = ref('login')
const step = ref('credentials')
const busy = ref(false)
const error = ref('')
const success = ref('')
const localMode = ref(isLocalStaffMode())
const pendingId = ref('')

const loginForm = reactive({ username: '', password: '' })
const registerForm = reactive({ fullName: '', username: '', password: '', confirm: '', inviteCode: '' })
const adminForm = reactive({ bootstrapCode: '', fullName: '', username: '', password: '', confirm: '' })
const profileForm = reactive({ fullName: '', phone: '', role: '', qualification: '', department: 'Экстренная и травматологическая помощь', workingHours: 'По графику отделения', avatar: '', description: '', servicesText: '', bookable: true })

const departments = [
  'Экстренная и травматологическая помощь',
  'Служба скорой медицинской помощи 9-1-1',
  'Стабилизация и интенсивное наблюдение',
  'Судебно-медицинская экспертиза',
  'Межведомственное медицинское взаимодействие',
  'Хирургия', 'Диагностика', 'Администрация', 'Сестринская служба', 'Другое',
]

function switchMode(value) {
  mode.value = value
  error.value = ''
  success.value = ''
}

function loginWithDiscord() {
  window.location.href = '/api/staff/discord/login'
}

onMounted(async () => {
  const hash = window.location.hash || ''
  const queryIndex = hash.indexOf('?')
  if (queryIndex === -1) return
  const params = new URLSearchParams(hash.slice(queryIndex + 1))
  const discordError = params.get('discord_error')
  const discordToken = params.get('discord_token')
  if (discordError || discordToken) {
    window.history.replaceState(null, '', window.location.pathname + hash.slice(0, queryIndex))
  }
  if (discordError) {
    error.value = discordError
    return
  }
  if (discordToken) {
    busy.value = true
    const result = await completeDiscordLogin(discordToken)
    busy.value = false
    if (result.error) { error.value = result.error; return }
    const session = result.account
    if (session?.profileComplete && session.publicProfile) emit('authenticated', session.publicProfile)
    else if (session) beginProfile(session)
  }
})

function beginProfile(session) {
  pendingId.value = session.id
  profileForm.fullName = session.profile?.fullName || session.fullName || ''
  profileForm.phone = session.profile?.phone || ''
  profileForm.role = session.profile?.role || (session.isAdmin ? 'Главный администратор' : '')
  profileForm.qualification = session.profile?.qualification || ''
  profileForm.department = session.profile?.department || departments[0]
  profileForm.workingHours = session.profile?.workingHours || 'По графику отделения'
  profileForm.avatar = session.profile?.avatar || ''
  profileForm.description = session.profile?.description || ''
  profileForm.servicesText = Array.isArray(session.profile?.services) ? session.profile.services.join('\n') : ''
  profileForm.bookable = session.isAdmin ? false : session.profile?.bookable !== false
  step.value = 'profile'
  error.value = ''
  success.value = session.localOnly
    ? 'Внимание: сервер регистрации недоступен. Аккаунт создан локально и виден только в этом браузере.'
    : ''
}

async function submitLogin() {
  error.value = ''
  success.value = ''
  busy.value = true
  const result = await loginStaffAccount(loginForm.username, loginForm.password)
  localMode.value = isLocalStaffMode()
  busy.value = false
  if (result.error) { error.value = result.error; return }
  const session = result.account
  if (session?.profileComplete && session.publicProfile) emit('authenticated', session.publicProfile)
  else if (session) beginProfile(session)
}

async function submitRegister() {
  error.value = ''
  success.value = ''
  if (registerForm.password !== registerForm.confirm) { error.value = 'Пароли не совпадают.'; return }
  busy.value = true
  const result = await registerStaffAccount(registerForm)
  localMode.value = isLocalStaffMode()
  busy.value = false
  if (result.error) { error.value = result.error; return }
  success.value = result.message || 'Регистрация отправлена администратору.'
  mode.value = 'login'
  loginForm.username = registerForm.username
  loginForm.password = ''
  Object.assign(registerForm, { fullName: '', username: '', password: '', confirm: '', inviteCode: '' })
}

async function submitAdminBootstrap() {
  error.value = ''
  success.value = ''
  if (adminForm.password !== adminForm.confirm) { error.value = 'Пароли не совпадают.'; return }
  busy.value = true
  const result = await bootstrapAdminAccount(adminForm)
  localMode.value = isLocalStaffMode()
  busy.value = false
  if (result.error) { error.value = result.error; return }
  beginProfile(result.account)
}

function onPhoto(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) { error.value = 'Выберите файл изображения.'; return }
  if (file.size > 650 * 1024) { error.value = 'Размер фотографии не должен превышать 650 КБ.'; return }
  const reader = new FileReader()
  reader.onload = () => { profileForm.avatar = String(reader.result || '') }
  reader.onerror = () => { error.value = 'Не удалось прочитать изображение.' }
  reader.readAsDataURL(file)
}

async function completeProfile() {
  error.value = ''
  if (!profileForm.fullName.trim() || !profileForm.department || !profileForm.role.trim()) {
    error.value = 'Заполните ФИО, должность и отделение.'
    return
  }
  busy.value = true
  const result = await saveStaffProfile(pendingId.value, { ...profileForm, services: profileForm.servicesText })
  busy.value = false
  if (result.error) { error.value = result.error; return }
  emit('authenticated', result.staff)
}
</script>

<template>
  <main class="staffAccessShell">
    <section class="staffAccessIntro">
      <div class="staffAccessBrand"><img src="/mount-zonah-mark.webp" alt="Mount Zonah Medical Center"/><span><b>Mount Zonah</b><small>MEDICAL CENTER • STAFF PORTAL</small></span></div>
      <div class="staffAccessIntroCopy"><span class="staffAccessEyebrow">ВНУТРЕННЯЯ МЕДИЦИНСКАЯ СИСТЕМА</span><h1>Работа госпиталя начинается с команды.</h1><p>Внутренний портал для сотрудников, медицинских специалистов и административных подразделений Mount Zonah Medical Center.</p><div class="staffAccessFacts"><div><b>24/7</b><span>круглосуточный госпиталь</span></div><div><b>EMS</b><span>служба скорой помощи</span></div><div><b>Los Santos</b><span>локация госпиталя</span></div></div></div>
      <div class="staffAccessFooter"><span>LOS SANTOS</span><button type="button" @click="$emit('back')">← Вернуться на сайт</button></div>
    </section>

    <section class="staffAccessCard">
      <div v-if="step==='credentials'">
        <div class="staffAccessCardHead"><span class="staffAccessCardIcon">✚</span><div><small>STAFF AUTHENTICATION</small><h2>{{ mode==='login' ? 'Вход для сотрудников' : mode==='register' ? 'Регистрация сотрудника' : 'Первичная настройка администратора' }}</h2><p>{{ mode==='login' ? 'Войдите в личную учётную запись госпиталя.' : mode==='register' ? 'Создайте аккаунт и дождитесь выдачи доступа администратором.' : 'Создайте единственную главную учётную запись клиники.' }}</p></div></div>

        <form v-if="mode==='login'" class="staffAccessForm" @submit.prevent="submitLogin">
<button class="staffAccessPrimary" type="button" style="background:#5865F2;border-color:#5865F2;color:#fff" :disabled="busy" @click="loginWithDiscord">
  Войти через Discord
</button>
          <label>Логин<input v-model="loginForm.username" autocomplete="username" required placeholder="Ваш логин"/></label>
          <label>Пароль<input v-model="loginForm.password" type="password" autocomplete="current-password" required placeholder="Ваш пароль"/></label>
          <p v-if="localMode" class="staffAccessHint">Сайт работает без серверного API: учётные записи хранятся только в этом браузере и не синхронизируются с другими устройствами.</p>
          <p v-if="error" class="staffAccessError">{{error}}</p><p v-if="success" class="staffAccessSuccess">{{success}}</p>
          <button class="staffAccessPrimary" :disabled="busy">{{busy?'Проверяем…':'Войти в систему'}}</button>
          <button class="staffAccessTextButton" type="button" @click="switchMode('register')">Первый вход? Зарегистрировать аккаунт</button>
          <button class="staffAccessTextButton staffAdminSetupLink" type="button" @click="switchMode('admin')">Первичная настройка главного администратора</button>
        </form>

        <form v-else-if="mode==='register'" class="staffAccessForm" @submit.prevent="submitRegister">
          <label>ФИО сотрудника<input v-model="registerForm.fullName" autocomplete="name" required placeholder="Имя и фамилия"/></label>
          <label>Логин<input v-model="registerForm.username" autocomplete="username" required placeholder="Придумайте логин"/></label>
          <div class="staffAccessTwo"><label>Пароль<input v-model="registerForm.password" type="password" autocomplete="new-password" minlength="8" required placeholder="От 8 символов"/></label><label>Повторите пароль<input v-model="registerForm.confirm" type="password" autocomplete="new-password" required placeholder="Ещё раз"/></label></div>
          <label>Код доступа госпиталя<input v-model="registerForm.inviteCode" inputmode="numeric" autocomplete="off" required placeholder="Код, выданный администрацией"/></label>
          <p class="staffAccessHint">После регистрации администратор должен активировать учётную запись и назначить доступные разделы.</p>
          <p v-if="error" class="staffAccessError">{{error}}</p><p v-if="success" class="staffAccessSuccess">{{success}}</p>
          <button class="staffAccessPrimary" :disabled="busy">{{busy?'Создаём аккаунт…':'Отправить регистрацию'}}</button>
          <button class="staffAccessTextButton" type="button" @click="switchMode('login')">Вернуться ко входу</button>
        </form>

        <form v-else class="staffAccessForm" @submit.prevent="submitAdminBootstrap">
          <label>Ключ создания главного администратора<input v-model="adminForm.bootstrapCode" type="password" autocomplete="off" required placeholder="Введите ключ создания администратора"/></label>
          <label>ФИО администратора<input v-model="adminForm.fullName" required placeholder="Имя и фамилия"/></label>
          <label>Логин администратора<input v-model="adminForm.username" required autocomplete="username" placeholder="admin"/></label>
          <div class="staffAccessTwo"><label>Пароль<input v-model="adminForm.password" type="password" minlength="10" required autocomplete="new-password"/></label><label>Повторите пароль<input v-model="adminForm.confirm" type="password" required autocomplete="new-password"/></label></div>
          <p class="staffAccessHint">Создать главного администратора можно только с секретом владельца сайта, который хранится в защищённых переменных окружения хостинга. Этот секрет не публикуется в исходном коде и не выдаётся сотрудникам.</p>
          <p v-if="error" class="staffAccessError">{{error}}</p>
          <button class="staffAccessPrimary" :disabled="busy">{{busy?'Создаём администратора…':'Создать главного администратора'}}</button>
          <button class="staffAccessTextButton" type="button" @click="switchMode('login')">Вернуться ко входу</button>
        </form>
      </div>

      <div v-else class="staffProfileSetup">
        <div class="staffAccessCardHead"><span class="staffAccessCardIcon">♙</span><div><small>PROFILE SETUP</small><h2>Настройте профиль</h2><p>Эти сведения появятся в карточке специалиста, если включить публикацию.</p></div></div>
        <form class="staffAccessForm" @submit.prevent="completeProfile">
          <div class="staffPhotoPicker"><div class="staffPhotoPreview"><img v-if="profileForm.avatar" :src="profileForm.avatar" alt=""/><span v-else>{{profileForm.fullName?.charAt(0)?.toUpperCase()||'M'}}</span></div><label>Фотография сотрудника<input type="file" accept="image/*" @change="onPhoto"/><small>JPG, PNG или WEBP • до 650 КБ</small></label></div>
          <label>ФИО<input v-model="profileForm.fullName" required/></label>
          <div class="staffAccessTwo"><label>Должность<input v-model="profileForm.role" required placeholder="Например, врач-травматолог"/></label><label>Квалификация<input v-model="profileForm.qualification" placeholder="Специализация / квалификация"/></label></div>
          <div class="staffAccessTwo"><label>Отделение<select v-model="profileForm.department"><option v-for="item in departments" :key="item">{{item}}</option></select></label><label>Телефон<input v-model="profileForm.phone" type="tel" placeholder="+1 ..."/></label></div>
          <label>Время работы<input v-model="profileForm.workingHours" placeholder="Например, дневная смена / по графику"/></label>
          <label>Описание профиля<textarea v-model="profileForm.description" rows="3" placeholder="Опыт, направление работы, краткая информация о специалисте"/></label>
          <label>Услуги, которые вы предоставляете<textarea v-model="profileForm.servicesText" rows="3" placeholder="Каждую услугу укажите с новой строки"/></label>
          <label class="staffAccessCheck"><input v-model="profileForm.bookable" type="checkbox"/> Публиковать профиль среди специалистов и принимать онлайн-записи</label>
          <p v-if="error" class="staffAccessError">{{error}}</p>
          <p v-if="success" class="staffAccessHint">{{success}}</p>
          <button class="staffAccessPrimary" :disabled="busy">{{busy?'Сохраняем…':'Сохранить профиль и войти'}}</button>
        </form>
      </div>
    </section>
  </main>
</template>
