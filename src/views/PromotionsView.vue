<script setup>
import { computed } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'
const emit = defineEmits(['navigate'])
const { state } = useClinicStore()
const activePromos = computed(() => state.promotions.filter((item)=>item.active))
</script>
<template>
<section class="page active promotionsPage">
  <div class="promoPageHero"><div class="shell"><span class="kicker">MOUNT ZONAH • OFFERS</span><h1>Акции и специальные предложения</h1><p>Здесь будут публиковаться официальные предложения и специальные условия медицинского центра.</p></div></div>
  <div v-if="activePromos.length" class="shell promoPageGrid"><article v-for="promo in activePromos" :key="promo.id" class="promoOfferCard"><img :src="promo.image" alt="" /><div class="promoOfferShade"></div><div class="promoOfferContent"><div class="discountBadge">−{{ promo.discount }}%</div><small>{{ promo.category }} • {{ promo.subtitle }}</small><h2>{{ promo.title }}</h2><p>{{ promo.text }}</p><div class="promoCode"><span>Промокод</span><b>{{ promo.code }}</b></div><button @click="$emit('navigate','appointment')">Записаться →</button></div></article></div><div v-else class="shell empty promoEmpty">На данный момент специальные предложения не опубликованы.</div>
</section>
</template>
