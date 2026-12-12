<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  closeSupportSession,
  returnSupportToFaq,
  sendSupportStaffMessage,
  subscribeSupport,
  subscribeSupportConnection,
} from '../composables/useSupportChat'

const emit = defineEmits(['toast'])

const sessions = ref([])
const selectedId = ref('')
const reply = ref('')
const search = ref('')
const filter = ref('all')
const connection = ref('connecting')

let stopSupport
let stopConnection

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return sessions.value.filter((session) => {
    const statusOk = filter.value === 'all' || session.status === filter.value
    const queryOk =
      !q
      || `${session.name} ${session.id} ${session.status} ${(session.messages || []).map((m) => m.text).join(' ')}`
        .toLowerCase()
        .includes(q)
    return statusOk && queryOk
  })
})

const selected = computed(() =>
  sessions.value.find((session) => session.id === selectedId.value)
  || filtered.value[0]
  || null,
)

const pending = computed(() => sessions.value.filter((session) => session.status === 'Нужен сотрудник'))
const active = computed(() => sessions.value.filter((session) => session.status !== 'Закрыт'))

const canned = [
  'Здравствуйте! Я сотрудник Mount Zonah. Чем могу помочь?',
  'Уточните, пожалуйста, название услуги или код из прайса.',
  'Проверяю информацию. Одну минуту.',
  'Для записи укажите удобную дату и специалиста через раздел «Запись».',
]

function actor() {
  return localStorage.getItem('pillbox_staff_actor_v1') || 'Сотрудник'
}

function send(text = reply.value) {
  const clean = String(text || '').trim()
  if (!selected.value || !clean) return
  sendSupportStaffMessage(selected.value.id, clean, actor())
  reply.value = ''
}

function closeTicket() {
  if (!selected.value) return
  if (!window.confirm(`Закрыть диалог с «${selected.value.name}»?`)) return
  closeSupportSession(selected.value.id)
  emit('toast', 'Диалог закрыт')
}

function returnToFaq() {
  if (!selected.value) return
  returnSupportToFaq(selected.value.id)
  emit('toast', 'Диалог возвращён справочному боту')
}

function selectSession(session) {
  selectedId.value = session.id
}

onMounted(() => {
  stopSupport = subscribeSupport((items) => {
    sessions.value = items
    if (!selectedId.value && items[0]) selectedId.value = items[0].id
  })

  stopConnection = subscribeSupportConnection((value) => {
    connection.value = value
  })
})

onBeforeUnmount(() => {
  stopSupport?.()
  stopConnection?.()
})
</script>

<template>
  <section class="staffPage active staffSupportPage staffSupportPageV76">
    <div class="registryTitleRow">
      <div>
        <span class="staffEyebrow">PATIENT COMMUNICATIONS</span>
        <h2>Центр поддержки</h2>
        <p>Справочный бот обрабатывает частые вопросы. Всё неизвестное автоматически попадает в очередь сотрудников.</p>
      </div>

      <div class="registryCounters">
        <span>Активно <b>{{ active.length }}</b></span>
        <span>Ожидают сотрудника <b>{{ pending.length }}</b></span>
        <span>Realtime <b>{{ connection === 'online' ? 'ON' : '—' }}</b></span>
      </div>
    </div>

    <div class="staffSupportToolbar">
      <label class="registrySearch">
        <span>⌕</span>
        <input v-model="search" placeholder="Имя, ID или текст диалога" />
      </label>

      <select v-model="filter">
        <option value="all">Все диалоги</option>
        <option value="Нужен сотрудник">Нужен сотрудник</option>
        <option value="Сотрудник отвечает">Сотрудник отвечает</option>
        <option value="FAQ-бот">FAQ-бот</option>
        <option value="Закрыт">Закрытые</option>
      </select>
    </div>

    <div class="staffSupportLayout staffSupportLayoutV76">
      <aside class="staffSupportSessions">
        <button
          v-for="session in filtered"
          :key="session.id"
          :class="{
            active:selected?.id===session.id,
            urgent:session.status==='Нужен сотрудник',
            closed:session.status==='Закрыт',
          }"
          @click="selectSession(session)"
        >
          <div class="supportSessionAvatar">{{ session.name?.charAt(0)?.toUpperCase() || '?' }}</div>
          <div class="supportSessionMain">
            <b>{{ session.name || 'Посетитель' }}</b>
            <small>{{ session.status }}</small>
            <p>{{ session.messages?.at(-1)?.text || 'Новый диалог' }}</p>
          </div>
          <div class="supportSessionSide">
            <span>{{ session.messages?.length || 0 }}</span>
            <small>{{ new Date(session.updatedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}) }}</small>
          </div>
        </button>

        <div v-if="!filtered.length" class="registryEmpty">Подходящих диалогов нет.</div>
      </aside>

      <section v-if="selected" class="staffSupportConversation staffSupportConversationV76">
        <header>
          <div class="staffSupportContact">
            <div class="supportSessionAvatar large">{{ selected.name?.charAt(0)?.toUpperCase() || '?' }}</div>
            <div>
              <small>{{ selected.id }}</small>
              <h3>{{ selected.name }}</h3>
              <p>
                <span :data-status="selected.status">{{ selected.status }}</span>
                • {{ selected.messages?.length || 0 }} сообщений
              </p>
            </div>
          </div>

          <div class="staffSupportHeaderActions">
            <button class="staffSecondary" @click="returnToFaq">Вернуть FAQ-боту</button>
            <button class="staffSecondary danger" @click="closeTicket">Закрыть</button>
          </div>
        </header>

        <div class="staffSupportMessages">
          <article
            v-for="message in selected.messages"
            :key="message.id"
            :data-sender="message.sender"
          >
            <small>{{ message.author }} • {{ new Date(message.at).toLocaleString('ru-RU') }}</small>
            <p>{{ message.text }}</p>
          </article>
        </div>

        <div class="staffCannedReplies">
          <button v-for="text in canned" :key="text" type="button" @click="send(text)">
            {{ text }}
          </button>
        </div>

        <form @submit.prevent="send()">
          <textarea v-model="reply" rows="3" placeholder="Ответ сотрудника в реальном времени…"></textarea>
          <button class="staffPrimary">Отправить ответ</button>
        </form>
      </section>

      <div v-else class="staffPanel registryEmpty">Выберите диалог.</div>
    </div>
  </section>
</template>
