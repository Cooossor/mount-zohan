<script setup>
import { computed, reactive, ref } from 'vue'
import { services } from '../data/services'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast'])
const {
  state,
  saveReceipt,
  deleteReceipt,
  patientById,
} = useClinicStore()

const now = new Date()
const today = now.toISOString().slice(0, 10)
const timeNow = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

const form = reactive({
  patientId: '',
  date: today,
  time: timeNow,
  employee: 'Сотрудник',
  paymentMethod: 'Наличные',
  insuranceCompany: '',
  policyNumber: '',
  status: 'Оплачен',
  discount: 0,
  notes: '',
})

const serviceId = ref('')
const items = ref([])
const search = ref('')
const selectedReceipt = ref(null)
const receiptDialog = ref(null)

const subtotal = computed(() =>
  items.value.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0),
)

const total = computed(() =>
  Math.max(0, subtotal.value - Number(form.discount || 0)),
)

const filteredReceipts = computed(() => {
  const query = search.value.trim().toLowerCase()
  return state.receipts.filter((receipt) => {
    const patient = patientById(receipt.patientId)
    return `${receipt.receiptNumber} ${patient?.name || receipt.patientName || ''} ${receipt.employee || ''} ${receipt.status || ''}`
      .toLowerCase()
      .includes(query)
  })
})

function money(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number(value || 0))
}

function addService() {
  const service = services.find((item) => item.id === serviceId.value)
  if (!service) {
    emit('toast', 'Выберите услугу')
    return
  }

  items.value.push({
    lineId: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
    serviceId: service.id,
    code: service.code,
    name: service.name,
    category: service.category,
    quantity: 1,
    unitPrice: service.price,
    variable: Boolean(service.variable),
  })

  serviceId.value = ''
}

function removeLine(lineId) {
  items.value = items.value.filter((item) => item.lineId !== lineId)
}

function reset() {
  Object.assign(form, {
    patientId: '',
    date: new Date().toISOString().slice(0, 10),
    time: timeNow,
    employee: 'Сотрудник',
    paymentMethod: 'Наличные',
    insuranceCompany: '',
    policyNumber: '',
    status: 'Оплачен',
    discount: 0,
    notes: '',
  })
  serviceId.value = ''
  items.value = []
}

function submit() {
  const patient = patientById(form.patientId)

  if (!patient) {
    emit('toast', 'Выберите пациента из базы')
    return
  }

  if (!items.value.length) {
    emit('toast', 'Добавьте хотя бы одну услугу')
    return
  }

  const preparedItems = items.value.map((item) => ({
    ...item,
    quantity: Number(item.quantity || 0),
    unitPrice: Number(item.unitPrice || 0),
    total: Number(item.quantity || 0) * Number(item.unitPrice || 0),
  }))

  const receipt = saveReceipt({
    ...form,
    patientName: patient.name,
    discount: Number(form.discount || 0),
    subtotal: subtotal.value,
    total: total.value,
    items: preparedItems,
  })

  reset()
  emit('toast', `Чек ${receipt.receiptNumber} сохранён в карте пациента`)
}

function view(receipt) {
  selectedReceipt.value = receipt
  receiptDialog.value?.showModal()
}

function remove(receipt) {
  if (window.confirm(`Удалить чек ${receipt.receiptNumber}?`)) {
    deleteReceipt(receipt.id)
  }
}

function printReceipt() {
  window.print()
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU')
}
</script>

