<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { clearAmberAlert, getActiveAmberAlert, subscribeAmberAlert, triggerAmberAlert } from '../composables/useAmberAlert'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast', 'triggered'])
const { state, recordAmberAlert, recordAmberClear } = useClinicStore()

const open = ref(false)
const step = ref(1)
const source = ref('database')
const selectedChildId = ref('')
const finalPhrase = ref('')
const activeAlert = ref(getActiveAmberAlert())
let unsubscribe

const form = reactive({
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
  publicNote: 'Если у вас есть информация, передайте её сотрудникам экстренных служб.',
})

const selectedChild = computed(() =>
  state.shelter.children.find((child) => child.id === selectedChildId.value) || null,
)

function currentActor() {
  return localStorage.getItem('pillbox_staff_actor_v1')?.trim() || 'Сотрудник'
}

const warnings = {
  1: 'Amber Alert является публичным экстренным оповещением. Убедитесь, что данные ребёнка и обстоятельства исчезновения указаны корректно.',
  2: 'После публикации информация будет передана всем подключённым пользователям и появится на главной странице сайта. Публичный Amber Alert работает полностью без фотографий и изображений.',
  3: 'ПОСЛЕДНЕЕ ПРЕДУПРЕЖДЕНИЕ. Несанкционированный или ложный Amber Alert фиксируется в журнале системы и может повлечь последствия для сотрудника.',
}

function resetForm() {
  source.value = state.shelter.children.length ? 'database' : 'manual'
  selectedChildId.value = ''
  finalPhrase.value = ''
  Object.assign(form, {
    name: '',
    dob: '',
    sex: '',
    height: '',
    hair: '',
    eyes: '',
    identifyingMarks: '',
    clothing: '',
    lastSeenLocation: '',
    lastSeenAt: new Date().toISOString().slice(0, 16),
    circumstances: '',
    publicNote: 'Если у вас есть информация, передайте её сотрудникам экстренных служб.',
  })
}

function begin() {
  resetForm()
  step.value = 1
  open.value = true
}

function close() {
  open.value = false
  step.value = 1
  finalPhrase.value = ''
}

function importChild() {
  const child = selectedChild.value
  if (!child) return
  Object.assign(form, {
    name: child.name || '',
    dob: child.dob || '',
    sex: child.sex || '',
    height: child.height || '',
    hair: child.hair || '',
    eyes: child.eyes || '',
    identifyingMarks: child.identifyingMarks || '',
    clothing: child.typicalClothing || '',
  })
}

function switchSource(next) {
  source.value = next
  if (next === 'manual') {
    selectedChildId.value = ''
    Object.assign(form, {
      name: '',
      dob: '',
      sex: '',
      height: '',
      hair: '',
      eyes: '',
      identifyingMarks: '',
      clothing: '',
    })
  }
}

function validate() {
  if (!form.name.trim()) {
    emit('toast', 'Укажите ФИО ребёнка')
    return false
  }
  if (!form.lastSeenLocation.trim()) {
    emit('toast', 'Укажите последнее известное местонахождение')
    return false
  }
  if (!form.lastSeenAt) {
    emit('toast', 'Укажите время, когда ребёнка видели в последний раз')
    return false
  }
  return true
}

function next() {
  if (!validate()) return

  if (step.value < 3) {
    step.value += 1
    return
  }

  if (finalPhrase.value.trim().toUpperCase() !== 'АМБЕР АЛЕРТ') {
    emit('toast', 'Для финального подтверждения введите «АМБЕР АЛЕРТ»')
    return
  }

  const event = triggerAmberAlert({
    child: {
      id: selectedChild.value?.id || '',
      name: form.name,
      dob: form.dob,
      sex: form.sex,
      height: form.height,
      hair: form.hair,
      eyes: form.eyes,
      identifyingMarks: form.identifyingMarks,
    },
    clothing: form.clothing,
    lastSeenLocation: form.lastSeenLocation,
    lastSeenAt: form.lastSeenAt,
    circumstances: form.circumstances,
    publicNote: form.publicNote,
    source: source.value,
  }, currentActor())

  recordAmberAlert?.(event, currentActor())
  activeAlert.value = event
  emit('triggered', event)
  emit('toast', `AMBER ALERT объявлен: ${form.name}`)
  close()
}

function endAlert() {
  const current = activeAlert.value
  if (!current) return
  if (!window.confirm(`Завершить активный Amber Alert для «${current.child?.name || 'ребёнка'}»?`)) return

  const clearEvent = clearAmberAlert(currentActor())
  if (clearEvent) {
    recordAmberClear?.(current, currentActor())
    activeAlert.value = null
    emit('toast', 'Amber Alert завершён')
  }
}

function onKeydown(event) {
  if (!open.value) return
  if (event.key === 'Escape') close()
}

watch(selectedChildId, () => {
  if (source.value === 'database') importChild()
})

watch(open, (value) => {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('amber-confirm-open', value)
  document.body.classList.toggle('amber-confirm-open', value)
  if (value) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
})

onMounted(() => {
  unsubscribe = subscribeAmberAlert((event) => {
    activeAlert.value = event
  })
})

