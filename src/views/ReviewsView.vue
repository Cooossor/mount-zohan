<script setup>
import { computed, reactive, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast'])
const { state, addReview } = useClinicStore()
const department = ref('all')
const showForm = ref(false)
const form = reactive({ name:'', department:'Семейная медицина', rating:5, text:'' })

const published = computed(() => state.reviews.filter((item) => item.status === 'Опубликован'))
const filtered = computed(() => department.value === 'all' ? published.value : published.value.filter((item)=>item.department===department.value))
const departments = computed(() => [...new Set(published.value.map((item)=>item.department))].sort())
const average = computed(() => published.value.length ? (published.value.reduce((s,r)=>s+Number(r.rating||0),0)/published.value.length).toFixed(1) : '0.0')
function stars(rating){ return '★★★★★'.slice(0, Number(rating||0)) + '☆☆☆☆☆'.slice(0, 5-Number(rating||0)) }
function submit(){ addReview({...form}); Object.assign(form,{name:'',department:'Семейная медицина',rating:5,text:''}); showForm.value=false; emit('toast','Отзыв отправлен на модерацию') }
</script>
<template>
<section class="page active reviewsPage">
  <div class="reviewsHero">
    <div class="shell reviewsHeroInner">
      <div><span class="kicker">ОТЗЫВЫ ПАЦИЕНТОВ</span><h1>О нас говорят после визита.</h1><p>Отзывы пациентов Mount Zonah Medical Center.</p></div>
      <div class="ratingHero"><b>{{ average }}</b><span>★★★★★</span><small>{{ published.length }} отзывов</small></div>
    </div>
  </div>
  <div class="shell reviewsContent">
    <div class="reviewsToolbar"><div class="reviewChips"><button :class="{active:department==='all'}" @click="department='all'">Все</button><button v-for="item in departments" :key="item" :class="{active:department===item}" @click="department=item">{{ item }}</button></div><button class="primary" @click="showForm=!showForm">Оставить отзыв</button></div>
    <form v-if="showForm" class="reviewForm" @submit.prevent="submit"><label>Имя<input v-model="form.name" required /></label><label>Направление<select v-model="form.department"><option v-for="item in departments" :key="item">{{ item }}</option></select></label><label>Оценка<select v-model.number="form.rating"><option :value="5">5 — отлично</option><option :value="4">4 — хорошо</option><option :value="3">3 — нормально</option></select></label><label class="wide">Отзыв<textarea v-model="form.text" required rows="4"></textarea></label><button class="primary">Отправить</button></form>
    <div v-if="filtered.length" class="reviewsGrid"><article v-for="review in filtered" :key="review.id" class="reviewCard"><div class="reviewCardTop"><span class="reviewAvatar">{{ review.name.charAt(0) }}</span><div><b>{{ review.name }}</b><small>{{ review.department }} • {{ review.date }}</small></div><strong>{{ stars(review.rating) }}</strong></div><p>“{{ review.text }}”</p><footer><span>✓ Отзыв пациента</span><b>{{ review.rating }}.0</b></footer></article></div><div v-else class="empty reviewsEmpty">Пока нет опубликованных отзывов. Вы можете оставить первый отзыв о визите.</div>
  </div>
</section>
</template>