<template>
  <section class="receiptsPage">
    <div class="receiptLayout">
      <form class="staffPanel staffForm receiptBuilder" @submit.prevent="submit">
        <div class="staffPanelHead">
          <div><small>НОВЫЙ ЧЕК</small><h3>Шаблон чека</h3></div>
          <span class="receiptHint">неограниченное число услуг</span>
        </div>

        <label>
          Пациент
          <select v-model="form.patientId" required>
            <option value="">{{ state.patients.length ? 'Выберите пациента' : 'Сначала создайте пациента' }}</option>
            <option v-for="patient in state.patients" :key="patient.id" :value="patient.id">
              {{ patient.name }} — {{ patient.id }}
            </option>
          </select>
        </label>

        <div class="two">
          <label>Дата<input v-model="form.date" type="date" required /></label>
          <label>Время<input v-model="form.time" type="time" required /></label>
        </div>

        <div class="two">
          <label>Сотрудник / кассир<input v-model="form.employee" /></label>
          <label>
            Статус
            <select v-model="form.status">
              <option>Оплачен</option>
              <option>Ожидает оплаты</option>
              <option>Частично оплачен</option>
              <option>Отменён</option>
            </select>
          </label>
        </div>

        <div class="two">
          <label>
            Способ оплаты
            <select v-model="form.paymentMethod">
              <option>Наличные</option>
              <option>Банковская карта</option>
              <option>Государственная страховка</option>
              <option>Частная страховка</option>
              <option>Государственный контракт</option>
              <option>Безналичный расчёт</option>
            </select>
          </label>
          <label>Скидка / корректировка, $<input v-model.number="form.discount" min="0" type="number" /></label>
        </div>

        <div class="two">
          <label>Страховая компания<input v-model="form.insuranceCompany" /></label>
          <label>Номер полиса<input v-model="form.policyNumber" /></label>
        </div>

        <div class="receiptServicePicker">
          <label>
            Услуга
            <select v-model="serviceId">
              <option value="">Выберите услугу из прайс-листа</option>
              <option v-for="service in services" :key="service.id" :value="service.id">
                {{ service.code }} — {{ service.name }} — {{ money(service.price) }}{{ service.variable ? ' (от)' : '' }}
              </option>
            </select>
          </label>
          <button class="staffPrimary" type="button" @click="addService">+ Добавить услугу</button>
        </div>

        <div class="receiptLines">
          <div v-if="!items.length" class="receiptLinesEmpty">Добавьте услуги — строки чека появятся здесь.</div>

          <article v-for="item in items" :key="item.lineId" class="receiptLine">
            <div class="receiptLineMain">
              <small>{{ item.code }} • {{ item.category }}</small>
              <b>{{ item.name }}</b>
              <span v-if="item.variable">Для услуги «от» цену можно скорректировать вручную.</span>
            </div>

            <label>Кол-во<input v-model.number="item.quantity" min="1" type="number" /></label>
            <label>Цена<input v-model.number="item.unitPrice" min="0" type="number" /></label>
            <strong>{{ money(item.quantity * item.unitPrice) }}</strong>
            <button class="receiptRemove" type="button" @click="removeLine(item.lineId)">×</button>
          </article>
        </div>

        <label>Примечание к чеку<textarea v-model="form.notes" rows="3"></textarea></label>

        <div class="receiptTotals">
          <div><span>Подытог</span><b>{{ money(subtotal) }}</b></div>
          <div><span>Скидка / корректировка</span><b>− {{ money(form.discount) }}</b></div>
          <div class="receiptGrandTotal"><span>Итого</span><b>{{ money(total) }}</b></div>
        </div>

        <div class="formActions">
          <button class="staffPrimary" type="submit">Добавить чек</button>
          <button class="staffSecondary" type="button" @click="reset">Очистить шаблон</button>
        </div>
      </form>

      <div class="staffPanel receiptArchive">
        <div class="staffPanelHead patientHead">
          <div><small>АРХИВ</small><h3>Чеки пациентов</h3></div>
          <label class="staffSearch"><span>⌕</span><input v-model="search" placeholder="Чек или пациент" /></label>
        </div>

        <table v-if="filteredReceipts.length" class="dataTable">
          <thead>
            <tr><th>ЧЕК</th><th>ПАЦИЕНТ</th><th>ДАТА</th><th>ПОЗИЦИЙ</th><th>ИТОГО</th><th>СТАТУС</th><th></th></tr>
          </thead>
          <tbody>
            <tr v-for="receipt in filteredReceipts" :key="receipt.id">
              <td><b>{{ receipt.receiptNumber }}</b></td>
              <td>{{ patientById(receipt.patientId)?.name || receipt.patientName || 'Пациент удалён' }}</td>
              <td>{{ formatDate(receipt.date) }} {{ receipt.time }}</td>
              <td>{{ receipt.items?.length || 0 }}</td>
              <td><b>{{ money(receipt.total) }}</b></td>
              <td><span class="recordStatus">{{ receipt.status }}</span></td>
              <td>
                <div class="rowActions">
                  <button type="button" @click="view(receipt)">Открыть</button>
                  <button class="danger" type="button" @click="remove(receipt)">Удалить</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-else class="empty" style="border:0">Чеков пока нет.</div>
      </div>
    </div>

    <dialog ref="receiptDialog" class="recordDialog receiptDialog">
      <button class="dialogClose noPrint" type="button" @click="receiptDialog?.close()">×</button>

      <div v-if="selectedReceipt" class="printableReceipt">
        <div class="receiptDocHead">
          <div>
            <small>MOUNT ZONAH MEDICAL CENTER</small>
            <h2>Медицинский чек</h2>
            <b>{{ selectedReceipt.receiptNumber }}</b>
          </div>
          <div class="receiptDocMark">✚</div>
        </div>

        <div class="receiptDocMeta">
          <div><span>Пациент</span><b>{{ patientById(selectedReceipt.patientId)?.name || selectedReceipt.patientName }}</b></div>
          <div><span>ID пациента</span><b>{{ selectedReceipt.patientId }}</b></div>
          <div><span>Дата и время</span><b>{{ formatDate(selectedReceipt.date) }} {{ selectedReceipt.time }}</b></div>
          <div><span>Сотрудник</span><b>{{ selectedReceipt.employee }}</b></div>
          <div><span>Оплата</span><b>{{ selectedReceipt.paymentMethod }}</b></div>
          <div><span>Статус</span><b>{{ selectedReceipt.status }}</b></div>
          <div><span>Страховая</span><b>{{ selectedReceipt.insuranceCompany || '—' }}</b></div>
          <div><span>Полис</span><b>{{ selectedReceipt.policyNumber || '—' }}</b></div>
        </div>

        <table class="receiptDocTable">
          <thead><tr><th>Код</th><th>Услуга</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>
          <tbody>
            <tr v-for="item in selectedReceipt.items" :key="item.lineId">
              <td>{{ item.code }}</td>
              <td>{{ item.name }}</td>
              <td>{{ item.quantity }}</td>
              <td>{{ money(item.unitPrice) }}</td>
              <td>{{ money(item.total) }}</td>
            </tr>
          </tbody>
        </table>

        <div class="receiptDocTotals">
          <div><span>Подытог</span><b>{{ money(selectedReceipt.subtotal) }}</b></div>
          <div><span>Скидка / корректировка</span><b>− {{ money(selectedReceipt.discount) }}</b></div>
          <div><span>ИТОГО</span><b>{{ money(selectedReceipt.total) }}</b></div>
        </div>

        <div v-if="selectedReceipt.notes" class="receiptDocNotes">
          <span>Примечание</span>
          <p>{{ selectedReceipt.notes }}</p>
        </div>

        <button class="staffPrimary noPrint" type="button" @click="printReceipt">Печать</button>
      </div>
    </dialog>
  </section>
</template>
