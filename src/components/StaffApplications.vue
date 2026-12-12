<script setup>
import { computed, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast'])
const { state, updateEmploymentApplication } = useClinicStore()
const search = ref('')
const statusFilter = ref('all')
const selected = ref(null)
const reviewerNote = ref('')

const statuses = ['Нуждается в подтверждении', 'В работе', 'Принята', 'Отклонена']

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return state.applications.filter((item) => {
    const matches = !q || `${item.fullName} ${item.discord} ${item.phone} ${item.desiredPosition}`.toLowerCase().includes(q)
    return matches && (statusFilter.value === 'all' || item.status === statusFilter.value)
  })
})

function openApplication(item) {
  selected.value = item
  reviewerNote.value = item.reviewerNote || ''
}

function closeApplication() { selected.value = null }

function setStatus(status) {
  if (!selected.value) return
  updateEmploymentApplication(selected.value.id, { status, reviewerNote: reviewerNote.value })
  selected.value = state.applications.find((item) => item.id === selected.value.id)
  emit('toast', `Статус заявления: ${status}`)
}

function saveNote() {
  if (!selected.value) return
  updateEmploymentApplication(selected.value.id, { reviewerNote: reviewerNote.value })
  emit('toast', 'Комментарий сохранён')
}

function formatDateTime(value) { return new Date(value).toLocaleString('ru-RU') }
</script>

<template>
  <section class="staffPage active applicationsPage">
    <div class="registryTitleRow">
      <div><span class="staffEyebrow">ОТДЕЛ КАДРОВ</span><h2>Заявления на трудоустройство</h2><p>Все заявления с публичной страницы появляются здесь автоматически.</p></div>
      <div class="registryCounters"><span>Всего <b>{{ state.applications.length }}</b></span><span>Новые <b>{{ state.applications.filter(a => a.status === 'Нуждается в подтверждении').length }}</b></span></div>
    </div>

    <div class="registryToolbar">
      <label class="registrySearch"><span>⌕</span><input v-model="search" placeholder="ФИО, Discord, телефон или должность" /></label>
      <select v-model="statusFilter"><option value="all">Все статусы</option><option v-for="status in statuses" :key="status">{{ status }}</option></select>
    </div>

    <div class="applicationCards" v-if="filtered.length">
      <button v-for="item in filtered" :key="item.id" type="button" class="applicationCard" @click="openApplication(item)">
        <div class="applicationAvatar">{{ item.fullName?.charAt(0)?.toUpperCase() }}</div>
        <div class="applicationMain"><small>{{ item.id }} • {{ formatDateTime(item.createdAt) }}</small><h3>{{ item.fullName }}</h3><p>{{ item.desiredPosition }}</p></div>
        <div class="applicationContact"><span>{{ item.phone }}</span><span>Discord: {{ item.discord }}</span></div>
        <span class="applicationStatus" :data-status="item.status">{{ item.status }}</span>
        <strong>→</strong>
      </button>
    </div>
    <div v-else class="registryEmpty">Заявлений с такими параметрами нет.</div>

    <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="selected" class="recordFullscreen applicationFullscreen">
        <header class="recordFullscreenTop">
          <button type="button" @click="closeApplication">← Реестр заявлений</button>
          <div><span>{{ selected.id }}</span><h2>{{ selected.fullName }}</h2></div>
          <span class="applicationStatus largeStatus" :data-status="selected.status">{{ selected.status }}</span>
        </header>

        <main class="applicationDetailGrid">
          <aside class="applicationProfilePanel">
            <div class="applicationBigAvatar">{{ selected.fullName?.charAt(0)?.toUpperCase() }}</div>
            <h3>{{ selected.fullName }}</h3><p>{{ selected.desiredPosition }}</p>
            <dl>
              <div><dt>Дата рождения</dt><dd>{{ selected.dob }}</dd></div>
              <div><dt>Телефон</dt><dd>{{ selected.phone }}</dd></div>
              <div><dt>Discord</dt><dd>{{ selected.discord }}</dd></div>
              <div><dt>Адрес</dt><dd>{{ selected.address }}</dd></div>
            </dl>
          </aside>

          <section class="applicationReviewPanel">
            <div class="applicationTextBlock"><span>ОПЫТ РАБОТЫ</span><p>{{ selected.experience }}</p></div>
            <div class="applicationTextBlock"><span>О СЕБЕ</span><p>{{ selected.about }}</p></div>
            <div class="applicationTextBlock punishmentReview"><span>(( СКРИНШОТ НАКАЗАНИЙ ))</span><img :src="selected.punishmentScreenshot" alt="Скриншот наказаний" /></div>
            <label class="reviewerNote">Комментарий сотрудника<textarea v-model="reviewerNote" rows="4" placeholder="Внутренний комментарий по заявлению"></textarea></label>
            <div class="applicationActions">
              <button type="button" class="statusNeeds" @click="setStatus('Нуждается в подтверждении')">Нуждается в подтверждении</button>
              <button type="button" class="statusWork" @click="setStatus('В работе')">В работу</button>
              <button type="button" class="statusAccept" @click="setStatus('Принята')">Принять</button>
              <button type="button" class="statusReject" @click="setStatus('Отклонена')">Отклонить</button>
              <button type="button" class="staffSecondary" @click="saveNote">Сохранить комментарий</button>
            </div>
          </section>
        </main>
      </div>
    </Transition>
    </Teleport>
  </section>
</template>
