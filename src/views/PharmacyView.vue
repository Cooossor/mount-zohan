<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { pharmacyProducts } from '../data/pharmacy'
import { useClinicStore } from '../composables/useClinicStore'
import { usePatientAuth } from '../composables/usePatientAuth'
import { createPrescriptionRequest } from '../composables/usePrescriptionRequests'

const emit = defineEmits(['toast'])
const { state, findPromoCode, promoCodeStatus, addPharmacyOrder } = useClinicStore()
const { currentAccount } = usePatientAuth()

const CART_KEY = 'pillbox_cart_v1'
const AGE_KEY = 'pillbox_adult_18_confirmed_v1'

function loadCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
    return Array.isArray(stored)
      ? stored.filter((item) => Number.isFinite(Number(item.id)) && Number(item.qty) > 0).map((item) => ({ id: Number(item.id), qty: Math.max(1, Math.floor(Number(item.qty))) }))
      : []
  } catch { return [] }
}

const search = ref('')
const category = ref('all')
const sort = ref('name')
const cart = ref(loadCart())
const adultUnlocked = ref(localStorage.getItem(AGE_KEY) === '1')
const ageGateOpen = ref(false)
const cartModalOpen = ref(false)
const prescriptionModalOpen = ref(false)
const prescriptionBusy = ref(false)
const prescriptionMessage = ref('')
const prescriptionForm = reactive({ fullName: '', phone: '', documentNumber: '', medication: '', dosage: '', comment: '' })
const promoInput = ref('')
const appliedPromo = ref(null)
const promoMessage = ref('')
const orderForm = reactive({ name: '', phone: '', discord: '', comment: '' })

watch(cart, (value) => localStorage.setItem(CART_KEY, JSON.stringify(value)), { deep: true })
watch(cartModalOpen, (isOpen) => window.dispatchEvent(new CustomEvent('mz:pharmacy-cart-visibility', { detail: { open: isOpen } })))

const categories = computed(() =>
  [...new Set(pharmacyProducts.map((product) => product.category))].sort((a, b) => a.localeCompare(b, 'ru')),
)
const visibleCategories = computed(() => categories.value.filter((item) => item !== '18+ Wellness'))

const filteredProducts = computed(() => {
  const query = search.value.trim().toLowerCase()
  const list = pharmacyProducts.filter((product) => {
    if (product.adult && !adultUnlocked.value) return false
    const text = `${product.name} ${product.active} ${product.form} ${product.category}`.toLowerCase()
    return (!query || text.includes(query)) && (category.value === 'all' || product.category === category.value)
  })
  return [...list].sort((a, b) => {
    if (sort.value === 'asc') return a.price - b.price
    if (sort.value === 'desc') return b.price - a.price
    return a.name.localeCompare(b.name)
  })
})

const cartDetails = computed(() =>
  cart.value
    .map((item) => ({ ...item, product: pharmacyProducts.find((product) => product.id === item.id) }))
    .filter((item) => item.product),
)
const cartCount = computed(() => cart.value.reduce((sum, item) => sum + item.qty, 0))
const cartSubtotal = computed(() => cartDetails.value.reduce((sum, item) => sum + item.product.price * item.qty, 0))

const appliedPromoValid = computed(() => {
  if (!appliedPromo.value) return false
  if (appliedPromo.value.kind === 'code') {
    return promoCodeStatus(appliedPromo.value.record) === 'Активен'
      && cartSubtotal.value >= Number(appliedPromo.value.record.minSubtotal || 0)
  }
  return appliedPromo.value.kind === 'promotion' && Boolean(appliedPromo.value.record.active)
})
const discountPercent = computed(() =>
  appliedPromoValid.value ? Math.min(40, Number(appliedPromo.value.record.discount || 0)) : 0,
)
const discountAmount = computed(() => cartSubtotal.value * discountPercent.value / 100)
const cartTotal = computed(() => Math.max(0, cartSubtotal.value - discountAmount.value))

function money(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value || 0))
}

