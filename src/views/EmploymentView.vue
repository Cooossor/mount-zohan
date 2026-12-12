<script setup>
import { reactive, ref } from 'vue'
import { useClinicStore } from '../composables/useClinicStore'

const emit = defineEmits(['toast'])
const { addEmploymentApplication } = useClinicStore()
const screenshotName = ref('')
const loadingImage = ref(false)

const form = reactive({
  fullName: '',
  dob: '',
  phone: '',
  discord: '',
  address: '',
  desiredPosition: '',
  experience: '',
  about: '',
  punishmentScreenshot: '',
})

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const image = new Image()
      image.onload = () => {
        const maxSide = 1200
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      }
      image.onerror = reject
      image.src = reader.result
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function onScreenshot(event) {
  const file = event.target.files?.[0]
  if (!file) return
  loadingImage.value = true
  try {
    form.punishmentScreenshot = await compressImage(file)
    screenshotName.value = file.name
  } catch {
    emit('toast', 'Не удалось обработать изображение')
  } finally {
    loadingImage.value = false
  }
}

function reset() {
  Object.assign(form, {
    fullName: '', dob: '', phone: '', discord: '', address: '', desiredPosition: '',
    experience: '', about: '', punishmentScreenshot: '',
  })
  screenshotName.value = ''
}

function submit() {
  if (!form.punishmentScreenshot) {
    emit('toast', '(( Скриншот наказаний )) — обязательный пункт')
    return
  }
  addEmploymentApplication({ ...form, screenshotName: screenshotName.value })
  reset()
  emit('toast', 'Заявление отправлено в отдел кадров')
}
</script>

<template>
  <section class="page active employmentPage">
    <div class="employmentHero">
      <div class="shell employmentHeroInner">
        <div>
          <span class="kicker">КАРЬЕРА В MOUNT ZONAH</span>
          <h1>Трудоустройство</h1>
          <p>Оставьте заявление в медицинский центр. После отправки оно автоматически появится во внутренней системе сотрудников.</p>
          <div class="employmentHeroChips">
            <span>Медицина</span><span>Сестринская служба</span><span>Экстренная помощь</span><span>Администрация</span>
          </div>
        </div>
        <div class="employmentHeroImage">
          <img src="/promos/recruitment.png" alt="Набор персонала Mount Zonah" />
        </div>
      </div>
    </div>

    <div class="shell employmentLayout">
      <form class="employmentForm" @submit.prevent="submit">
        <div class="employmentFormHead">
          <span>ЗАЯВЛЕНИЕ</span>
          <h2>Анкета кандидата</h2>
          <p>Поля ниже будут доступны сотрудникам, рассматривающим вашу кандидатуру.</p>
        </div>

        <div class="employmentFields">
          <label>ФИО<input v-model="form.fullName" required placeholder="Имя Фамилия" /></label>
          <label>Дата рождения<input v-model="form.dob" required type="date" /></label>
          <label>Номер телефона<input v-model="form.phone" required placeholder="555-000-000" /></label>
          <label>Discord<input v-model="form.discord" required placeholder="username / user.id" /></label>
          <label class="wide">Адрес проживания<input v-model="form.address" required placeholder="Los Santos, улица, дом" /></label>
          <label class="wide">Желаемая должность<input v-model="form.desiredPosition" required placeholder="Например: Paramedic / Nurse / Physician" /></label>
          <label class="wide">Опыт работы<textarea v-model="form.experience" required rows="5" placeholder="Предыдущие места работы, должности, опыт и навыки"></textarea></label>
          <label class="wide">О себе<textarea v-model="form.about" required rows="6" placeholder="Кратко расскажите о себе и почему хотите работать в Mount Zonah"></textarea></label>

          <label class="wide punishmentUpload">
            <span class="punishmentTitle">(( Скриншот наказаний )) <b>обязательно</b></span>
            <input type="file" accept="image/*" required @change="onScreenshot" />
            <div class="uploadDrop">
              <span>▣</span>
              <div><b>{{ loadingImage ? 'Обработка изображения…' : screenshotName || 'Выберите изображение' }}</b><small>PNG / JPG • изображение сохраняется вместе с заявлением</small></div>
            </div>
          </label>
        </div>

        <div v-if="form.punishmentScreenshot" class="punishmentPreview">
          <img :src="form.punishmentScreenshot" alt="Скриншот наказаний" />
        </div>

        <div class="employmentSubmit">
          <button class="primary" type="submit" :disabled="loadingImage">Отправить заявление</button>
          <span>После отправки статус заявления будет: <b>«Нуждается в подтверждении»</b>.</span>
        </div>
      </form>

      <aside class="employmentAside">
        <article class="careerAdCard">
          <img src="/promos/paramedic.png" alt="Mount Zonah" />
          <div><span>РАБОТА В КОМАНДЕ</span><h3>Медицина, которая не стоит на месте.</h3><p>Работа в профильных отделениях, экстренных службах и внутренней медицине.</p></div>
        </article>
        <article class="careerInfoCard"><span>01</span><div><b>Заполните анкету</b><p>Контакты, опыт, адрес и информация о кандидате.</p></div></article>
        <article class="careerInfoCard"><span>02</span><div><b>Ожидайте рассмотрения</b><p>Сотрудник может принять, отклонить или перевести заявление в работу.</p></div></article>
        <article class="careerInfoCard"><span>03</span><div><b>Следите за связью в Discord</b><p>Указывайте актуальный Discord для обратной связи.</p></div></article>
      </aside>
    </div>
  </section>
</template>
