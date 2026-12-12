<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { apiRequest } from '../composables/apiClient'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast'])
const { state, addAppointment } = useClinicStore()
const remoteDoctors = ref([])
const doctors = computed(() => {
  const merged = new Map()
  ;[...state.staff.filter((member) => member.active && member.bookable), ...remoteDoctors.value].forEach((member) => merged.set(member.id, member))
  return [...merged.values()].filter((member) => member.active !== false && member.bookable !== false)
})
let doctorsRefreshTimer
async function refreshPublicDoctors() { try { const result = await apiRequest('/api/public/staff'); remoteDoctors.value = result.staff || [] } catch { remoteDoctors.value = [] } }
onMounted(() => { refreshPublicDoctors(); doctorsRefreshTimer = window.setInterval(refreshPublicDoctors, 60000) })
onBeforeUnmount(() => window.clearInterval(doctorsRefreshTimer))

function localToday() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function dateOnly(value) {
  const match = String(value || '').trim().match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : localToday()
}

const form = reactive({
  name: '',
  phone: '',
  discord: '',
  doctor: '',
  date: localToday(),
  time: '',
  comment: '',
})

const selectedDoctor = computed(() => doctors.value.find((doctor) => doctor.id === form.doctor))

function reset() {
  Object.assign(form, {
    name: '',
    phone: '',
    discord: '',
    doctor: '',
    date: localToday(),
    time: '',
    comment: '',
  })
}

function submit() {
  const doctor = doctors.value.find((item) => item.id === form.doctor)
  if (!form.name.trim() || !form.phone.trim()) {
    emit('toast', 'Укажите имя и номер телефона')
    return
  }

  addAppointment({
    ...form,
    name: form.name.trim(),
    phone: form.phone.trim(),
    discord: form.discord.trim(),
    date: dateOnly(form.date),
    appointmentDate: dateOnly(form.date),
    requestedDate: dateOnly(form.date),
    time: form.time || 'Время уточнить',
    doctor: doctor ? `${doctor.name} — ${doctor.qualification || doctor.specialty}` : 'Подбор специалиста регистратурой',
    doctorId: doctor?.id || '',
  })
  reset()
  emit('toast', 'Заявка отправлена в регистратуру')
}

function stars(value) {
  const count = Math.max(0, Math.min(5, Math.round(Number(value || 0))))
  return '★★★★★'.slice(0, count) + '☆☆☆☆☆'.slice(0, 5 - count)
}
</script>

