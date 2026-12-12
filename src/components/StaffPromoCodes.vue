<script setup>
import { computed, reactive, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast'])
const { state, addPromoCode, updatePromoCode, deletePromoCode, promoCodeStatus } = useClinicStore()

const search = ref('')
const form = reactive({
  code: '',
  discount: 10,
  minSubtotal: 0,
  expiresAt: '',
  description: '',
  active: true,
})

const filtered = computed(() => {
  const q = search.value.trim().toUpperCase()
  return state.promoCodes.filter((item) =>
    !q || `${item.code} ${item.description}`.toUpperCase().includes(q),
  )
})

function submit() {
  if (Number(form.discount) > 40) {
    emit('toast', 'Максимальная скидка — 40%')
    return
  }
  const created = addPromoCode({ ...form })
  if (!created) {
    emit('toast', 'Такой промокод уже существует')
    return
  }
  Object.assign(form, { code:'', discount:10, minSubtotal:0, expiresAt:'', description:'', active:true })
  emit('toast', `Промокод ${created.code} создан`)
}

function remove(item) {
  if (confirm(`Удалить промокод ${item.code}?`)) deletePromoCode(item.id)
}

function formatExpiry(value) {
  return value ? new Date(value).toLocaleString('ru-RU') : 'Без срока'
}
</script>

<template>
  <section class="staffPage active promoCodesPage">
    <div class="registryTitleRow">
      <div><span class="staffEyebrow">МАРКЕТИНГ</span><h2>Промокоды</h2><p>Скидочные коды для корзины аптеки. Максимальная скидка — 40%.</p></div>
      <div class="registryCounters"><span>Активно <b>{{ state.promoCodes.filter(c => promoCodeStatus(c) === 'Активен').length }}</b></span><span>Всего <b>{{ state.promoCodes.length }}</b></span></div>
    </div>

    <div class="promoCodeAdminLayout">
      <form class="staffPanel staffForm promoCodeEditor" @submit.prevent="submit">
        <div class="staffPanelHead"><div><small>НОВЫЙ КОД</small><h3>Создать промокод</h3></div></div>
        <label>Код<input v-model="form.code" required maxlength="24" placeholder="WELCOME20" style="text-transform:uppercase" /></label>
        <div class="two">
          <label>Скидка, %<input v-model.number="form.discount" type="number" min="1" max="40" required /></label>
          <label>Мин. сумма корзины<input v-model.number="form.minSubtotal" type="number" min="0" step="1" /></label>
        </div>
        <label>Действует до<input v-model="form.expiresAt" type="datetime-local" /></label>
        <label>Описание<textarea v-model="form.description" rows="4" placeholder="Например: скидка для нового пациента"></textarea></label>
        <label class="checkLabel"><input v-model="form.active" type="checkbox" /> Активировать сразу</label>
        <button class="staffPrimary">Создать промокод</button>
      </form>

      <div class="promoCodeAdminList">
        <label class="registrySearch"><span>⌕</span><input v-model="search" placeholder="Поиск промокода" /></label>
        <article v-for="item in filtered" :key="item.id" class="promoCodeAdminCard">
          <div class="promoCodeAdminMark">{{ item.discount }}%</div>
          <div><small>{{ promoCodeStatus(item) }}</small><h3>{{ item.code }}</h3><p>{{ item.description || 'Без описания' }}</p><span>Минимум: ${{ Number(item.minSubtotal || 0).toLocaleString('en-US') }} • {{ formatExpiry(item.expiresAt) }}</span></div>
          <div class="promoCodeAdminActions"><button @click="updatePromoCode(item.id,{active:!item.active})">{{ item.active ? 'Отключить' : 'Включить' }}</button><button class="danger" @click="remove(item)">Удалить</button></div>
        </article>
      </div>
    </div>
  </section>
</template>
