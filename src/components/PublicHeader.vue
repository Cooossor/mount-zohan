<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
defineProps({ page: { type: String, required: true } })
const emit = defineEmits(['navigate', 'staff'])
const { getClinicOperationalStatus } = useClinicStore()
const menuOpen = ref(false), moreOpen = ref(false), now = ref(new Date())
let timer
const clinicStatus = computed(() => getClinicOperationalStatus(now.value))
function navigate(page) { menuOpen.value=false; moreOpen.value=false; emit('navigate',page) }
onMounted(() => { timer=setInterval(() => { now.value=new Date() },30000) })
onBeforeUnmount(() => clearInterval(timer))
</script>
<template>
<header class="topbar topbarV5 mountZonahTopbar">
  <a class="brand" href="#home" @click.prevent="navigate('home')"><img class="brandLogoImage" src="/mount-zonah-mark.webp" alt="" /><span><b>Mount Zonah</b><small>MEDICAL CENTER</small></span></a>
  <button class="menuBtn" aria-label="Открыть меню" @click="menuOpen=!menuOpen">☰</button>
  <nav id="mainNav" :class="{open:menuOpen}">
    <a href="#home" :class="{active:page==='home'}" @click.prevent="navigate('home')">Главная</a>
    <a href="#appointment" :class="{active:page==='appointment'}" @click.prevent="navigate('appointment')">Запись</a>
    <a href="#services" :class="{active:page==='services'}" @click.prevent="navigate('services')">Услуги и цены</a>
    <a href="#pharmacy" :class="{active:page==='pharmacy'}" @click.prevent="navigate('pharmacy')">Аптека</a>
    <div class="moreNav"><button :class="{active:['about','reviews','employment','news','gallery','promotions'].includes(page)}" @click="moreOpen=!moreOpen">Ещё ⌄</button><div v-if="moreOpen" class="moreNavMenu">
      <a href="#about" @click.prevent="navigate('about')"><b>О госпитале</b><small>История и направления</small></a><a href="#reviews" @click.prevent="navigate('reviews')"><b>Отзывы</b><small>Мнения пациентов</small></a><a href="#employment" @click.prevent="navigate('employment')"><b>Карьера</b><small>Подать заявление</small></a><a href="#news" @click.prevent="navigate('news')"><b>Новости</b><small>Обновления госпиталя</small></a><a href="#gallery" @click.prevent="navigate('gallery')"><b>Галерея</b><small>Медицинский центр</small></a><a href="#promotions" @click.prevent="navigate('promotions')"><b>Предложения</b><small>Акции и специальные условия</small></a>
    </div></div>
  </nav>
  <div class="publicHeaderActions"><div class="publicClinicStatus" :data-tone="clinicStatus.tone"><i></i><div><b>{{clinicStatus.status}}</b><small>{{clinicStatus.source==='auto'?'госпиталь 24/7':'ручной режим'}}</small></div></div><button class="patientPortalHeaderBtn" :class="{active:page==='patient'}" @click="navigate('patient')">Кабинет пациента</button><button class="staffBtn" @click="$emit('staff')">Сотрудникам →</button></div>
</header>
</template>
