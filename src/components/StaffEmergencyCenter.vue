<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import StaffHospitalAlerts from './StaffHospitalAlerts.vue'
import {
  clearCodeBlue,
  extendCodeBlue,
  getActiveCodeBlue,
  subscribeCodeBlue,
  updateCodeBlue,
} from '../composables/useCodeBlue'
import {
  clearAmberAlert,
  extendAmberAlert,
  getActiveAmberAlert,
  subscribeAmberAlert,
  updateAmberAlert,
} from '../composables/useAmberAlert'
import {
  clearEmergencyAudit,
  getEmergencyAudit,
  subscribeEmergencyAudit,
} from '../composables/useEmergencyAudit'

const emit = defineEmits(['toast'])

const codeBlue = ref(getActiveCodeBlue())
const amber = ref(getActiveAmberAlert())
const audit = ref(getEmergencyAudit())
const logFilter = ref('all')
const editing = ref('')
const editSnapshot = ref('')
const operatorName = ref(localStorage.getItem('pillbox_staff_actor_v1') || 'Сотрудник')
let stopCodeBlue
let stopAmber
let stopAudit

const codeForm = reactive({ location: '' })
const amberForm = reactive({
  name: '',
  dob: '',
  sex: '',
  height: '',
  hair: '',
  eyes: '',
  identifyingMarks: '',
  clothing: '',
  lastSeenLocation: '',
  lastSeenAt: '',
  circumstances: '',
  publicNote: '',
})

const filteredAudit = computed(() => {
  if (logFilter.value === 'all') return audit.value
  return audit.value.filter((item) => item.alertType === logFilter.value)
})

function currentActor() {
  return operatorName.value.trim() || 'Сотрудник'
}