function add(id) {
  const item = cart.value.find((entry) => entry.id === id)
  if (item) item.qty += 1
  else cart.value.push({ id, qty: 1 })
  emit('toast', 'Добавлено в корзину')
}

function changeQty(id, delta) {
  const item = cart.value.find((entry) => entry.id === id)
  if (!item) return
  item.qty += delta
  cart.value = cart.value.filter((entry) => entry.qty > 0)
}

function applyPromoCode() {
  const code = promoInput.value.trim().toUpperCase().replace(/\s+/g, '')
  promoMessage.value = ''
  appliedPromo.value = null

  if (!code) {
    promoMessage.value = 'Введите промокод'
    return
  }

  const staffCode = findPromoCode(code)
  if (staffCode) {
    const status = promoCodeStatus(staffCode)
    if (status !== 'Активен') {
      promoMessage.value = status === 'Истёк' ? 'Срок действия промокода истёк' : 'Промокод отключён'
      return
    }
    if (cartSubtotal.value < Number(staffCode.minSubtotal || 0)) {
      promoMessage.value = `Минимальная сумма корзины: ${money(staffCode.minSubtotal)}`
      return
    }
    appliedPromo.value = { kind: 'code', record: staffCode }
    promoMessage.value = `Промокод применён: −${staffCode.discount}%`
    return
  }

  const publicPromo = state.promotions.find(
    (item) => item.active && String(item.code || '').toUpperCase() === code,
  )
  if (publicPromo) {
    appliedPromo.value = { kind: 'promotion', record: publicPromo }
    promoMessage.value = `Акция применена: −${Math.min(40, Number(publicPromo.discount || 0))}%`
    return
  }

  promoMessage.value = 'Промокод не найден'
}

function clearPromo() {
  appliedPromo.value = null
  promoInput.value = ''
  promoMessage.value = ''
}

function submitPharmacyOrder() {
  if (!cartDetails.value.length) {
    emit('toast', 'Сначала добавьте товары в корзину')
    return
  }
  if (!orderForm.name.trim() || !orderForm.phone.trim()) {
    emit('toast', 'Укажите имя и номер телефона для связи')
    return
  }

  const order = addPharmacyOrder({
    name: orderForm.name.trim(),
    phone: orderForm.phone.trim(),
    discord: orderForm.discord.trim(),
    comment: orderForm.comment.trim(),
    items: cartDetails.value.map((item) => ({
      id: item.id,
      name: item.product.name,
      category: item.product.category,
      price: item.product.price,
      qty: item.qty,
    })),
    subtotal: Number(cartSubtotal.value.toFixed(2)),
    discount: Number(discountAmount.value.toFixed(2)),
    total: Number(cartTotal.value.toFixed(2)),
    promoCode: appliedPromo.value?.record?.code || '',
  })

  cart.value = []
  clearPromo()
  Object.assign(orderForm, { name: '', phone: '', discord: '', comment: '' })
  cartModalOpen.value = false
  emit('toast', `Заявка ${order.id} отправлена сотрудникам аптеки`)
}


function openPrescriptionRequest() {
  prescriptionMessage.value = ''
  prescriptionForm.fullName = currentAccount.value?.fullName || ''
  prescriptionForm.phone = currentAccount.value?.phone || ''
  prescriptionForm.documentNumber = ''
  prescriptionForm.medication = ''
  prescriptionForm.dosage = ''
  prescriptionForm.comment = ''
  prescriptionModalOpen.value = true
}

