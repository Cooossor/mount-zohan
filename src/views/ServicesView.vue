<script setup>
import { computed, ref } from 'vue'
import { serviceGroups } from '../data/services'

const search = ref('')

const filteredGroups = computed(() => {
  const query = search.value.trim().toLowerCase()
  if (!query) return serviceGroups

  return serviceGroups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) =>
        `${row.code} ${row.name} ${row.info || ''}`.toLowerCase().includes(query),
      ),
    }))
    .filter((group) => group.rows.length)
})
</script>

<template>
  <section class="page active">
    <div class="shell pageHead simple">
      <div>
        <span class="kicker">ПРАЙС‑ЛИСТ MOUNT ZONAH</span>
        <h1>Услуги и цены</h1>
        <p>Актуальный перечень услуг медицинского центра по предоставленному прайс‑листу.</p>
      </div>
    </div>

    <div class="shell servicesWrap">
      <label class="search serviceSearch">
        <span>⌕</span>
        <input v-model="search" placeholder="Поиск по коду или названию услуги" />
      </label>

      <div class="priceTable">
        <div class="priceTableHeader">
          <b>Код услуги</b><b>Описание услуги</b><b>Стоимость</b><b>Информация</b>
        </div>

        <template v-for="group in filteredGroups" :key="group.id">
          <div class="serviceGroupTitle" :class="`tone-${group.tone}`">{{ group.name }}</div>

          <div v-for="row in group.rows" :key="row.code" class="priceTableRow">
            <b>{{ row.code }}</b>
            <span>{{ row.name }}</span>
            <strong>{{ row.priceLabel }}</strong>
            <small>{{ row.info || '' }}</small>
          </div>
        </template>
      </div>

      <div v-if="!filteredGroups.length" class="empty">Услуги не найдены.</div>

      <p class="priceDisclaimer">
        Для позиций со стоимостью «от» в чеке используется указанная минимальная цена; сотрудник может изменить фактическую стоимость строки перед сохранением чека.
      </p>
    </div>
  </section>
</template>
