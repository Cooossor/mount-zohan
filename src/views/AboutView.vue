<script setup>
import { computed } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
import { clinicInfo, departments } from '../data/clinic'
const { state } = useClinicStore()
const publicStaff = computed(() => state.staff.filter((member) => member.active))
</script>
<template>
  <section class="page active">
    <div class="shell pageHead aboutHead clinicAboutHead">
      <div><span class="kicker">MOUNT ZONAH MEDICAL CENTER</span><h1>{{ clinicInfo.fullName }}</h1><p>{{ clinicInfo.intro[0] }}</p></div>
      <div class="aboutTile clinicIdentity"><small>СТАТУС ГОСПИТАЛЯ</small><b>{{ clinicInfo.status }}</b><span>{{ clinicInfo.workingHours }} • Лос-Сантос</span></div>
    </div>
    <div class="shell clinicStory">
      <div class="clinicStoryText"><p v-for="paragraph in clinicInfo.intro.slice(1)" :key="paragraph">{{ paragraph }}</p><div class="clinicLocationNote"><span>⌖</span><div><small>РАСПОЛОЖЕНИЕ</small><b>{{ clinicInfo.location }}</b></div></div></div>
      <aside class="contractCard"><span class="panelKicker">СТРАТЕГИЧЕСКИЕ КОНТРАКТЫ</span><h2>Работа для всего города</h2><ul><li v-for="item in clinicInfo.contracts" :key="item"><b>◉</b><span>{{ item }}</span></li></ul></aside>
    </div>
    <section class="shell clinicSection"><div class="sectionTitle"><span class="kicker">СТРУКТУРА И НАПРАВЛЕНИЯ</span><h2>Основные направления работы</h2><p>Ключевые клинические и межведомственные направления, описанные в профиле медицинского центра.</p></div><div class="departmentsGrid"><article v-for="department in departments" :key="department.id" class="departmentCard"><div class="departmentNumber">{{ department.number }}</div><h3>{{ department.title }}</h3><b>{{ department.short }}</b><p>{{ department.text }}</p></article></div></section>
    <section class="teamSection"><div class="shell"><div class="sectionTitle teamTitle"><span class="kicker">КОМАНДА MOUNT ZONAH</span><h2>Медицинский персонал</h2><p>Публичные профили появляются после регистрации сотрудника и заполнения им информации о себе.</p></div>
      <div v-if="publicStaff.length" class="staffPublicGrid"><article v-for="member in publicStaff" :key="member.id" class="staffPublicCard"><div class="staffAvatarWrap"><img v-if="member.avatar" :src="member.avatar" :alt="member.name" /><span v-else>{{ member.name?.charAt(0)?.toUpperCase() || 'M' }}</span></div><h3>{{ member.name }}</h3><p>{{ member.department }}</p><span>{{ member.qualification || member.role }}</span><small v-if="member.description">{{ member.description }}</small><div v-if="member.services?.length" class="publicDoctorServices"><span v-for="service in member.services.slice(0,3)" :key="service">{{ service }}</span></div></article></div>
      <div v-else class="publicDoctorEmpty"><img src="/mount-zonah-mark.webp" alt="" /><div><b>Список сотрудников пока пуст</b><p>Каждый сотрудник регистрирует собственный аккаунт по коду доступа и самостоятельно оформляет профиль.</p></div></div>
    </div></section>
  </section>
</template>