async function submitPrescriptionRequest() {
  prescriptionMessage.value = ''
  const fullName = currentAccount.value?.fullName || prescriptionForm.fullName
  const phone = prescriptionForm.phone || currentAccount.value?.phone
  if (!fullName?.trim() || !phone?.trim() || !prescriptionForm.medication.trim()) {
    prescriptionMessage.value = 'Заполните ФИО, телефон и название препарата.'
    return
  }
  prescriptionBusy.value = true
  try {
    const result = await createPrescriptionRequest({
      fullName,
      phone,
      documentNumber: prescriptionForm.documentNumber,
      patientUsername: currentAccount.value?.username || '',
      patientAccountId: currentAccount.value?.id || '',
      patientId: currentAccount.value?.patientId || '',
      medication: prescriptionForm.medication,
      dosage: prescriptionForm.dosage,
      comment: prescriptionForm.comment,
      source: currentAccount.value ? 'patient-portal' : 'pharmacy-page',
    })
    prescriptionMessage.value = `Заявка ${result.request.id} отправлена на проверку медицинской карты.`
    emit('toast', 'Заявка на рецептурный препарат отправлена')
    prescriptionModalOpen.value = false
  } catch (error) {
    prescriptionMessage.value = error.message
  } finally {
    prescriptionBusy.value = false
  }
}

function requestAdult() {
  if (adultUnlocked.value) {
    category.value = '18+ Wellness'
    return
  }
  ageGateOpen.value = true
}

function confirmAdult() {
  adultUnlocked.value = true
  localStorage.setItem(AGE_KEY, '1')
  ageGateOpen.value = false
  category.value = '18+ Wellness'
  emit('toast', 'Раздел 18+ открыт')
}

function denyAdult() {
  ageGateOpen.value = false
  if (category.value === '18+ Wellness') category.value = 'all'
}
</script>

