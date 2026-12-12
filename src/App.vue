<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PublicHeader from './components/PublicHeader.vue'
import PublicFooter from './components/PublicFooter.vue'
import PublicWelcome from './components/PublicWelcome.vue'
import StaffPortal from './components/StaffPortal.vue'
import StaffAccessGate from './components/StaffAccessGate.vue'
import { restoreStaffSession, logoutStaffSession } from './composables/useStaffAuth'
import HomeView from './views/HomeView.vue'
import PharmacyView from './views/PharmacyView.vue'
import AppointmentView from './views/AppointmentView.vue'
import AboutView from './views/AboutView.vue'
import ServicesView from './views/ServicesView.vue'
import EmploymentView from './views/EmploymentView.vue'
import ReviewsView from './views/ReviewsView.vue'
import PromotionsView from './views/PromotionsView.vue'
import NewsView from './views/NewsView.vue'
import GalleryView from './views/GalleryView.vue'
import PatientPortalView from './views/PatientPortalView.vue'
import CodeBlueAlert from './components/CodeBlueAlert.vue'
import AmberAlertBanner from './components/AmberAlertBanner.vue'
import AmberAlertTicker from './components/AmberAlertTicker.vue'
import PublicSupportChat from './components/PublicSupportChat.vue'
import { subscribeCodeBlue } from './composables/useCodeBlue'
import { subscribeAmberAlert } from './composables/useAmberAlert'

const allowedPages = ['home', 'pharmacy', 'appointment', 'about', 'services', 'employment', 'reviews', 'promotions', 'news', 'gallery', 'patient']
const page = ref('home')
const staffMode = ref(window.location.hash.startsWith('#staff'))
const activeStaff = ref(null)
const toastMessage = ref('')
const toastVisible = ref(false)
const firstVisitOpen = ref(false)
const codeBlueEvent = ref(null)
const amberAlertEvent = ref(null)
let codeBlueDismissTimer
let stopCodeBlueSubscription
let stopAmberAlertSubscription
let toastTimer
let welcomeTimer
let staffSessionTimer

function pageFromHash() {
  if (window.location.hash.startsWith('#staff')) return 'home'
  const candidate = window.location.hash.replace('#', '') || 'home'
  return allowedPages.includes(candidate) ? candidate : 'home'
}