onBeforeUnmount(() => {
  unsubscribe?.()
  window.removeEventListener('keydown', onKeydown)
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('amber-confirm-open')
    document.body.classList.remove('amber-confirm-open')
  }
})
</script>

<template>
  <div class="staffAmberWrap">
    <button class="staffAmberButton" type="button" @click="begin">
      <span class="amberButtonIcon">!</span>
      <div><b>AMBER ALERT</b><small>Публичное оповещение о ребёнке</small></div>
      <strong>→</strong>
    </button>

    <div v-if="activeAlert" class="staffAmberActive">
      <span>АКТИВЕН</span>
      <div>
        <b>{{ activeAlert.child?.name }}</b>
        <small>{{ activeAlert.lastSeenLocation }}</small>
      </div>
      <button type="button" @click="endAlert">Завершить</button>
    </div>

    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="open" class="staffAmberOverlay" role="dialog" aria-modal="true" aria-label="Подтверждение Amber Alert" @click.self="close">
          <section class="staffAmberModal">
            <header>
              <div class="staffAmberModalMark">!</div>
              <div><small>PUBLIC SAFETY ALERT</small><h2>Объявить Amber Alert</h2></div>
              <button type="button" aria-label="Закрыть" @click="close">×</button>
            </header>

            <div class="amberConfirmProgress">
              <span v-for="index in 3" :key="index" :class="{active:index<=step}">
                <b>{{ index }}</b><small>подтверждение</small>
              </span>
            </div>

            <div class="amberWarningCard">
              <span>⚠</span>
              <p>{{ warnings[step] }}</p>
            </div>

            <div v-if="step===1" class="amberConfirmBody">
              <div class="amberSourceSwitch">
                <button type="button" :class="{active:source==='database'}" @click="switchSource('database')">Из базы приюта</button>
                <button type="button" :class="{active:source==='manual'}" @click="switchSource('manual')">Ввести вручную</button>
              </div>

              <label v-if="source==='database'">
                Карта ребёнка
                <select v-model="selectedChildId">
                  <option value="">Выберите ребёнка</option>
                  <option v-for="child in state.shelter.children" :key="child.id" :value="child.id">{{ child.name }} — {{ child.id }}</option>
                </select>
              </label>

              <div class="amberFormGrid">
                <label>ФИО<input v-model="form.name" required /></label>
                <label>Дата рождения<input v-model="form.dob" type="date" /></label>
                <label>Пол<select v-model="form.sex"><option value="">—</option><option>М</option><option>Ж</option><option>Другое</option></select></label>
                <label>Рост<input v-model="form.height" placeholder="Например: 145 см" /></label>
                <label>Волосы<input v-model="form.hair" /></label>
                <label>Глаза<input v-model="form.eyes" /></label>
              </div>

              <label>Особые приметы<textarea v-model="form.identifyingMarks" rows="2"></textarea></label>
              <label>Одежда / во что был одет<textarea v-model="form.clothing" rows="2"></textarea></label>

              <div class="amberFormGrid twoCols">
                <label>Последнее место<input v-model="form.lastSeenLocation" required placeholder="Например: Mount Zonah / Legion Square" /></label>
                <label>Последний раз видели<input v-model="form.lastSeenAt" type="datetime-local" required /></label>
              </div>

              <label>Обстоятельства<textarea v-model="form.circumstances" rows="3" placeholder="Краткая информация для публичного оповещения"></textarea></label>
              <label>Текст для посетителей<textarea v-model="form.publicNote" rows="2"></textarea></label>
            </div>

            <div v-else-if="step===2" class="amberConfirmSummary">
              <span>ПРОВЕРКА ДАННЫХ</span>
              <h3>{{ form.name }}</h3>
              <div>
                <p><b>Последнее место:</b> {{ form.lastSeenLocation }}</p>
                <p><b>Время:</b> {{ form.lastSeenAt ? new Date(form.lastSeenAt).toLocaleString('ru-RU') : '—' }}</p>
                <p><b>Одежда:</b> {{ form.clothing || 'не указана' }}</p>
              </div>
              <small>Публичный Amber Alert отображается полностью без фотографий. Будут показаны только текстовые данные и служебное оформление.</small>
            </div>

            <div v-else class="amberConfirmBody">
              <div class="amberConfirmSummary final">
                <span>ФИНАЛЬНАЯ ПРОВЕРКА</span>
                <h3>{{ form.name }}</h3>
                <p>{{ form.lastSeenLocation }}</p>
              </div>
              <label>
                Введите <strong>АМБЕР АЛЕРТ</strong> для третьего подтверждения
                <input v-model="finalPhrase" autocomplete="off" placeholder="АМБЕР АЛЕРТ" @keyup.enter="next" />
              </label>
            </div>

            <footer>
              <button class="staffSecondary" type="button" @click="close">Отмена</button>
              <button class="amberConfirmButton" type="button" @click="next">
                {{ step < 3 ? `Подтвердить ${step}/3` : 'ОБЪЯВИТЬ AMBER ALERT' }}
              </button>
            </footer>
          </section>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
