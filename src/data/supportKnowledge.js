import { clinicInfo, departments } from './clinic.js'
import { services, serviceGroups } from './services.js'
import { defaultPromotions } from './promotions.js'

const normalize = (value = '') =>
  String(value)
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}$]+/gu, ' ')
    .trim()

const aliases = {
  'мрт': ['мрт', 'магнитно резонанс'],
  'кт': ['кт', 'компьютерн томограф'],
  'экг': ['экг', 'кардиограмм'],
  'ээг': ['ээг', 'электроэнцефал'],
  'рентген': ['рентген', 'рентгенограф'],
  'узи': ['узи', 'ультразвук'],
  'анализ': ['анализ', 'оак', 'оам', 'биохим'],
  'психолог': ['психолог'],
  'психиатр': ['психиатр'],
  'нарколог': ['нарколог'],
  'семейный врач': ['семейн', 'общий профиль'],
  'палата': ['палат'],
  'vip палата': ['vip палат'],
  'операция': ['операц', 'хирург'],
  'анестезиолог': ['анестезиолог'],
  'госпитализация': ['госпитал'],
  'экстренная помощь': ['экстр', 'неотлож'],
  'документы': ['документ', 'справк'],
  'выезд на дом': ['выезд', 'на дом'],
  'авиаэвакуация': ['авиа', 'воздух', 'эвакуац'],
  'живая очередь': ['живой очеред', 'живая очеред'],
}

function formatMoney(service) {
  return service.priceLabel || (Number.isFinite(service.price) ? `${service.price}$` : 'цена уточняется')
}

function serviceTerms(service) {
  const base = normalize(`${service.code} ${service.name} ${service.category}`)
  const extra = []
  for (const [label, words] of Object.entries(aliases)) {
    if (words.some((word) => base.includes(normalize(word)))) extra.push(label, ...words)
  }
  return normalize(`${base} ${extra.join(' ')}`)
}

function serviceScore(service, question) {
  const q = normalize(question)
  const tokens = q.split(' ').filter((token) => token.length >= 2)
  const haystack = serviceTerms(service)
  let score = 0

  if (q.includes(normalize(service.code))) score += 12
  for (const token of tokens) {
    if (haystack.includes(token)) score += token.length >= 5 ? 4 : 2
  }

  for (const words of Object.values(aliases)) {
    if (words.some((word) => q.includes(normalize(word))) && words.some((word) => haystack.includes(normalize(word)))) {
      score += 6
    }
  }

  return score
}

