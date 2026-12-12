<script setup>
import { computed, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast'])
const { state, updatePharmacyOrder } = useClinicStore()
const search = ref('')
const statuses = ['Новая', 'Принята', 'Готовится', 'Готова к выдаче', 'Выдана', 'Отменена']
const orders = computed(() => {
  const query = search.value.trim().toLowerCase()
  return state.pharmacyOrders.filter((order) =>
    !query || `${order.id} ${order.name} ${order.phone} ${order.items?.map((item) => item.name).join(' ')}`.toLowerCase().includes(query),
  )
})
const pendingCount = computed(() => state.pharmacyOrders.filter((order) => !['Выдана', 'Отменена'].includes(order.status)).length)

function money(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value || 0))
}

function dateLabel(value) {
  if (!value) return 'Дата не указана'
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function changeStatus(order, event) {
  updatePharmacyOrder(order.id, { status: event.target.value })
  emit('toast', `Статус заявки ${order.id} обновлён`)
}
</script>

<template>
  <section class="staffPage active pharmacyOrdersPage">
    <div class="staffPanel">
      <div class="staffPanelHead pharmacyOrdersHead">
        <div><small>АПТЕЧНЫЙ СЕРВИС</small><h3>Заявки аптеки</h3><p>Заявки на резервирование товаров, отправленные с публичной страницы аптеки.</p></div>
        <div class="pharmacyOrderCounter"><b>{{ pendingCount }}</b><span>активных заявок</span></div>
      </div>

      <label class="pharmacyOrdersSearch"><span>⌕</span><input v-model="search" placeholder="Поиск по номеру, имени, телефону или товару" /></label>

      <div v-if="orders.length" class="pharmacyOrdersList">
        <article v-for="order in orders" :key="order.id" class="pharmacyOrderStaffCard" :data-status="order.status">
          <header>
            <div><small>{{ order.id }} • {{ dateLabel(order.createdAt) }}</small><h4>{{ order.name }}</h4><p>☎ {{ order.phone }} <span v-if="order.discord">• {{ order.discord }}</span></p></div>
            <strong>{{ money(order.total) }}</strong>
          </header>
          <div class="pharmacyOrderStaffItems">
            <div v-for="item in order.items || []" :key="`${order.id}-${item.id}`"><span>{{ item.name }}</span><small>{{ item.qty }} × {{ money(item.price) }}</small></div>
          </div>
          <p v-if="order.comment" class="pharmacyOrderStaffComment">Комментарий: {{ order.comment }}</p>
          <footer>
            <span v-if="order.promoCode" class="pharmacyOrderPromo">Промокод: {{ order.promoCode }}</span>
            <label>Статус<select :value="order.status" @change="changeStatus(order, $event)"><option v-for="status in statuses" :key="status" :value="status">{{ status }}</option></select></label>
          </footer>
        </article>
      </div>
      <div v-else class="pharmacyOrdersEmpty"><span>▤</span><b>{{ search ? 'Заявки не найдены' : 'Заявок пока нет' }}</b><p>{{ search ? 'Измените поисковый запрос.' : 'Когда посетитель отправит заявку из корзины аптеки, она появится здесь.' }}</p></div>
    </div>
  </section>
</template>