function navigate(target) {
  if (!allowedPages.includes(target)) return
  clearInterval(staffSessionTimer)
  staffMode.value = false
  activeStaff.value = null
  firstVisitOpen.value = false
  localStorage.setItem('pillbox_public_welcome_seen_v2', '1')
  page.value = target
  history.replaceState(null, '', `#${target}`)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function syncHash() {
  if (window.location.hash.startsWith('#staff')) {
    staffMode.value = true
    if (!activeStaff.value) activeStaff.value = await restoreStaffSession()
    if (activeStaff.value) startStaffSessionMonitor()
    return
  }
  clearInterval(staffSessionTimer)
  staffMode.value = false
  activeStaff.value = null
  page.value = pageFromHash()
}

function startStaffSessionMonitor() {
  clearInterval(staffSessionTimer)
  staffSessionTimer = window.setInterval(async () => {
    if (!staffMode.value || !activeStaff.value) return
    const profile = await restoreStaffSession()
    if (!profile) {
      activeStaff.value = null
      showToast('Доступ к учётной записи отозван или сессия завершена. Войдите повторно.')
    } else {
      activeStaff.value = profile
    }
  }, 30000)
}

async function enterStaff() {
  firstVisitOpen.value = false
  localStorage.setItem('pillbox_public_welcome_seen_v2', '1')
  staffMode.value = true
  activeStaff.value = null
  history.replaceState(null, '', '#staff')
  const profile = await restoreStaffSession()
  if (staffMode.value) activeStaff.value = profile
  if (profile) startStaffSessionMonitor()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function staffAuthenticated(profile) {
  activeStaff.value = profile
  startStaffSessionMonitor()
  history.replaceState(null, '', '#staff/guest')
  localStorage.setItem('pillbox_staff_actor_v1', profile.name || profile.fullName || 'Сотрудник')
}

function staffProfileUpdated(profile) {
  activeStaff.value = profile
  localStorage.setItem('pillbox_staff_actor_v1', profile.name || profile.fullName || 'Сотрудник')
}

async function logoutStaff() {
  await logoutStaffSession()
  leaveStaff()
}

function leaveStaff() {
  clearInterval(staffSessionTimer)
  staffMode.value = false
  activeStaff.value = null
  history.replaceState(null, '', '#home')
  page.value = 'home'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function closeWelcome() {
  firstVisitOpen.value = false
  localStorage.setItem('pillbox_public_welcome_seen_v2', '1')
}

function showCodeBlue(event) {
  clearTimeout(codeBlueDismissTimer)
  codeBlueEvent.value = event
  if (!event) return

  const remaining = Math.max(5000, new Date(event.expiresAt).getTime() - Date.now())
  codeBlueDismissTimer = window.setTimeout(() => {
    if (codeBlueEvent.value?.id === event.id) codeBlueEvent.value = null
  }, remaining)
}

function showAmberAlert(event) {
  amberAlertEvent.value = event
}

function dismissCodeBlue() {
  codeBlueEvent.value = null
  clearTimeout(codeBlueDismissTimer)
}

function showToast(message) {
  toastMessage.value = message
  toastVisible.value = true
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastVisible.value = false
  }, 2600)
}

watch(page, (nextPage) => {
  if (nextPage === 'pharmacy' && !localStorage.getItem('pillbox_pharmacy_tip_seen_v1')) {
    window.setTimeout(() => {
      showToast('Аптека: только безрецептурные товары. Используйте категории и поиск.')
      localStorage.setItem('pillbox_pharmacy_tip_seen_v1', '1')
    }, 700)
  }
})

onMounted(async () => {
  window.addEventListener('hashchange', syncHash)
  if (window.location.hash.startsWith('#staff')) {
    staffMode.value = true
    activeStaff.value = await restoreStaffSession()
    if (activeStaff.value) startStaffSessionMonitor()
  } else {
    page.value = pageFromHash()
  }
  stopCodeBlueSubscription = subscribeCodeBlue(showCodeBlue)
  stopAmberAlertSubscription = subscribeAmberAlert(showAmberAlert)

  if (!localStorage.getItem('pillbox_public_welcome_seen_v2')) {
    welcomeTimer = window.setTimeout(() => {
      firstVisitOpen.value = true
    }, 650)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncHash)
  clearTimeout(toastTimer)
  clearTimeout(welcomeTimer)
  clearInterval(staffSessionTimer)
  clearTimeout(codeBlueDismissTimer)
  stopCodeBlueSubscription?.()
  stopAmberAlertSubscription?.()
})
</script>

<template>
  <StaffPortal v-if="staffMode && activeStaff" :staff="activeStaff" @back="leaveStaff" @logout="logoutStaff" @profile-update="staffProfileUpdated" @toast="showToast" />
  <StaffAccessGate v-else-if="staffMode" @back="leaveStaff" @authenticated="staffAuthenticated" />

  <div v-else class="publicApp" :class="{ amberActive: amberAlertEvent }">
    <AmberAlertTicker :event="amberAlertEvent" />
    <PublicHeader :page="page" @navigate="navigate" @staff="enterStaff" />

    <main class="publicMain">
      <Transition name="page-shift">
        <HomeView v-if="page === 'home'" key="home" @navigate="navigate" />
        <PharmacyView v-else-if="page === 'pharmacy'" key="pharmacy" @toast="showToast" />
        <AppointmentView v-else-if="page === 'appointment'" key="appointment" @toast="showToast" />
        <AboutView v-else-if="page === 'about'" key="about" />
        <ServicesView v-else-if="page === 'services'" key="services" />
        <EmploymentView v-else-if="page === 'employment'" key="employment" @toast="showToast" />
        <ReviewsView v-else-if="page === 'reviews'" key="reviews" @toast="showToast" />
        <PromotionsView v-else-if="page === 'promotions'" key="promotions" @navigate="navigate" />
        <NewsView v-else-if="page === 'news'" key="news" />
        <GalleryView v-else-if="page === 'gallery'" key="gallery" />
        <PatientPortalView v-else-if="page === 'patient'" key="patient" @toast="showToast" @navigate="navigate" />
      </Transition>
    </main>

    <PublicFooter @navigate="navigate" @staff="enterStaff" />

    <PublicWelcome
      :open="firstVisitOpen"
      @close="closeWelcome"
      @navigate="navigate"
    />

    <AmberAlertBanner
      v-if="page === 'home'"
      :event="amberAlertEvent"
    />
    <PublicSupportChat />
  </div>

  <CodeBlueAlert :event="codeBlueEvent" @dismiss="dismissCodeBlue" />
  <div class="toast" :class="{ show: toastVisible }">{{ toastMessage }}</div>
</template>
