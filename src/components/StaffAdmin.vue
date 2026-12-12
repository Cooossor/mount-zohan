<script setup>
import { computed, onMounted, ref } from 'vue'
import { loadStaffAccounts, updateStaffAccountAccess } from '../composables/useStaffAuth'

const props = defineProps({ staff: { type: Object, default: () => ({}) } })
const emit = defineEmits(['toast'])
const accounts = ref([])
const loading = ref(true)
const error = ref('')
const savingId = ref('')
const search = ref('')

const permissionOptions = [
  { id: 'dashboard', label: 'Дашборд' },
  { id: 'operations', label: 'Операционный центр' },
  { id: 'emergency', label: 'Экстренные алерты' },
  { id: 'calendar', label: 'Календарь' },
  { id: 'clinicStatus', label: 'Статус клиники' },
  { id: 'patients', label: 'Пациенты' },
  { id: 'research', label: 'Исследования' },
  { id: 'epicrisis', label: 'Эпикризы' },
  { id: 'prescriptions', label: 'Рецепты' },
  { id: 'prescriptionRequests', label: 'Проверка заявок на рецепты' },
  { id: 'staffServices', label: 'Услуги и прайс' },
  { id: 'infectionControl', label: 'Инфекционный контроль' },
  { id: 'news', label: 'Новости' },
  { id: 'gallery', label: 'Галерея' },
  { id: 'reviews', label: 'Отзывы' },
  { id: 'promotions', label: 'Акции' },
  { id: 'promoCodes', label: 'Промокоды' },
  { id: 'media', label: 'Медиацентр' },
  { id: 'support', label: 'Чат поддержки' },
  { id: 'receipts', label: 'Чеки' },
  { id: 'pharmacyOrders', label: 'Заявки аптеки' },
  { id: 'patientAccounts', label: 'Кабинеты и баланс' },
  { id: 'applications', label: 'Трудоустройство' },
  { id: 'personnel', label: 'Персонал' },
  { id: 'logistics', label: 'Снабжение и склад' },
  { id: 'payments', label: 'Выплаты' },
  { id: 'directory', label: 'Справочник' },
  { id: 'logs', label: 'Лог изменений' },
  { id: 'shelter', label: 'Приют' },
  { id: 'shelterChildren', label: 'База детей' },
  { id: 'shelterGuardians', label: 'База опекунов' },
]

const filteredAccounts = computed(() => {
  const query = search.value.trim().toLowerCase()
  if (!query) return accounts.value
  return accounts.value.filter((account) => `${account.fullName} ${account.username} ${account.id} ${account.status}`.toLowerCase().includes(query))
})

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    const result = await loadStaffAccounts()
    accounts.value = (result.staff || []).map((account) => ({ ...account, permissions: Array.isArray(account.permissions) ? [...account.permissions] : [] }))
  } catch (reason) {
    error.value = reason.message
  } finally {
    loading.value = false
  }
}

async function save(account) {
  savingId.value = account.id
  error.value = ''
  try {
    const result = await updateStaffAccountAccess(account.id, {
      status: account.status,
      permissions: account.permissions,
    })
    const index = accounts.value.findIndex((item) => item.id === account.id)
    if (index >= 0) accounts.value[index] = { ...result.staff, permissions: [...(result.staff.permissions || [])] }
    emit('toast', `Доступ сотрудника ${account.fullName} обновлён`)
  } catch (reason) {
    error.value = reason.message
  } finally {
    savingId.value = ''
  }
}

function setAll(account, enabled) {
  account.permissions = enabled ? permissionOptions.map((item) => item.id) : []
}

function revoke(account) {
  if (!window.confirm(`Отозвать доступ сотрудника ${account.fullName}?`)) return
  account.status = 'Заблокирован'
  account.permissions = []
  save(account)
}

onMounted(refresh)
</script>

<template>
  <section class="staffPage active staffAdminPage">
    <div class="registryTitleRow">
      <div><span class="staffEyebrow">ROOT ADMINISTRATION</span><h2>Управление доступом</h2><p>Только главный администратор может активировать аккаунты, назначать разделы и отзывать доступ. Для проверки рецептов выдайте сотруднику доступ к заявкам и медицинским картам.</p></div>
      <div class="registryCounters"><span>Учётных записей <b>{{ accounts.length }}</b></span><span>Активных <b>{{ accounts.filter((item) => item.status === 'Активен').length }}</b></span><span>Ожидают <b>{{ accounts.filter((item) => item.status === 'Ожидает активации').length }}</b></span></div>
    </div>

    <label class="registrySearch staffAdminSearch"><span>⌕</span><input v-model="search" placeholder="Поиск по ФИО, логину или ID"/></label>
    <div v-if="error" class="staffAccessError staffAdminError">{{ error }}</div>
    <div v-if="loading" class="staffAdminEmpty">Загружаем список сотрудников…</div>
    <div v-else-if="!filteredAccounts.length" class="staffAdminEmpty">Учётных записей пока нет.</div>

    <div v-else class="staffAdminList">
      <article v-for="account in filteredAccounts" :key="account.id" class="staffAdminCard" :class="{root:account.isAdmin}">
        <header>
          <div class="staffAdminIdentity"><span>{{ account.fullName?.charAt(0)?.toUpperCase() || 'S' }}</span><div><h3>{{ account.fullName }}</h3><p>@{{ account.username }} • {{ account.id }}</p></div></div>
          <div class="staffAdminStatus" :data-status="account.status">{{ account.isAdmin ? 'Главный администратор' : account.status }}</div>
        </header>
        <div v-if="account.isAdmin" class="staffAdminRootNotice">Главная учётная запись. Полный доступ ко всем разделам и управлению персоналом.</div>
        <template v-else>
          <div class="staffAdminControls">
            <label>Статус доступа<select v-model="account.status"><option>Ожидает активации</option><option>Активен</option><option>Заблокирован</option></select></label>
            <div class="staffAdminBulk"><button type="button" @click="setAll(account,true)">Выдать все разделы</button><button type="button" @click="setAll(account,false)">Снять все разделы</button></div>
          </div>
          <div class="staffAdminPermissions">
            <label v-for="permission in permissionOptions" :key="permission.id"><input v-model="account.permissions" type="checkbox" :value="permission.id"/>{{ permission.label }}</label>
          </div>
          <footer><small>Профиль: {{ account.profileComplete ? 'заполнен' : 'не заполнен' }} • создан {{ new Date(account.createdAt).toLocaleDateString('ru-RU') }}</small><div class="staffAdminCardActions"><button class="staffDanger" type="button" :disabled="savingId===account.id || account.status==='Заблокирован'" @click="revoke(account)">Отозвать доступ</button><button class="staffPrimary" type="button" :disabled="savingId===account.id" @click="save(account)">{{ savingId===account.id ? 'Сохраняем…' : 'Сохранить доступ' }}</button></div></footer>
        </template>
      </article>
    </div>
  </section>
</template>
