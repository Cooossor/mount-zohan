<script setup>
import { computed, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
const { state } = useClinicStore()
const category = ref('all'); const selected = ref(null)
const items = computed(()=>state.gallery.filter((item)=>item.status==='Опубликовано'))
const categories = computed(()=>[...new Set(items.value.map((item)=>item.category))])
const filtered = computed(()=>category.value==='all'?items.value:items.value.filter((item)=>item.category===category.value))
</script>
<template>
<section class="page active galleryPage">
  <div class="galleryHero"><div class="shell"><span class="kicker">MOUNT ZONAH GALLERY</span><h1>Галерея клиники</h1><p>Рабочие моменты, медицинские отделения, команда и инфраструктура Mount Zonah.</p></div></div>
  <div class="shell galleryContent">
    <div class="newsFilter"><button :class="{active:category==='all'}" @click="category='all'">Все</button><button v-for="item in categories" :key="item" :class="{active:category===item}" @click="category=item">{{item}}</button></div>
    <div class="publicGalleryGrid"><button v-for="(item,index) in filtered" :key="item.id" :class="{galleryLarge:index%7===0}" @click="selected=item"><img :src="item.image" alt="" /><div><span>{{item.category}}</span><b>{{item.title}}</b><small>{{item.caption}}</small></div></button></div>
  </div>
  <Transition name="modal-fade"><div v-if="selected" class="galleryLightbox" @click.self="selected=null"><article><button @click="selected=null">×</button><img :src="selected.image" alt="" /><div><span>{{selected.category}}</span><h2>{{selected.title}}</h2><p>{{selected.caption}}</p></div></article></div></Transition>
</section>
</template>