function findServices(question, limit = 5) {
  return services
    .map((service) => ({ service, score: serviceScore(service, question) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.service)
}

function priceAnswer(question) {
  const matches = findServices(question, 5)
  if (!matches.length) {
    const compact = serviceGroups
      .map((group) => `• ${group.name}`)
      .join('\n')
    return `У нас действует подробный прайс по направлениям:\n${compact}\n\nНапишите название услуги — например «МРТ», «рентген», «психиатр», «палата» или код услуги — и я покажу стоимость.`
  }

  const lines = matches.map((service) => `• ${service.code} — ${service.name}: ${formatMoney(service)}`)
  return `Нашёл подходящие позиции в прайсе:\n${lines.join('\n')}\n\nЕсли нужна одна конкретная услуга, напишите её название или код.`
}

function departmentAnswer(question) {
  const q = normalize(question)
  const match = departments.find((department) =>
    normalize(`${department.title} ${department.short} ${department.text}`).split(' ').some((word) => word.length > 4 && q.includes(word)),
  )

  if (match) return `${match.title}. ${match.short}\n\n${match.text}`

  return `В структуре ${clinicInfo.fullName} работают:\n${departments.map((department) => `• ${department.title} — ${department.short}`).join('\n')}`
}

function promotionAnswer() {
  const active = defaultPromotions.filter((promo) => promo.active)
  return `Сейчас активные акции не опубликованы. Актуальные предложения появятся в этом разделе после утверждения администрацией.`
}

function directStaffRequest(question) {
  return /(оператор|сотрудник|человек|живой человек|позовите|позвать|свяжите|поддержк)/i.test(question)
}

export const faqSuggestions = [
  'Как записаться на приём?',
  'Сколько стоит МРТ?',
  'Какие у вас цены?',
  'Какие отделения работают?',
  'Когда клиника открыта?',
  'Какие сейчас акции?',
  'Что есть в аптеке?',
]

export function answerSupportQuestion(question) {
  const raw = String(question || '').trim()
  const q = normalize(raw)

  if (!q) return { confident: false, answer: '' }
  if (directStaffRequest(raw)) return { confident: false, handoff: true, answer: '' }

  if (/^(привет|здравств|добрый день|добрый вечер|hello|hi)\b/i.test(raw)) {
    return {
      confident: true,
      topic: 'greeting',
      answer: `Здравствуйте! Я справочный помощник Mount Zonah Medical Center. Могу подсказать информацию о госпитале, экстренной помощи, службе 9-1-1, отделениях, услугах и записи. Если вопрос выходит за базу знаний, я передам его сотрудникам.`,
    }
  }

  const explicitPriceQuestion = /(цена|стоим|сколько стоит|прайс|\$)/i.test(raw)
  const diagnosticOrServiceCode = /(мрт|\bкт\b|экг|ээг|рентген|узи|анализ|палат|операцион|анестезиолог|госпитализац|медицинск.*документ|выезд.*дом|авиа.*эвакуац|жива.*очеред|\bFP\d|\bSD\d|\bD\d|\bS\d|\bAIL\b|\bVIPAIR\b)/i.test(raw)

  if (explicitPriceQuestion || diagnosticOrServiceCode) {
    return { confident: true, topic: 'prices', answer: priceAnswer(raw) }
  }

  if (/(время|часы|открыт|закрыт|работает|график|режим)/i.test(raw)) {
    return {
      confident: true,
      topic: 'schedule',
      answer: `Mount Zonah Medical Center работает круглосуточно, 24/7. Экстренный приём и служба скорой помощи 9-1-1 доступны постоянно. Если сотрудники вручную меняют публичный статус на «Загружена» или «Закрыта», актуальная информация отображается в шапке сайта.`,
    }
  }

  if (/(адрес|где находится|как доехать|локац)/i.test(raw)) {
    return {
      confident: true,
      topic: 'address',
      answer: `Mount Zonah Medical Center расположен в Рокфорде, напротив Капитолия, штат Сан-Андреас.`,
    }
  }

  if (/(запис|прием|приём|записаться|бронь)/i.test(raw)) {
    return {
      confident: true,
      topic: 'appointment',
      answer: `Откройте раздел «Запись» и укажите имя и телефон. Можно выбрать врача и предпочтительные дату и время, но если вы не знаете, к кому обратиться, оставьте выбор специалиста регистратуре. После отправки заявка появится у сотрудников для подтверждения.`,
    }
  }

  if (/(врач|доктор|специалист|кардиолог|хирург|психолог|психиатр)/i.test(raw)) {
    return {
      confident: true,
      topic: 'doctors',
      answer: `Актуальные специалисты, их отделения, квалификация, рабочие часы и рейтинг показываются на главной странице и в разделе записи. Список синхронизируется с внутренней базой персонала. Новые сотрудники появляются после регистрации и заполнения профиля.`,
    }
  }

  if (/(отделен|направлен|что лечите|какие врачи|медицина)/i.test(raw)) {
    return { confident: true, topic: 'departments', answer: departmentAnswer(raw) }
  }

  if (/(аптек|таблет|лекар|товар|контрацеп|гель|уход)/i.test(raw)) {
    return {
      confident: true,
      topic: 'pharmacy',
      answer: `На сайте есть аптечный каталог безрецептурных товаров: OTC-препараты, средства ухода, тесты и медицинские аксессуары. Добавьте товары в корзину, заполните имя и телефон и отправьте заявку на резервирование. Сотрудник аптеки подтвердит наличие и время получения. Для рецептурных препаратов используется медицинская система рецептов.`,
    }
  }

  if (/(акци|скидк|промокод|купон)/i.test(raw)) {
    return { confident: true, topic: 'promotions', answer: promotionAnswer() }
  }

  if (/(экстр|911|скорая|травм|неотлож)/i.test(raw)) {
    return {
      confident: true,
      topic: 'emergency',
      answer: `${clinicInfo.status}. Госпиталь круглосуточно принимает пациентов с тяжёлыми травмами и критическими состояниями. Собственный парк автомобилей скорой помощи обеспечивает покрытие вызовов 9-1-1. Центр развивает исследовательские программы и взаимодействует с LSFD, LSPD и LSSD.`,
    }
  }

  if (/(документ|справк|выписк)/i.test(raw)) {
    return {
      confident: true,
      topic: 'documents',
      answer: priceAnswer('медицинские документы FP7 FP8'),
    }
  }

  if (/(работ|ваканс|карьер|трудоустр)/i.test(raw)) {
    return {
      confident: true,
      topic: 'career',
      answer: `Заявление на трудоустройство отправляется через раздел «Карьера». В форме указываются ФИО, дата рождения, телефон, адрес, опыт работы, информация о себе и обязательный пункт (( Скриншот наказаний )). После отправки заявление попадает сотрудникам на рассмотрение.`,
    }
  }

  if (/(страхов)/i.test(raw)) {
    return {
      confident: true,
      topic: 'insurance',
      answer: `В информации клиники указано ведение пациентов с государственной страховкой в рамках контрактов. Для конкретного случая лучше уточнить условия у сотрудника поддержки.`,
    }
  }

  if (/(истори|основан|о клинике|лос сантос|крусейд|строберри|дейвис)/i.test(raw)) {
    return {
      confident: true,
      topic: 'about',
      answer: `${clinicInfo.fullName} — ведущий исследовательский медицинский центр штата, расположенный в Рокфорде напротив Капитолия. Госпиталь работает круглосуточно, объединяя клиническую практику, научные исследования и современные методы диагностики.`,
    }
  }

  return {
    confident: false,
    handoff: true,
    answer: '',
  }
}
