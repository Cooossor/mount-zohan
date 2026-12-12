<script setup>
const props = defineProps({ event: { type: Object, default: null } })

function ageFromDob(value) {
  if (!value) return ''
  const dob = new Date(`${value}T12:00:00`)
  if (Number.isNaN(dob.getTime())) return ''
  const now = new Date()
  let age = now.getFullYear() - dob.getFullYear()
  const month = now.getMonth() - dob.getMonth()
  if (month < 0 || (month === 0 && now.getDate() < dob.getDate())) age -= 1
  return age >= 0 ? `${age} лет` : ''
}

function formatDateTime(value) {
  if (!value) return 'не указано'
  return new Date(value).toLocaleString('ru-RU', {
    day:'2-digit',
    month:'2-digit',
    year:'numeric',
    hour:'2-digit',
    minute:'2-digit',
  })
}
</script>

<template>
  <Transition name="amber-public">
    <aside v-if="event" class="amberPublicPanel amberPublicPanelTextOnly" aria-live="assertive">
      <div class="amberPublicRail">
        <span class="amberPublicExclamation">!</span>
        <b>AMBER<br />ALERT</b>
        <small>PUBLIC SAFETY</small>
      </div>

      <div class="amberPublicContent amberPublicScrollable">
        <header>
          <div>
            <span>AMBER ALERT</span>
            <small>АКТИВНОЕ ПУБЛИЧНОЕ ОПОВЕЩЕНИЕ</small>
          </div>
          <b>ACTIVE</b>
        </header>

        <div class="amberPublicHeadline">
          <small>РОЗЫСК РЕБЁНКА</small>
          <h2>{{ event.child?.name }}</h2>
        </div>

        <div class="amberPublicMeta">
          <span v-if="ageFromDob(event.child?.dob)">{{ ageFromDob(event.child?.dob) }}</span>
          <span v-if="event.child?.sex">Пол: {{ event.child.sex }}</span>
          <span v-if="event.child?.height">Рост: {{ event.child.height }}</span>
          <span v-if="event.child?.hair">Волосы: {{ event.child.hair }}</span>
          <span v-if="event.child?.eyes">Глаза: {{ event.child.eyes }}</span>
        </div>

        <div class="amberPublicLastSeen">
          <small>ПОСЛЕДНИЙ РАЗ ВИДЕЛИ</small>
          <b>{{ event.lastSeenLocation }}</b>
          <span>{{ formatDateTime(event.lastSeenAt) }}</span>
        </div>

        <div class="amberPublicDetails">
          <p v-if="event.clothing"><strong>Одежда:</strong> {{ event.clothing }}</p>
          <p v-if="event.child?.identifyingMarks"><strong>Особые приметы:</strong> {{ event.child.identifyingMarks }}</p>
          <p v-if="event.circumstances"><strong>Обстоятельства:</strong> {{ event.circumstances }}</p>
        </div>

        <footer>
          <span>{{ event.publicNote }}</span>
          <small>Оповещение не блокирует сайт — навигация и страницы остаются доступными.</small>
        </footer>
      </div>
    </aside>
  </Transition>
</template>