function saveOperator() {
  const value = currentActor()
  operatorName.value = value
  localStorage.setItem('pillbox_staff_actor_v1', value)
  emit('toast', `Оператор emergency-системы: ${value}`)
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function remaining(value) {
  if (!value) return '—'
  const diff = new Date(value).getTime() - Date.now()
  if (diff <= 0) return 'истёк'
  const minutes = Math.ceil(diff / 60000)
  if (minutes < 60) return `${minutes} мин.`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} ч. ${rest} мин.` : `${hours} ч.`
}

function actionLabel(action) {
  return {
    created: 'Объявлен',
    updated: 'Изменён',
    extended: 'Продлён',
    cancelled: 'Отменён',
  }[action] || action
}

function beginCodeEdit() {
  if (!codeBlue.value) return
  codeForm.location = codeBlue.value.location || ''
  editSnapshot.value = JSON.stringify(codeForm)
  editing.value = 'code'
}

function currentEditValue(){return editing.value==='code'?JSON.stringify(codeForm):JSON.stringify(amberForm)}
function requestEditClose(){if(editing.value&&editSnapshot.value!==currentEditValue()){if(!window.confirm('Вы точно хотите выйти не сохранив информацию?'))return}editing.value='';editSnapshot.value=''}

function saveCode() {
  if (!codeForm.location.trim()) {
    emit('toast', 'Укажите локацию Code Blue')
    return
  }
  const event = updateCodeBlue({ location: codeForm.location.trim() }, currentActor())
  if (event) {
    codeBlue.value = event
    emit('toast', 'Информация Code Blue обновлена')
  }
  editing.value = ''
  editSnapshot.value = ''
}

function continueCode(minutes = 5) {
  const event = extendCodeBlue(minutes, currentActor())
  if (event) {
    codeBlue.value = event
    emit('toast', `Code Blue продлён на ${minutes} минут`)
  }
}

function cancelCode() {
  if (!codeBlue.value) return
  if (!window.confirm(`Отменить Code Blue в локации «${codeBlue.value.location}»?`)) return
  clearCodeBlue(currentActor())
  codeBlue.value = null
  emit('toast', 'Code Blue отменён')
}

function beginAmberEdit() {
  if (!amber.value) return
  Object.assign(amberForm, {
    name: amber.value.child?.name || '',
    dob: amber.value.child?.dob || '',
    sex: amber.value.child?.sex || '',
    height: amber.value.child?.height || '',
    hair: amber.value.child?.hair || '',
    eyes: amber.value.child?.eyes || '',
    identifyingMarks: amber.value.child?.identifyingMarks || '',
    clothing: amber.value.clothing || '',
    lastSeenLocation: amber.value.lastSeenLocation || '',
    lastSeenAt: amber.value.lastSeenAt || '',
    circumstances: amber.value.circumstances || '',
    publicNote: amber.value.publicNote || '',
  })
  editSnapshot.value = JSON.stringify(amberForm)
  editing.value = 'amber'
}

function saveAmber() {
  if (!amberForm.name.trim() || !amberForm.lastSeenLocation.trim()) {
    emit('toast', 'Укажите имя и последнее известное местонахождение')
    return
  }

  const event = updateAmberAlert({
    child: {
      name: amberForm.name,
      dob: amberForm.dob,
      sex: amberForm.sex,
      height: amberForm.height,
      hair: amberForm.hair,
      eyes: amberForm.eyes,
      identifyingMarks: amberForm.identifyingMarks,
    },
    clothing: amberForm.clothing,
    lastSeenLocation: amberForm.lastSeenLocation,
    lastSeenAt: amberForm.lastSeenAt,
    circumstances: amberForm.circumstances,
    publicNote: amberForm.publicNote,
  }, currentActor())

  if (event) {
    amber.value = event
    emit('toast', 'Информация Amber Alert обновлена')
  }
  editing.value = ''
  editSnapshot.value = ''
}

function continueAmber(hours = 2) {
  const event = extendAmberAlert(hours, currentActor())
  if (event) {
    amber.value = event
    emit('toast', `Amber Alert продлён на ${hours} часа`)
  }
}

function cancelAmber() {
  if (!amber.value) return
  if (!window.confirm(`Завершить Amber Alert для «${amber.value.child?.name || 'ребёнка'}»?`)) return
  clearAmberAlert(currentActor())
  amber.value = null
  emit('toast', 'Amber Alert завершён')
}

function emergencyBeforeUnload(event) {
  if (!editing.value || editSnapshot.value === currentEditValue()) return
  event.preventDefault()
  event.returnValue = ''
}

function clearHistory() {
  if (!window.confirm('Очистить локальный журнал emergency-событий на этом устройстве?')) return
  clearEmergencyAudit()
  audit.value = []
}

onMounted(() => {
  window.addEventListener('beforeunload', emergencyBeforeUnload)
  stopCodeBlue = subscribeCodeBlue((event) => { codeBlue.value = event })
  stopAmber = subscribeAmberAlert((event) => { amber.value = event })
  stopAudit = subscribeEmergencyAudit((items) => { audit.value = items })
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', emergencyBeforeUnload)
  stopCodeBlue?.()
  stopAmber?.()
  stopAudit?.()
})
</script>

<template>
  <section class="staffPage active emergencyCenterPage">
    <div class="registryTitleRow">
      <div>
        <span class="staffEyebrow">EMERGENCY CONTROL</span>
        <h2>Центр экстренных оповещений</h2>
        <p>Управление активными тревогами, изменение информации и журнал действий сотрудников.</p>
      </div>
      <div class="registryCounters">
        <span>Code Blue <b>{{ codeBlue ? 'ACTIVE' : '—' }}</b></span>
        <span>Amber <b>{{ amber ? 'ACTIVE' : '—' }}</b></span>
        <span>Событий <b>{{ audit.length }}</b></span>
      </div>
    </div>

    <section class="staffPanel emergencyOperatorPanel">
      <div>
        <span class="staffEyebrow">ТЕКУЩИЙ ОПЕРАТОР</span>
        <h3>Кто выполняет emergency-действия</h3>
        <p>Это имя будет записываться в журнал при объявлении, изменении, продлении или отмене алерта.</p>
      </div>
      <div class="emergencyOperatorControl">
        <input v-model="operatorName" placeholder="Имя сотрудника / позывной" @keyup.enter="saveOperator" />
        <button class="staffPrimary" @click="saveOperator">Сохранить</button>
      </div>
    </section>

    <div class="emergencyActiveGrid">
      <article class="emergencyControlCard code" :class="{inactive:!codeBlue}">
        <header>
          <div class="emergencyControlIcon">✚</div>
          <div><small>MEDICAL EMERGENCY</small><h3>CODE BLUE</h3></div>
          <span>{{ codeBlue ? 'АКТИВЕН' : 'НЕ АКТИВЕН' }}</span>
        </header>

        <template v-if="codeBlue">
          <div class="emergencyPrimaryInfo">
            <small>ЛОКАЦИЯ</small>
            <b>{{ codeBlue.location }}</b>
          </div>
          <div class="emergencyInfoGrid">
            <div><span>Объявил</span><b>{{ codeBlue.actor || 'Сотрудник' }}</b></div>
            <div><span>Время</span><b>{{ formatDateTime(codeBlue.createdAt) }}</b></div>
            <div><span>Осталось</span><b>{{ remaining(codeBlue.expiresAt) }}</b></div>
            <div><span>Последнее изменение</span><b>{{ formatDateTime(codeBlue.updatedAt || codeBlue.createdAt) }}</b></div>
          </div>
          <footer>
            <button class="emergencyEdit" @click="beginCodeEdit">Изменить</button>
            <button class="emergencyContinue" @click="continueCode(5)">Продлить +5 мин.</button>
            <button class="emergencyCancel" @click="cancelCode">Отменить</button>
          </footer>
        </template>
        <div v-else class="emergencyInactiveText">Активного Code Blue сейчас нет. Для нового объявления используйте синюю кнопку в боковой панели.</div>
      </article>

      <article class="emergencyControlCard amber" :class="{inactive:!amber}">
        <header>
          <div class="emergencyControlIcon">!</div>
          <div><small>PUBLIC SAFETY</small><h3>AMBER ALERT</h3></div>
          <span>{{ amber ? 'АКТИВЕН' : 'НЕ АКТИВЕН' }}</span>
        </header>

        <template v-if="amber">
          <div class="emergencyPrimaryInfo">
            <small>РЕБЁНОК / ПОСЛЕДНЕЕ МЕСТО</small>
            <b>{{ amber.child?.name }}</b>
            <strong>{{ amber.lastSeenLocation }}</strong>
          </div>
          <div class="emergencyInfoGrid">
            <div><span>Объявил</span><b>{{ amber.actor || 'Сотрудник' }}</b></div>
            <div><span>Время</span><b>{{ formatDateTime(amber.createdAt) }}</b></div>
            <div><span>Осталось</span><b>{{ remaining(amber.expiresAt) }}</b></div>
            <div><span>Последнее изменение</span><b>{{ formatDateTime(amber.updatedAt || amber.createdAt) }}</b></div>
          </div>
          <footer>
            <button class="emergencyEdit" @click="beginAmberEdit">Изменить</button>
            <button class="emergencyContinue" @click="continueAmber(2)">Продлить +2 ч.</button>
            <button class="emergencyCancel" @click="cancelAmber">Завершить</button>
          </footer>
        </template>
        <div v-else class="emergencyInactiveText">Активного Amber Alert сейчас нет. Для нового объявления используйте оранжевую кнопку в боковой панели.</div>
      </article>
    </div>

    <StaffHospitalAlerts @toast="$emit('toast', $event)" />

    <section class="staffPanel emergencyAuditPanel">
      <div class="staffPanelHead">
        <div><small>EMERGENCY AUDIT</small><h3>Журнал алертов</h3><p>Кто, когда и какое действие выполнил с экстренным оповещением.</p></div>
        <div class="emergencyAuditTools">
          <select v-model="logFilter">
            <option value="all">Все алерты</option>
            <option value="CODE_BLUE">Code Blue</option>
            <option value="AMBER_ALERT">Amber Alert</option>
            <option value="CODE_RED">Code Red</option>
            <option value="CODE_ORANGE">Code Orange</option>
          </select>
          <button class="staffSecondary" @click="clearHistory">Очистить локальный кэш</button>
        </div>
      </div>

      <div class="emergencyAuditTable" v-if="filteredAudit.length">
        <div class="emergencyAuditRow head">
          <span>Дата и время</span><span>Тип</span><span>Действие</span><span>Сотрудник</span><span>Информация</span>
        </div>
        <div v-for="entry in filteredAudit" :key="entry.id" class="emergencyAuditRow">
          <span>{{ formatDateTime(entry.at) }}</span>
          <b :class="entry.alertType === 'CODE_BLUE' ? 'blue' : entry.alertType === 'AMBER_ALERT' ? 'amber' : 'hospital'">{{ entry.alertType === 'CODE_BLUE' ? 'CODE BLUE' : entry.alertType === 'AMBER_ALERT' ? 'AMBER ALERT' : entry.alertType === 'CODE_RED' ? 'CODE RED' : entry.alertType === 'CODE_ORANGE' ? 'CODE ORANGE' : entry.alertType }}</b>
          <span>{{ actionLabel(entry.action) }}</span>
          <strong>{{ entry.actor || 'Сотрудник' }}</strong>
          <p>{{ entry.details || '—' }}</p>
        </div>
      </div>
      <div v-else class="registryEmpty">Журнал экстренных алертов пока пуст.</div>
    </section>

    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="editing" class="emergencyEditOverlay">
          <section class="emergencyEditModal">
            <header>
              <div><small>EMERGENCY CONTROL</small><h2>{{ editing === 'code' ? 'Изменить Code Blue' : 'Изменить Amber Alert' }}</h2></div>
              <button @click="requestEditClose">×</button>
            </header>

            <div v-if="editing==='code'" class="emergencyEditBody">
              <label>Локация<input v-model="codeForm.location" autofocus /></label>
              <div class="emergencyEditNotice">Изменение сразу передаётся всем подключённым пользователям и фиксируется в журнале.</div>
            </div>

            <div v-else class="emergencyEditBody">
              <div class="emergencyEditGrid">
                <label>ФИО ребёнка<input v-model="amberForm.name" /></label>
                <label>Дата рождения<input v-model="amberForm.dob" type="date" /></label>
                <label>Пол<input v-model="amberForm.sex" /></label>
                <label>Рост<input v-model="amberForm.height" /></label>
                <label>Волосы<input v-model="amberForm.hair" /></label>
                <label>Глаза<input v-model="amberForm.eyes" /></label>
              </div>
              <label>Последнее известное местонахождение<input v-model="amberForm.lastSeenLocation" /></label>
              <label>Последний раз видели<input v-model="amberForm.lastSeenAt" type="datetime-local" /></label>
              <label>Одежда<textarea v-model="amberForm.clothing" rows="2"></textarea></label>
              <label>Особые приметы<textarea v-model="amberForm.identifyingMarks" rows="2"></textarea></label>
              <label>Обстоятельства<textarea v-model="amberForm.circumstances" rows="3"></textarea></label>
              <label>Публичный текст<textarea v-model="amberForm.publicNote" rows="2"></textarea></label>
            </div>

            <footer>
              <button class="staffSecondary" @click="requestEditClose">Отмена</button>
              <button class="staffPrimary" @click="editing==='code' ? saveCode() : saveAmber()">Сохранить и обновить алерт</button>
            </footer>
          </section>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>
