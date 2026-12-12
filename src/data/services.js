const groups = [
  {
    id: 'ems',
    name: 'EMS — СЛУЖБА СКОРОЙ МЕДИЦИНСКОЙ ПОМОЩИ И ВЫЕЗДЫ ВРАЧЕЙ',
    tone: 'red',
    rows: [
      { code: 'E-01', name: 'Экстренная госпитализация в больницу со спец-сигналами', price: 1000, priceLabel: '1 000$' },
      { code: 'E-02', name: 'Реанимационные действия на месте вызова', price: 500, priceLabel: '500$' },
      { code: 'E-03', name: 'Вызов бригады EMS (осмотр + первичная помощь)', price: 700, priceLabel: '700$' },
    ],
  },
  {
    id: 'trau',
    name: 'TRAU — НЕОТЛОЖНАЯ ПОМОЩЬ И ХИРУРГИЯ',
    tone: 'blue',
    rows: [
      { code: 'T-01', name: 'Первичный прием / консультация дежурного врача', price: 500, priceLabel: '500$' },
      { code: 'T-02', name: 'Обработка и перевязка легких ран, ушибов и ссадин / послеоперационная обработка', price: 700, priceLabel: '700$' },
      { code: 'T-03', name: 'Обработка, перевязка и зашивание крупных ран', price: 800, priceLabel: '800$' },
      { code: 'T-04', name: 'Экстренная операция', price: 3000, priceLabel: '3 000$' },
      { code: 'T-05', name: 'Пребывание в палате интенсивной терапии (1 сутки)', price: 500, priceLabel: '500$' },
    ],
  },
  {
    id: 'diag',
    name: 'DIAG — ДИАГНОСТИКА, СПРАВКИ И СУДЕБНАЯ МЕДИЦИНА',
    tone: 'green',
    rows: [
      { code: 'D-01', name: 'Общий анализ крови / экспресс-тест на наркотики', price: 500, priceLabel: '500$' },
      { code: 'D-02', name: 'Рентгенография / Компьютерная томография (КТ)', price: 700, priceLabel: '700$' },
      { code: 'D-03', name: 'Выдача или обновление медицинской карты', price: 0, priceLabel: '0$' },
      { code: 'D-04', name: 'Медицинская справка (на оружие / вождение)', price: 1500, priceLabel: '1 500$' },
      { code: 'D-05', name: 'Официальная фиксация побоев (для LSPD/LSSD/Суда)', price: 800, priceLabel: '800$' },
      { code: 'D-06', name: 'Судебно-медицинская экспертиза / Освидетельствование', price: 1000, priceLabel: '1 000$' },
      { code: 'D-07', name: 'Узкоспециализированные анализы (ЗППП/ИППП и т.д.)', price: 600, priceLabel: '600$' },
    ],
  },
  {
    id: 'insurance',
    name: 'СТРАХОВАНИЕ',
    tone: 'purple',
    rows: [
      { code: 'EM', name: 'Спектр всех экстренных услуг, чек-ап здоровья. Сюда не относятся плановые операции, приёмы узкопрофильных специалистов!', price: 3000, priceLabel: '3 000$/месяц', info: 'Ежемесячная стоимость страхования.' },
    ],
  },
]

export const serviceGroups = groups

export const services = groups.flatMap((group) => group.rows.map((row) => ({
  id: row.code,
  ...row,
  category: group.name,
  groupId: group.id,
  variable: Boolean(row.variable),
})))
