<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { apiRequest } from '../composables/apiClient'
import { useClinicStore } from '../composables/useClinicStore'
const emit = defineEmits(['navigate'])
const { state, getClinicOperationalStatus } = useClinicStore()
const promos = computed(() => state.promotions.filter((p)=>p.active).slice(0,4))
const reviews = computed(() => state.reviews.filter((r)=>r.status==='Опубликован' && r.featured).slice(0,6))
const news = computed(() => state.news.filter((n)=>n.status==='Опубликована').sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3))
const gallery = computed(() => state.gallery.filter((g)=>g.status==='Опубликовано' && g.featured).slice(0,5))
const now=ref(new Date());const remoteDoctors=ref([]);let statusTimer;let doctorTimer;const clinicStatus=computed(()=>getClinicOperationalStatus(now.value));const publicDoctors=computed(()=>{const merged=new Map();[...state.staff.filter(m=>m.active&&m.bookable),...remoteDoctors.value].forEach((member)=>merged.set(member.id,member));return [...merged.values()].filter((member)=>member.active!==false&&member.bookable!==false).slice(0,8)})
async function refreshPublicDoctors(){try{const result=await apiRequest('/api/public/staff');remoteDoctors.value=result.staff||[]}catch{remoteDoctors.value=[]}}
const careCategories = [
  { icon:'⌬', title:'Исследовательская медицина', text:'Научные разработки, клинические исследования и внедрение современных медицинских технологий.', sub:['Клинические исследования','Научные разработки','Инновационные методы'] },
  { icon:'✚', title:'Экстренная и травматологическая помощь', text:'Круглосуточный приём пациентов с тяжёлыми травмами и критическими состояниями.', sub:['Экстренная диагностика','Стабилизация','Неотложный приём'] },
  { icon:'🚑', title:'Служба скорой помощи 9-1-1', text:'Собственный парк автомобилей скорой помощи и покрытие экстренных вызовов.', sub:['Реагирование 24/7','Передача пациентов','Медицинская координация'] },
  { icon:'◎', title:'Госпитальная помощь', text:'Многопрофильная медицинская помощь пациентам Южного и Восточного Лос-Сантоса.', sub:['Первичная оценка','Наблюдение','Маршрутизация'] },
  { icon:'⚖', title:'Судебно-медицинская экспертиза', text:'Независимая экспертиза и документирование телесных повреждений.', sub:['Осмотр','Фиксация повреждений','Медицинские заключения'] },
  { icon:'✚', title:'Межведомственное взаимодействие', text:'Медицинская координация с городскими и окружными экстренными службами.', sub:['LSFD','LSPD','LSSD'] },
  { icon:'▤', title:'Медицинская документация', text:'Медицинские записи, рецепты, результаты и визиты в кабинете пациента.', sub:['Личный кабинет','Рецепты','История визитов'] },
  { icon:'□', title:'Аптека и товары ухода', text:'Аптечный каталог и медицинские товары в рамках сервисов сайта.', sub:['Каталог','Безрецептурные товары','Медицинские аксессуары'] },
  { icon:'♙', title:'Карьера и персонал', text:'Регистрация сотрудников и создание публичных профилей специалистов.', sub:['Врачи','Медицинский персонал','Администрация'] },

]
function stars(r){return '★★★★★'.slice(0,Math.max(0,Math.min(5,Math.round(Number(r||0)))))}
function doctorStars(r){const n=Math.max(0,Math.min(5,Math.round(Number(r||0))));return '★★★★★'.slice(0,n)+'☆☆☆☆☆'.slice(0,5-n)}
onMounted(()=>{statusTimer=setInterval(()=>now.value=new Date(),30000);refreshPublicDoctors();doctorTimer=setInterval(refreshPublicDoctors,60000)});onBeforeUnmount(()=>{clearInterval(statusTimer);clearInterval(doctorTimer)})
</script>
<template>
<section class="page active homePage homeV5">
  <section class="heroV5">
    <div class="shell heroV5Grid">
      <div class="heroV5Copy revealUp"><div class="heroPill" :data-tone="clinicStatus.tone">● {{clinicStatus.status}}</div><span class="kicker">MOUNT ZONAH MEDICAL CENTER</span><h1>Лучший исследовательский медицинский центр штата.</h1><p>Mount Zonah Medical Center расположен в Рокфорде, напротив Капитолия. Мы объединяем передовые научные исследования, современные методы диагностики и лечения, многопрофильную медицинскую помощь и круглосуточную экстренную службу 9-1-1.</p><div class="heroV5Actions"><button class="primary big" @click="$emit('navigate','appointment')">Записаться на приём</button><button class="secondary big" @click="$emit('navigate','services')">Посмотреть услуги</button></div><div class="heroTrust"><div><b>24/7</b><span>круглосуточная помощь</span></div><div><b>R&D</b><span>исследования и инновации</span></div><div><b>9-1-1</b><span>служба скорой помощи</span></div></div><div class="heroLocationLine"><span>⌖</span><div><small>МЫ НАХОДИМСЯ В РОКФОРДЕ</small><b>Напротив Капитолия</b></div></div></div>
      <div class="heroMosaic revealUp delay1"><article class="heroPhoto main"><img src="/promos/v5/patient-consult.png" alt="" /><span>Исследовательская медицина</span></article><article class="heroPhoto small"><img src="/promos/v5/trauma-care.png" alt="" /><span>Экстренная помощь</span></article><article class="heroPhoto small"><img src="/promos/v5/mri.png" alt="" /><span>Диагностика</span></article></div>
    </div>
  </section>

  <section class="quickNavV5"><div class="shell quickNavGrid"><button @click="$emit('navigate','appointment')"><span>01</span><b>Запись</b><small>Выбрать врача</small></button><button @click="$emit('navigate','pharmacy')"><span>02</span><b>Аптека</b><small>OTC и уход</small></button><button @click="$emit('navigate','promotions')"><span>03</span><b>Предложения</b><small>Объявления госпиталя</small></button><button @click="$emit('navigate','reviews')"><span>04</span><b>Отзывы</b><small>Мнения пациентов</small></button><button @click="$emit('navigate','employment')"><span>05</span><b>Карьера</b><small>Заявление онлайн</small></button></div></section>


  <section class="shell careDirectoryV6">
    <div class="sectionTitleV5"><div><span class="kicker">НАПРАВЛЕНИЯ И СЕРВИСЫ</span><h2>Всё нужное — по понятным категориям.</h2><p>Откройте направление и быстро найдите нужную услугу, информацию или сервис.</p></div></div>
    <div class="careDirectoryGrid">
      <article v-for="item in careCategories" :key="item.title">
        <div class="careDirectoryIcon">{{item.icon}}</div>
        <h3>{{item.title}}</h3><p>{{item.text}}</p>
        <div class="careSubcategories"><span v-for="sub in item.sub" :key="sub">{{sub}}</span></div>
      </article>
    </div>
  </section>


  <section class="shell publicDoctorsSection"><div class="sectionTitleV5"><div><span class="kicker">МЕДИЦИНСКИЙ ПЕРСОНАЛ</span><h2>Команда Mount Zonah Medical Center</h2><p>Профили публикуются самими сотрудниками после регистрации во внутренней системе.</p></div><button @click="$emit('navigate','appointment')">Записаться →</button></div><div v-if="publicDoctors.length" class="publicDoctorGrid"><article v-for="doctor in publicDoctors" :key="doctor.id"><div class="publicDoctorAvatar"><img v-if="doctor.avatar" :src="doctor.avatar" :alt="doctor.name" /><span>{{doctor.name?.charAt(0)?.toUpperCase()}}</span></div><div class="publicDoctorInfo"><small>{{doctor.department}}</small><h3>{{doctor.name}}</h3><p>{{doctor.qualification||doctor.specialty}}</p><p v-if="doctor.description" class="publicDoctorDescription">{{doctor.description}}</p><div v-if="doctor.services?.length" class="publicDoctorServices"><span v-for="service in doctor.services.slice(0,3)" :key="service">{{service}}</span></div><div class="publicDoctorRating"><span>{{doctorStars(doctor.rating)}}</span><b>{{Number(doctor.rating||0).toFixed(1)}}</b><small>{{doctor.ratingCount||0}} оценок</small></div><div class="publicDoctorMeta"><span>☎ {{doctor.phone||'контакт через регистратуру'}}</span><span>◷ {{doctor.workingHours||'по графику'}}</span></div></div></article></div><div v-else class="publicDoctorEmpty"><img src="/mount-zonah-mark.webp" alt="" /><div><b>Профили специалистов скоро появятся</b><p>Сотрудники Mount Zonah создают аккаунты и заполняют публичные профили. После публикации информация о квалификации, отделении и услугах появится здесь.</p></div></div></section>
  <section v-if="promos.length" class="shell promoV5Section"><div class="sectionTitleV5"><div><span class="kicker">СПЕЦИАЛЬНЫЕ ПРЕДЛОЖЕНИЯ</span><h2>Немного приятнее для первого визита.</h2></div><button @click="$emit('navigate','promotions')">Все акции →</button></div><div class="promoV5Grid"><article v-for="promo in promos" :key="promo.id"><img :src="promo.image" alt="" /><div class="promoV5Shade"></div><span class="discountRound">−{{ promo.discount }}%</span><div class="promoV5Text"><small>{{ promo.category }}</small><h3>{{ promo.title }}</h3><p>{{ promo.text }}</p><b>{{ promo.code }}</b></div></article></div></section>

  <section class="redFeatureBand"><div class="shell redFeatureGrid"><div><span class="kicker light">ДИАГНОСТИКА</span><h2>Исследования, которые двигают медицину вперёд.</h2><p>Клинические исследования, МРТ, КТ, УЗИ, ЭКГ, рентгенография, лабораторная диагностика и современные подходы к лечению.</p><button class="whiteButton" @click="$emit('navigate','services')">Прайс-лист диагностики →</button></div><div class="redFeatureImage"><img src="/promos/v5/mri.png" alt="" /></div></div></section>

  <section class="shell mediaV5"><div class="sectionTitleV5"><div><span class="kicker">ЖИЗНЬ КЛИНИКИ</span><h2>Медицина — это люди, команда и ежедневная работа.</h2></div></div><div class="mediaV5Grid"><article><img src="/promos/v5/conference.png" alt="" /><span>Консилиумы и обучение</span></article><article><img src="/promos/v5/exam-room.png" alt="" /><span>Осмотры и процедуры</span></article><article><img src="/promos/v5/team-training.png" alt="" /><span>Командная подготовка</span></article><article><img src="/promos/v5/night-shift.png" alt="" /><span>Ночные смены</span></article><article><img src="/promos/v5/icu-night.png" alt="" /><span>Интенсивная терапия</span></article></div></section>

  <section v-if="reviews.length" class="reviewsPreview"><div class="shell"><div class="sectionTitleV5"><div><span class="kicker">ОТЗЫВЫ ПАЦИЕНТОВ</span><h2>Что говорят после визита</h2></div><button @click="$emit('navigate','reviews')">Все отзывы →</button></div><div class="reviewPreviewGrid"><article v-for="review in reviews" :key="review.id"><div><span>{{ stars(review.rating) }}</span><b>{{ review.rating }}.0</b></div><p>“{{ review.text }}”</p><footer><strong>{{ review.name }}</strong><small>{{ review.department }}</small></footer></article></div></div></section>


  <section v-if="news.length" class="shell homeNewsV6">
    <div class="sectionTitleV5"><div><span class="kicker">MOUNT ZONAH JOURNAL</span><h2>Последние новости</h2></div><button @click="$emit('navigate','news')">Все новости →</button></div>
    <div class="homeNewsGrid"><article v-for="item in news" :key="item.id"><img :src="item.image" alt="" /><div><small>{{item.category}} • {{item.date}}</small><h3>{{item.title}}</h3><p>{{item.excerpt}}</p><button @click="$emit('navigate','news')">Подробнее →</button></div></article></div>
  </section>

  <section class="homeGalleryV6">
    <div class="shell"><div class="sectionTitleV5"><div><span class="kicker">ГАЛЕРЕЯ</span><h2>Внутри Mount Zonah</h2></div><button @click="$emit('navigate','gallery')">Открыть галерею →</button></div>
      <div class="homeGalleryGrid"><button v-for="(item,index) in gallery" :key="item.id" :class="{large:index===0}" @click="$emit('navigate','gallery')"><img :src="item.image" alt="" /><span>{{item.title}}</span></button></div>
    </div>
  </section>

  <section class="shell finalCtaV5"><div><span>MOUNT ZONAH</span><h2>Нужна медицинская помощь?</h2><p>Для планового визита отправьте заявку онлайн. Экстренная помощь и служба 9-1-1 доступны круглосуточно.</p></div><button class="primary big" @click="$emit('navigate','appointment')">Записаться сейчас</button></section>
</section>
</template>