<template>
  <section class="page active pharmacyV6">
    <div class="shell pageHead">
      <div>
        <span class="kicker">MOUNT ZONAH PHARMACY</span>
        <h1>Аптека</h1>
        <p>Безрецептурные препараты, медицинские аксессуары, уход и wellness-категории.</p>
      </div>
      <div class="pharmacyHeaderActions"><div class="priceNote"><small>ПРАВИЛО ЦЕНЫ</small><b>LA retail × 4</b><span>каталожная модель</span></div><button class="pharmacyRxRequestButton" type="button" @click="openPrescriptionRequest"><span>Rx</span><div><b>Запросить рецептурный препарат</b><small>Проверка медицинской карты сотрудником</small></div></button></div>
    </div>

    <div class="shell pharmacyCategoryRail">
      <button :class="{active:category==='all'}" @click="category='all'"><span>✚</span><b>Все товары</b><small>Полный каталог</small></button>
      <button v-for="item in visibleCategories.slice(0,8)" :key="item" :class="{active:category===item}" @click="category=item"><span>◌</span><b>{{ item }}</b><small>Открыть категорию</small></button>
      <button class="adultCategoryButton" :class="{active:category==='18+ Wellness'}" @click="requestAdult"><span>18+</span><b>Private Wellness</b><small>Только для совершеннолетних</small></button>
    </div>

    <div class="shell pharmacyLayout pharmacyLayoutModalCart">
      <div>
        <div class="toolbar">
          <label class="search"><span>⌕</span><input v-model="search" placeholder="Поиск по названию или веществу" /></label>
          <select v-model="category" @change="category === '18+ Wellness' && !adultUnlocked ? requestAdult() : null">
            <option value="all">Все категории</option>
            <option v-for="item in visibleCategories" :key="item" :value="item">{{ item }}</option>
            <option v-if="adultUnlocked" value="18+ Wellness">18+ Wellness</option>
          </select>
          <select v-model="sort"><option value="name">По названию</option><option value="asc">Сначала дешевле</option><option value="desc">Сначала дороже</option></select>
        </div>

        <div class="catalogMeta">
          <span>{{ filteredProducts.length }} товаров</span>
          <span class="greenBadge">Без рецепта</span>
          <span v-if="category==='18+ Wellness'" class="adultBadge">18+ • приватная категория</span>
        </div>

        <div v-if="category==='18+ Wellness'" class="adultWellnessIntro">
          <div><span>18+</span><div><b>Private Wellness</b><p>Небольшая подборка товаров для взрослых в контексте интимного wellness и ухода. Изображения намеренно размыты и нейтрализованы.</p></div></div>
        </div>

        <div class="productGrid">
          <article v-for="product in filteredProducts" :key="product.id" class="product productWithImage" :class="{adultProduct:product.adult}">
            <div class="productPhoto" :class="{adultCensored:product.adult}">
              <template v-if="product.adult">
                <div class="adultCensorVisual">
                  <div class="adultBlurStage"><span :class="['adultBlurObject', product.adultVisual]"></span></div>
                  <div class="adultCensorCaption"><span>18+</span><b>PRIVATE WELLNESS</b><small>размытая нейтральная форма товара</small></div>
                </div>
              </template>
              <template v-else>
                <img :src="product.image" :alt="product.name" loading="lazy" decoding="async" referrerpolicy="no-referrer" @error="$event.currentTarget.classList.add('imageFailed')" />
                <span class="productPhotoFallback">{{ product.icon }}</span>
              </template>
            </div>
            <div class="productTop"><span class="tag">{{ product.adult ? '18+ Wellness' : product.category }}</span></div>
            <h3>{{ product.name }}</h3>
            <p>{{ product.active }} • {{ product.form }}</p>
            <div class="productFoot"><div><b>{{ money(product.price) }}</b><small>LA base {{ money(product.la) }} × 4</small></div><button class="add" type="button" @click="add(product.id)">+</button></div>
          </article>
          <div v-if="!filteredProducts.length" class="empty">Ничего не найдено</div>
        </div>
      </div>
    </div>

    <button class="floatingCartButton" type="button" @click="cartModalOpen=true">
      <span>▤</span><div><b>Корзина</b><small>{{ cartCount }} товаров • {{ money(cartTotal) }}</small></div><strong>{{ cartCount }}</strong>
    </button>

    <Transition name="modal-fade">
      <div v-if="cartModalOpen" class="cartModalOverlay" @click.self="cartModalOpen=false">
        <section class="cartModal">
          <header><div><small>MOUNT ZONAH PHARMACY</small><h2>Корзина</h2></div><button type="button" @click="cartModalOpen=false">×</button></header>
          <div class="cartModalBody">
            <div class="cartModalItems">
              <div v-if="!cartDetails.length" class="empty cartModalEmpty">Корзина пока пустая</div>
              <article v-for="item in cartDetails" :key="item.id">
                <div class="cartModalThumb" :class="{adult:item.product.adult}"><span v-if="item.product.adult">18+</span><img v-else :src="item.product.image" alt="" /></div>
                <div><b>{{ item.product.name }}</b><small>{{ item.product.category }} • {{ money(item.product.price) }} / шт.</small></div>
                <div class="qty"><button @click="changeQty(item.id,-1)">−</button><span>{{item.qty}}</span><button @click="changeQty(item.id,1)">+</button></div>
                <strong>{{ money(item.product.price * item.qty) }}</strong>
              </article>
            </div>

            <aside class="cartCheckout">
              <div class="cartCheckoutPromo">
                <span>ПРОМОКОД</span>
                <div><input v-model="promoInput" placeholder="WELCOME35" @keyup.enter="applyPromoCode" /><button @click="applyPromoCode">Применить</button></div>
                <p :class="{success:appliedPromoValid}">{{ promoMessage || 'Можно использовать код из раздела «Акции» или код, созданный сотрудником.' }}</p>
                <button v-if="appliedPromo" class="clearPromoButton" @click="clearPromo">Убрать промокод</button>
              </div>

              <div class="cartCheckoutTotals">
                <div><span>Товары</span><b>{{ money(cartSubtotal) }}</b></div>
                <div v-if="discountPercent"><span>Скидка ({{discountPercent}}%)</span><b class="discount">−{{ money(discountAmount) }}</b></div>
                <div class="grand"><span>Итого</span><b>{{ money(cartTotal) }}</b></div>
              </div>

              <form class="pharmacyOrderForm" @submit.prevent="submitPharmacyOrder">
                <div class="pharmacyOrderFormHeading"><b>Оставить заявку</b><small>Сотрудник аптеки свяжется с вами для подтверждения наличия и времени получения.</small></div>
                <label>Имя и фамилия<input v-model="orderForm.name" autocomplete="name" placeholder="Как к вам обращаться" required /></label>
                <label>Телефон<input v-model="orderForm.phone" type="tel" autocomplete="tel" placeholder="Номер для связи" required /></label>
                <label>Discord или email <small>(необязательно)</small><input v-model="orderForm.discord" placeholder="Контакт для связи" /></label>
                <label>Комментарий <small>(необязательно)</small><textarea v-model="orderForm.comment" rows="2" placeholder="Пожелания по получению или уточнения"></textarea></label>
                <button class="primary full" type="submit" :disabled="!cartDetails.length">Отправить заявку</button>
              </form>
              <button class="secondary full" type="button" @click="cart=[];clearPromo()">Очистить корзину</button>
              <p class="micro">Это заявка на резервирование товаров, а не онлайн-оплата. Сотрудник подтвердит её отдельно.</p>
            </aside>
          </div>
        </section>
      </div>
    </Transition>

    <Transition name="modal-fade">
      <div v-if="prescriptionModalOpen" class="pharmacyRxOverlay" @click.self="prescriptionModalOpen=false">
        <form class="pharmacyRxModal" @submit.prevent="submitPrescriptionRequest">
          <header><div><small>MOUNT ZONAH • PRESCRIPTION REVIEW</small><h2>Запрос рецептурного препарата</h2><p>Заявка не является рецептом и сначала проходит проверку карты.</p></div><button type="button" @click="prescriptionModalOpen=false">×</button></header>
          <div class="pharmacyRxBody">
            <div v-if="currentAccount" class="pharmacyRxAccount"><span>✓</span><div><b>{{ currentAccount.fullName }}</b><small>Заявка из личного кабинета @{{ currentAccount.username }}</small></div></div>
            <label v-else>ФИО пациента<input v-model="prescriptionForm.fullName" required placeholder="Имя и фамилия"/></label>
            <label>Название препарата<input v-model="prescriptionForm.medication" required placeholder="Какой препарат требуется"/></label>
            <div class="pharmacyRxTwo"><label>Телефон<input v-model="prescriptionForm.phone" type="tel" required placeholder="Номер для связи"/></label><label>Номер документа / паспорта<input v-model="prescriptionForm.documentNumber" placeholder="Необязательно, если есть кабинет"/></label></div>
            <label>Дозировка / форма<input v-model="prescriptionForm.dosage" placeholder="Если известно"/></label>
            <label>Комментарий<textarea v-model="prescriptionForm.comment" rows="3" placeholder="Дополнительная информация"></textarea></label>
            <p v-if="prescriptionMessage" class="pharmacyRxMessage">{{ prescriptionMessage }}</p>
            <div class="pharmacyRxNotice">Перед одобрением сотрудник сверит данные пациента, медицинскую карту, историю назначений и противопоказания. Без подтверждённой карты заявка не может быть одобрена.</div>
          </div>
          <footer><button class="secondary" type="button" @click="prescriptionModalOpen=false">Отмена</button><button class="primary" :disabled="prescriptionBusy">{{ prescriptionBusy ? 'Отправляем…' : 'Отправить на проверку' }}</button></footer>
        </form>
      </div>
    </Transition>

    <Transition name="modal-fade">
      <div v-if="ageGateOpen" class="ageGateOverlay">
        <section class="ageGateModal">
          <button class="ageGateClose" @click="denyAdult">×</button>
          <div class="ageGateMark">18+</div>
          <span class="kicker">PRIVATE WELLNESS</span>
          <h2>Подтверждение возраста</h2>
          <p>Раздел содержит товары интимного wellness, предназначенные только для совершеннолетних посетителей.</p>
          <div class="ageGateActions"><button class="primary" @click="confirmAdult">Мне исполнилось 18 лет</button><button class="secondary" @click="denyAdult">Вернуться в аптеку</button></div>
          <small>Подтверждение сохраняется только в этом браузере.</small>
        </section>
      </div>
    </Transition>
  </section>
</template>