<template>
  <section class="page active appointmentPageV2">
    <div class="shell pageHead simple">
      <div>
        <span class="kicker">ЗАПИСЬ В MOUNT ZONAH</span>
        <h1>Записаться на приём</h1>
        <p>Оставьте контактные данные. Если вы не знаете, к какому специалисту обратиться, регистратура поможет подобрать врача.</p>
      </div>
    </div>

    <div class="shell appointmentLayout">
      <form class="panel appointmentFormV2" @submit.prevent="submit">
        <span class="panelKicker">НОВАЯ ЗАПИСЬ</span>
        <h2>Данные пациента</h2>
        <div class="appointmentAvailabilityNote">
          <span>✓</span>
          <p>Заявка отправляется сотрудникам клиники. Онлайн-оплата не требуется — регистратура свяжется с вами для подтверждения.</p>
        </div>
        <div class="formGrid">
          <label>Имя и фамилия<input v-model="form.name" autocomplete="name" placeholder="Как к вам обращаться" required /></label>
          <label>Телефон<input v-model="form.phone" autocomplete="tel" type="tel" placeholder="Номер для связи" required /></label>
          <label>Discord <small>(необязательно)</small><input v-model="form.discord" placeholder="Ваш Discord или email" /></label>
          <label>Врач
            <select v-model="form.doctor">
              <option value="">Не знаю — подберите специалиста</option>
              <option v-for="doctor in doctors" :key="doctor.id" :value="doctor.id">{{ doctor.name }} — {{ doctor.qualification || doctor.specialty }}</option>
            </select>
          </label>
          <label>Предпочтительная дата<input v-model="form.date" type="date" :min="localToday()" /></label>
          <label>Предпочтительное время<input v-model="form.time" type="time" /></label>
          <label class="wide">Комментарий<textarea v-model="form.comment" rows="4" placeholder="Кратко опишите, с каким вопросом обращаетесь (не указывайте экстренные симптомы)…"></textarea></label>
        </div>

        <div v-if="!doctors.length" class="appointmentNoDoctors">
          <b>Список специалистов пока формируется</b>
          <span>Это не мешает отправить заявку: регистратура подберёт подходящее направление.</span>
        </div>
        <div v-else-if="selectedDoctor" class="selectedDoctor">
          <div class="selectedDoctorAvatar">
            <img v-if="selectedDoctor.avatar" :src="selectedDoctor.avatar" :alt="selectedDoctor.name" />
            <span>{{ selectedDoctor.name?.charAt(0) }}</span>
          </div>
          <div>
            <small>ВЫБРАННЫЙ СПЕЦИАЛИСТ</small>
            <b>{{ selectedDoctor.name }}</b>
            <span>{{ selectedDoctor.qualification || selectedDoctor.specialty }} • {{ selectedDoctor.department }}</span>
            <p class="selectedDoctorRating">{{ stars(selectedDoctor.rating) }} <strong>{{ Number(selectedDoctor.rating || 0).toFixed(1) }}</strong> • {{ selectedDoctor.workingHours }}</p>
          </div>
        </div>

        <button class="primary appointmentSubmitButton" type="submit">Отправить заявку</button>
        <small class="appointmentPrivacyNote">Отправляя заявку, вы соглашаетесь на обратную связь по указанным контактам.</small>
      </form>

      <aside class="redPanel appointmentInfoPanel">
        <div class="capsule">MOUNT ZONAH</div>
        <div>
          <span class="panelKicker light">КАК ЭТО РАБОТАЕТ</span>
          <h2>Три простых шага</h2>
          <ol>
            <li><b>01</b>Оставьте имя и телефон.</li>
            <li><b>02</b>Выберите врача или попросите подобрать специалиста.</li>
            <li><b>03</b>Сотрудник свяжется с вами и подтвердит запись.</li>
          </ol>
          <p class="appointmentEmergencyHint">При угрозе жизни или необходимости срочной помощи не ждите ответа на онлайн-заявку — обратитесь в экстренную службу.</p>
        </div>
      </aside>
    </div>

    <section class="shell doctorsSection">
      <div class="sectionTitle"><span class="kicker">СПЕЦИАЛИСТЫ</span><h2>Врачи, доступные для записи</h2></div>
      <div v-if="doctors.length" class="doctorBookingGrid">
        <button v-for="doctor in doctors" :key="doctor.id" type="button" class="doctorBookingCard" :class="{ active: form.doctor === doctor.id }" @click="form.doctor = doctor.id">
          <div class="doctorBookingAvatar"><img v-if="doctor.avatar" :src="doctor.avatar" :alt="doctor.name" /><span>{{ doctor.name?.charAt(0) }}</span></div>
          <div>
            <h3>{{ doctor.name }}</h3>
            <p>{{ doctor.department }}</p>
            <span>{{ doctor.qualification || doctor.specialty }}</span>
            <small class="doctorBookingRating">{{ stars(doctor.rating) }} {{ Number(doctor.rating || 0).toFixed(1) }} • {{ doctor.workingHours }}</small>
          </div>
        </button>
      </div>
      <div v-else class="appointmentNoDoctors appointmentNoDoctorsLarge">
        <b>Карточки специалистов появятся здесь</b>
        <span>Сотрудники клиники могут зарегистрироваться и заполнить свои профили. Пока вы можете отправить заявку без выбора врача.</span>
      </div>
    </section>
  </section>
</template>
