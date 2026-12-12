<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { faqSuggestions } from '../data/supportKnowledge'
import {
  getOrCreateSupportSessionId,
  getSupportName,
  requestSupportStaff,
  sendSupportUserMessage,
  setSupportName,
  subscribeSupport,
  subscribeSupportConnection,
} from '../composables/useSupportChat'

const open = ref(false)
const name = ref(getSupportName())
const draft = ref('')
const sessions = ref([])
const messagesEl = ref(null)
const connection = ref('connecting')
const showFaq = ref(true)
const pharmacyCartOpen = ref(false)

let stopSupport
let stopConnection

const sessionId = getOrCreateSupportSessionId()
const session = computed(() => sessions.value.find((item) => item.id === sessionId))
const messages = computed(() => session.value?.messages || [])

const status = computed(() => {
  if (connection.value === 'offline') return { text: 'Переподключение…', tone: 'offline' }
  if (session.value?.status === 'Нужен сотрудник') return { text: 'Ожидаем сотрудника', tone: 'waiting' }
  if (session.value?.status === 'Сотрудник отвечает') return { text: 'Сотрудник на связи', tone: 'staff' }
  if (session.value?.status === 'Закрыт') return { text: 'Диалог закрыт', tone: 'closed' }
  return { text: 'Справочник онлайн', tone: 'online' }
})

function scrollBottom() {
  nextTick(() => {
    if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight
  })
}

function submit(text = draft.value) {
  const clean = String(text || '').trim()
  if (!clean) return

  setSupportName(name.value)
  sendSupportUserMessage(clean, name.value)
  draft.value = ''
  showFaq.value = false
  scrollBottom()
}

function askSuggestion(question) {
  submit(question)
}

function callStaff() {
  requestSupportStaff(name.value)
  showFaq.value = false
  scrollBottom()
}

function toggle() {
  open.value = !open.value
  if (open.value) scrollBottom()
}

function onPharmacyCartVisibility(event) {
  pharmacyCartOpen.value = Boolean(event?.detail?.open)
  if (pharmacyCartOpen.value) open.value = false
}

onMounted(() => {
  window.addEventListener('mz:pharmacy-cart-visibility', onPharmacyCartVisibility)
  stopSupport = subscribeSupport((items) => {
    sessions.value = items
    scrollBottom()
  })
  stopConnection = subscribeSupportConnection((value) => {
    connection.value = value
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('mz:pharmacy-cart-visibility', onPharmacyCartVisibility)
  stopSupport?.()
  stopConnection?.()
})
</script>

<template>
  <div v-if="!pharmacyCartOpen" class="supportWidget supportWidgetV76">
    <button class="supportLauncher" type="button" @click="toggle">
      <span class="supportLauncherIcon">?</span>
      <div>
        <b>Поддержка Mount Zonah</b>
        <small><i :data-tone="status.tone"></i>{{ status.text }}</small>
      </div>
      <em v-if="messages.length">{{ messages.length }}</em>
    </button>

    <Transition name="support-pop">
      <section v-if="open" class="supportPanel supportPanelV76">
        <header>
          <div class="supportHeaderIdentity">
            <div class="supportLogoMini">✚</div>
            <div>
              <b>Mount Zonah Support</b>
              <small>Справочник клиники + сотрудники</small>
            </div>
          </div>

          <div class="supportHeaderActions">
            <span class="supportStatusBadge" :data-tone="status.tone">{{ status.text }}</span>
            <button type="button" aria-label="Закрыть чат" @click="open=false">×</button>
          </div>
        </header>

        <div class="supportIdentity">
          <label>
            <span>Ваше имя</span>
            <input v-model="name" placeholder="Посетитель" @change="setSupportName(name)" />
          </label>
          <button type="button" @click="callStaff">Позвать сотрудника</button>
        </div>

        <div ref="messagesEl" class="supportMessages">
          <div v-if="!messages.length" class="supportIntro supportIntroV76">
            <span class="supportIntroMark">✚</span>
            <div>
              <b>Чем помочь?</b>
              <p>Справочный бот отвечает только по базе Mount Zonah: цены, услуги, отделения, запись, аптека, акции и режим работы. Неизвестный вопрос автоматически уйдёт сотрудникам.</p>
            </div>
          </div>

          <div v-if="showFaq && messages.length < 2" class="supportFaqBlock">
            <small>ЧАСТЫЕ ВОПРОСЫ</small>
            <div>
              <button
                v-for="question in faqSuggestions"
                :key="question"
                type="button"
                @click="askSuggestion(question)"
              >
                {{ question }}
              </button>
            </div>
          </div>

          <article
            v-for="message in messages"
            :key="message.id"
            :data-sender="message.sender"
          >
            <small>
              {{ message.author }}
              •
              {{ new Date(message.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}) }}
            </small>
            <p class="supportMessageText">{{ message.text }}</p>
          </article>

          <div v-if="session?.status === 'Нужен сотрудник'" class="supportWaitingCard">
            <span>◷</span>
            <div>
              <b>Диалог передан сотрудникам</b>
              <p>Оставьте окно открытым или вернитесь позже — ответ появится в этой переписке.</p>
            </div>
          </div>
        </div>

        <div class="supportQuickRow">
          <button type="button" @click="showFaq=!showFaq">
            {{ showFaq ? 'Скрыть частые вопросы' : 'Частые вопросы' }}
          </button>
          <button type="button" @click="callStaff">Связаться с сотрудником</button>
        </div>

        <form class="supportComposer" @submit.prevent="submit()">
          <textarea
            v-model="draft"
            rows="2"
            placeholder="Напишите вопрос о клинике…"
            @keydown.enter.exact.prevent="submit()"
          ></textarea>
          <button type="submit">Отправить</button>
        </form>

        <footer>
          <span>Локальная база знаний Mount Zonah • справочный режим</span>
        </footer>
      </section>
    </Transition>
  </div>
</template>
