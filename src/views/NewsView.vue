<script setup>
import { computed, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
const { state } = useClinicStore()
const category = ref('all')
const selected = ref(null)
const published = computed(() => state.news.filter((item) => item.status === 'Опубликована').sort((a,b)=>b.date.localeCompare(a.date)))
const categories = computed(() => [...new Set(published.value.map((item)=>item.category))])
const filtered = computed(() => category.value === 'all' ? published.value : published.value.filter((item)=>item.category===category.value))
function formatDate(value){ return new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}) }
</script>
<template>
<section class="page active newsPage">
  <div class="newsHero"><div class="shell"><span class="kicker">MOUNT ZONAH JOURNAL</span><h1>Новости медицинского центра</h1><p>Обновления клиники, расписания, диагностики, аптеки и внутренних проектов.</p></div></div>
  <div class="shell newsPageContent">
    <div class="newsFilter"><button :class="{active:category==='all'}" @click="category='all'">Все</button><button v-for="item in categories" :key="item" :class="{active:category===item}" @click="category=item">{{item}}</button></div>
    <div class="newsFeatureGrid" v-if="filtered.length">
      <article v-for="(item,index) in filtered" :key="item.id" class="newsCard" :class="{newsLead:index===0}">
        <img :src="item.image" alt="" /><div class="newsShade"></div><div class="newsCardContent"><small>{{item.category}} • {{formatDate(item.date)}}</small><h2>{{item.title}}</h2><p>{{item.excerpt}}</p><button @click="selected=item">Читать полностью →</button></div>
      </article>
    </div>
    <div v-else class="empty">Новостей в этой категории пока нет.</div>
  </div>
  <Transition name="modal-fade"><div v-if="selected" class="newsArticleOverlay" @click.self="selected=null"><article class="newsArticleModal"><button class="newsArticleClose" @click="selected=null">×</button><img :src="selected.image" alt="" /><div><small>{{selected.category}} • {{formatDate(selected.date)}} • {{selected.author}}</small><h2>{{selected.title}}</h2><p class="lead">{{selected.excerpt}}</p><p>{{selected.body}}</p></div></article></div></Transition>
</section>
</template>
