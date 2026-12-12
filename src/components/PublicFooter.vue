<script setup>
defineEmits(['navigate','staff'])
</script>
<template><footer class="publicSiteFooter"><div class="shell footerInner"><a class="brand lightBrand" href="#home" @click.prevent="$emit('navigate','home')"><img class="brandLogoImage" src="/mount-zonah-mark.webp" alt=""/><span><b>Mount Zonah</b><small>MEDICAL CENTER</small></span></a><p>Исследовательский медицинский центр штата • Рокфорд, напротив Капитолия • 24/7</p><div class="publicFooterActions"><button type="button" @click="$emit('navigate','patient')">Кабинет пациента</button><button type="button" @click="$emit('staff')">Вход для сотрудников →</button></div></div></footer></template>
