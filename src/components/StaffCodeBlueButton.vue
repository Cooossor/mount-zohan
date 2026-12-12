<script setup>
import { computed, onBeforeUnmount, watch, ref } from 'vue'
import { triggerCodeBlue } from '../composables/useCodeBlue'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['triggered', 'toast'])
const { recordCodeBlue } = useClinicStore()

const open = ref(false)
const step = ref(1)
const locationChoice = ref('')
const customLocation = ref('')
const finalPhrase = ref('')

const locations = [
  'Emergency Room — ER',
  'Intensive Care Unit — ICU',
  'Operating Room — OR',
  'Diagnostic Center',
  'Radiology / MRI / CT',
  'Patient Ward',
  'Mental Health Wing',
  'Main Lobby',
  'Pharmacy',
  'Roof / Helipad',
  'Parking / Ambulance Bay',
  'Другая локация',
]

const location = computed(() =>
  locationChoice.value === 'Другая локация'
    ? customLocation.value.trim()
    : locationChoice.value.trim(),
)

function currentActor() {
  return localStorage.getItem('pillbox_staff_actor_v1')?.trim() || 'Сотрудник'
}

const warnings = {
  1: 'Код синий является экстренным оповещением. Несанкционированное использование может нарушить работу подразделений и повлечь дисциплинарные последствия.',
  2: 'После следующего подтверждения система подготовит полноэкранное оповещение для пользователей сайта и громкий пейджер-сигнал. Убедитесь, что локация указана точно.',
  3: 'ПОСЛЕДНЕЕ ПРЕДУПРЕЖДЕНИЕ. Ложное или несогласованное объявление Code Blue фиксируется в журнале системы и может повлечь последствия для сотрудника.',
}

function begin() {
  step.value = 1
  locationChoice.value = ''
  customLocation.value = ''
  finalPhrase.value = ''
  open.value = true
}

function close() {
  open.value = false
  step.value = 1
  finalPhrase.value = ''
}

function next() {
  if (!location.value) {
    emit('toast', 'Укажите локацию Code Blue')
    return
  }

  if (step.value < 3) {
    step.value += 1
    return
  }

  if (finalPhrase.value.trim().toUpperCase() !== 'КОД СИНИЙ') {
    emit('toast', 'Для финального подтверждения введите «КОД СИНИЙ»')
    return
  }

  const actor = currentActor()
  const event = triggerCodeBlue(location.value, actor)
  recordCodeBlue?.(location.value, actor)
  emit('triggered', event)
  emit('toast', `Code Blue объявлен: ${location.value}`)
  close()
}

function onKeydown(event) {
  if (!open.value) return
  if (event.key === 'Escape') close()
}

watch(open, (value) => {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('code-blue-confirm-open', value)
  document.body.classList.toggle('code-blue-confirm-open', value)

  if (value) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('code-blue-confirm-open')
    document.body.classList.remove('code-blue-confirm-open')
  }
})
</script>

<template>
  <div class="staffCodeBlueWrap">
    <button class="staffCodeBlueButton" type="button" @click="begin">
      <span class="codeBlueButtonIcon">✚</span>
      <div><b>CODE BLUE</b><small>Экстренное оповещение</small></div>
      <strong>→</strong>
    </button>

    <!--
      IMPORTANT:
      The staff sidebar has overflow:auto. Rendering the modal inside it causes
      position:fixed to be visually clipped by the sidebar in some browsers.
      Teleport moves the confirmation layer directly under <body>, so it always
      covers the full viewport.
    -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="open" class="staffCodeBlueOverlay staffCodeBlueOverlayViewport" role="dialog" aria-modal="true" aria-label="Подтверждение Code Blue" @click.self="close">
          <section class="staffCodeBlueModal">
            <header>
              <div class="staffCodeBlueModalMark">✚</div>
              <div><small>EMERGENCY PAGE</small><h2>Объявить Code Blue</h2></div>
              <button type="button" aria-label="Закрыть" @click="close">×</button>
            </header>

            <div class="codeBlueConfirmProgress">
              <span v-for="index in 3" :key="index" :class="{active:index<=step}">
                <b>{{ index }}</b><small>подтверждение</small>
              </span>
            </div>

            <div class="codeBlueWarningCard">
              <span>⚠</span>
              <p>{{ warnings[step] }}</p>
            </div>

            <div v-if="step === 1" class="codeBlueConfirmBody">
              <label>
                Локация
                <select v-model="locationChoice" autofocus>
                  <option value="">Выберите локацию</option>
                  <option v-for="item in locations" :key="item">{{ item }}</option>
                </select>
              </label>
              <label v-if="locationChoice === 'Другая локация'">
                Точная локация
                <input v-model="customLocation" placeholder="Например: Ward 3, Room 312" />
              </label>
            </div>

            <div v-else-if="step === 2" class="codeBlueConfirmSummary">
              <span>ЛОКАЦИЯ ОПОВЕЩЕНИЯ</span>
              <b>{{ location }}</b>
              <p>Проверьте написание. Эта локация будет показана крупным текстом всем получателям оповещения.</p>
            </div>

            <div v-else class="codeBlueConfirmBody">
              <div class="codeBlueConfirmSummary final">
                <span>ФИНАЛЬНАЯ ПРОВЕРКА</span>
                <b>{{ location }}</b>
              </div>
              <label>
                Введите <strong>КОД СИНИЙ</strong> для третьего подтверждения
                <input v-model="finalPhrase" autocomplete="off" placeholder="КОД СИНИЙ" @keyup.enter="next" />
              </label>
            </div>

            <footer>
              <button class="staffSecondary" type="button" @click="close">Отмена</button>
              <button class="codeBlueConfirmButton" type="button" @click="next">
                {{ step < 3 ? `Подтвердить ${step}/3` : 'Объявить CODE BLUE' }}
              </button>
            </footer>
          </section>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
