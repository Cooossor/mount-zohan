export const PRICE_MULTIPLIER = 4

const rawProducts = `
Tylenol Extra Strength 500 mg, 100 ct|Acetaminophen 500 mg|Боль и температура|Таблетки|9.49
CVS Acetaminophen 500 mg, 100 ct|Acetaminophen 500 mg|Боль и температура|Таблетки|9.49
Advil 200 mg, 100 ct|Ibuprofen 200 mg|Боль и температура|Таблетки|12.99
CVS Ibuprofen 200 mg, 100 ct|Ibuprofen 200 mg|Боль и температура|Таблетки|8.79
Aleve 220 mg, 100 ct|Naproxen sodium 220 mg|Боль и температура|Таблетки|14.99
Bayer Aspirin 325 mg, 100 ct|Aspirin 325 mg|Боль и температура|Таблетки|10.49
Bayer Low Dose Aspirin 81 mg, 120 ct|Aspirin 81 mg|Боль и температура|Таблетки|8.99
Excedrin Extra Strength, 100 ct|Acetaminophen / Aspirin / Caffeine|Боль и температура|Таблетки|15.49
Motrin IB 200 mg, 100 ct|Ibuprofen 200 mg|Боль и температура|Таблетки|12.49
Midol Complete, 40 ct|Acetaminophen / Caffeine / Pyrilamine|Боль и температура|Каплеты|11.99
Voltaren Arthritis Pain Gel 1.7 oz|Diclofenac sodium topical 1%|Боль и температура|Гель|14.99
Salonpas Pain Relieving Patches, 20 ct|Menthol / Methyl salicylate|Боль и температура|Пластыри|11.49
Claritin 10 mg, 30 ct|Loratadine 10 mg|Аллергия|Таблетки|19.99
Walgreens Loratadine 10 mg, 30 ct|Loratadine 10 mg|Аллергия|Таблетки|17.99
Zyrtec 10 mg, 30 ct|Cetirizine HCl 10 mg|Аллергия|Таблетки|21.99
Walgreens Cetirizine 10 mg, 30 ct|Cetirizine HCl 10 mg|Аллергия|Таблетки|17.99
Allegra 180 mg, 30 ct|Fexofenadine HCl 180 mg|Аллергия|Таблетки|23.99
Benadryl 25 mg, 24 ct|Diphenhydramine HCl 25 mg|Аллергия|Таблетки|8.49
Nasacort 24HR, 120 sprays|Triamcinolone acetonide|Аллергия|Назальный спрей|18.99
Flonase Allergy Relief, 120 sprays|Fluticasone propionate|Аллергия|Назальный спрей|19.99
Astepro Allergy, 120 sprays|Azelastine HCl|Аллергия|Назальный спрей|19.99
Pataday Once Daily Relief, 2.5 mL|Olopatadine HCl|Аллергия|Глазные капли|18.49
Mucinex 600 mg, 20 ct|Guaifenesin 600 mg|Простуда и кашель|Таблетки|15.99
Mucinex DM, 20 ct|Guaifenesin / Dextromethorphan|Простуда и кашель|Таблетки|17.99
Robitussin DM Max, 4 fl oz|Dextromethorphan / Guaifenesin|Простуда и кашель|Сироп|11.99
Delsym 12 Hour Cough, 3 fl oz|Dextromethorphan polistirex|Простуда и кашель|Суспензия|13.99
Vicks DayQuil Cold & Flu, 24 ct|Acetaminophen / Dextromethorphan / Phenylephrine|Простуда и кашель|Каплеты|13.49
Vicks NyQuil Cold & Flu, 24 ct|Acetaminophen / Dextromethorphan / Doxylamine|Простуда и кашель|Каплеты|13.49
Theraflu Daytime Severe Cold, 6 ct|Acetaminophen / Dextromethorphan / Phenylephrine|Простуда и кашель|Порошок|10.99
Chloraseptic Sore Throat Spray, 6 oz|Phenol 1.4%|Простуда и кашель|Спрей|8.49
Cepacol Extra Strength, 16 ct|Benzocaine / Menthol|Простуда и кашель|Леденцы|6.99
Halls Relief Mentho-Lyptus, 30 ct|Menthol|Простуда и кашель|Леденцы|4.49
Vicks VapoRub, 1.76 oz|Camphor / Eucalyptus / Menthol|Простуда и кашель|Мазь|8.99
Arm & Hammer Simply Saline, 1.5 oz|Sodium chloride|Простуда и кашель|Назальный спрей|6.99
Pepcid AC Maximum Strength 20 mg, 25 ct|Famotidine 20 mg|ЖКТ|Таблетки|9.19
up&up Famotidine 20 mg, 200 ct|Famotidine 20 mg|ЖКТ|Таблетки|11.89
Prilosec OTC 20 mg, 42 ct|Omeprazole 20 mg|ЖКТ|Таблетки|23.49
up&up Omeprazole 20 mg, 42 ct|Omeprazole 20 mg|ЖКТ|Таблетки|9.99
Nexium 24HR 20 mg, 42 ct|Esomeprazole magnesium|ЖКТ|Капсулы|25.99
Tums Ultra Strength 1000, 72 ct|Calcium carbonate|ЖКТ|Жевательные таблетки|8.99
Rolaids Extra Strength, 60 ct|Calcium carbonate / Magnesium hydroxide|ЖКТ|Жевательные таблетки|7.49
Pepto-Bismol, 8 fl oz|Bismuth subsalicylate|ЖКТ|Жидкость|8.99
Pepto-Bismol Chewables, 30 ct|Bismuth subsalicylate|ЖКТ|Жевательные таблетки|7.99
Imodium A-D 2 mg, 24 ct|Loperamide HCl 2 mg|ЖКТ|Каплеты|14.99
Gas-X Extra Strength 125 mg, 30 ct|Simethicone 125 mg|ЖКТ|Капсулы|9.49
MiraLAX, 17.9 oz|Polyethylene glycol 3350|ЖКТ|Порошок|22.99
Dulcolax 5 mg, 25 ct|Bisacodyl 5 mg|ЖКТ|Таблетки|8.49
Senokot 8.6 mg, 60 ct|Sennosides 8.6 mg|ЖКТ|Таблетки|12.49
Metamucil Fiber Thins, 24 ct|Psyllium husk fiber|ЖКТ|Вафли|12.99
Lactaid Fast Act, 60 ct|Lactase enzyme|ЖКТ|Таблетки|15.49
Dramamine Original, 36 ct|Dimenhydrinate 50 mg|ЖКТ|Таблетки|10.99
Bonine 25 mg, 16 ct|Meclizine HCl 25 mg|ЖКТ|Жевательные таблетки|8.99
Cortizone-10 Maximum Strength, 2 oz|Hydrocortisone 1%|Кожа и первая помощь|Крем|8.99
Lotrimin AF Cream, 0.42 oz|Clotrimazole 1%|Кожа и первая помощь|Крем|12.49
Lamisil AT Cream, 1 oz|Terbinafine HCl 1%|Кожа и первая помощь|Крем|17.99
Neosporin Original Ointment, 1 oz|Bacitracin / Neomycin / Polymyxin B|Кожа и первая помощь|Мазь|11.49
Polysporin Ointment, 1 oz|Bacitracin / Polymyxin B|Кожа и первая помощь|Мазь|10.99
Aquaphor Healing Ointment, 3.5 oz|Petrolatum 41%|Кожа и первая помощь|Мазь|11.99
Calamine Lotion, 6 oz|Calamine / Zinc oxide|Кожа и первая помощь|Лосьон|7.49
Benzoyl Peroxide 10% Acne Wash, 5.5 oz|Benzoyl peroxide 10%|Кожа и первая помощь|Средство для умывания|9.99
Differin Acne Treatment Gel 0.1%, 15 g|Adapalene 0.1%|Кожа и первая помощь|Гель|15.99
Compound W Gel, 0.25 oz|Salicylic acid 17%|Кожа и первая помощь|Гель|9.99
Abreva Cold Sore Treatment, 2 g|Docosanol 10%|Кожа и первая помощь|Крем|21.99
Orajel 4X Medicated, 0.33 oz|Benzocaine 20%|Кожа и первая помощь|Гель|8.99
Refresh Tears, 15 mL|Carboxymethylcellulose sodium 0.5%|Глаза и уход|Глазные капли|12.99
Systane Ultra, 10 mL|Polyethylene glycol / Propylene glycol|Глаза и уход|Глазные капли|13.99
Visine Red Eye Comfort, 0.5 oz|Tetrahydrozoline HCl|Глаза и уход|Глазные капли|8.49
Debrox Earwax Removal, 0.5 oz|Carbamide peroxide 6.5%|Глаза и уход|Ушные капли|9.99
Biotene Dry Mouth Oral Rinse, 16 oz|Moisturizing oral rinse|Глаза и уход|Ополаскиватель|10.99
Orajel Antiseptic Mouth Sore Rinse, 16 oz|Hydrogen peroxide 1.5%|Глаза и уход|Ополаскиватель|9.49
Vagisil Anti-Itch Creme, 1 oz|Benzocaine / Resorcinol|Женское здоровье|Крем|8.99
Monistat 1 Tioconazole, 1 dose|Tioconazole 6.5%|Женское здоровье|Вагинальная мазь|19.99
Monistat 7 Miconazole, 7 dose|Miconazole nitrate 2%|Женское здоровье|Крем|16.99
AZO Urinary Pain Relief, 24 ct|Phenazopyridine HCl 95 mg|Женское здоровье|Таблетки|9.49
Children's Tylenol, 4 fl oz|Acetaminophen 160 mg/5 mL|Детское OTC|Суспензия|9.99
Children's Motrin, 4 fl oz|Ibuprofen 100 mg/5 mL|Детское OTC|Суспензия|9.99
Children's Claritin 5 mg, 30 ct|Loratadine 5 mg|Детское OTC|Жевательные таблетки|14.99
Children's Zyrtec, 4 fl oz|Cetirizine HCl|Детское OTC|Сироп|15.99
Little Remedies Saline Spray, 1.5 oz|Sodium chloride|Детское OTC|Назальный спрей|6.49
Johnson & Johnson First Aid Kit, 80 pc|Аптечка первой помощи|Аксессуары|Набор|11.29
up&up First Aid Kit, 85 pc|Аптечка первой помощи|Аксессуары|Набор|6.99
Band-Aid Flexible Fabric, 100 ct|Пластыри|Аксессуары|Пластыри|8.99
Nexcare Waterproof Bandages, 50 ct|Водостойкие пластыри|Аксессуары|Пластыри|7.99
Sterile Gauze Pads 3x3, 25 ct|Стерильная марля|Аксессуары|Перевязочный материал|6.49
Self-Adherent Wrap, 2 in|Самофиксирующий бинт|Аксессуары|Бинт|5.99
ACE Elastic Bandage 3 in|Эластичный бинт|Аксессуары|Бинт|9.49
Digital Oral Thermometer|Цифровой термометр|Аксессуары|Термометр|12.99
No-Touch Forehead Thermometer|Бесконтактный термометр|Аксессуары|Термометр|39.99
Automatic Upper Arm Blood Pressure Monitor|Тонометр|Аксессуары|Монитор|49.99
Fingertip Pulse Oximeter|Пульсоксиметр|Аксессуары|Монитор|29.99
Reusable Hot/Cold Pack|Гелевый компресс|Аксессуары|Компресс|8.99
Heating Pad Standard|Электрическая грелка|Аксессуары|Грелка|24.99
Weekly Pill Organizer AM/PM|Органайзер для таблеток|Аксессуары|Органайзер|7.49
Pill Cutter|Резак для таблеток|Аксессуары|Аксессуар|6.99
Pill Crusher|Измельчитель таблеток|Аксессуары|Аксессуар|9.99
Disposable Face Masks, 50 ct|Медицинские маски|Аксессуары|Маски|9.99
Nitrile Exam Gloves, 100 ct|Нитриловые перчатки|Аксессуары|Перчатки|14.99
Alcohol Prep Pads, 100 ct|70% isopropyl alcohol|Аксессуары|Салфетки|4.99
Hand Sanitizer 8 oz|Ethyl alcohol antiseptic|Аксессуары|Антисептик|5.49
Saline Wound Wash 7.4 oz|Sterile saline|Аксессуары|Промывание|8.99
Cotton Swabs, 500 ct|Ватные палочки|Аксессуары|Уход|4.99
Instant Cold Pack|Одноразовый холодный пакет|Аксессуары|Компресс|3.99
Compression Knee Sleeve|Компрессионный наколенник|Аксессуары|Ортопедия|18.99
Wrist Support Brace|Фиксатор запястья|Аксессуары|Ортопедия|19.99
Lumbar Support Belt|Поясничный бандаж|Аксессуары|Ортопедия|29.99
Crutches Adjustable Pair|Регулируемые костыли|Аксессуары|Мобильность|39.99
Walking Cane Adjustable|Регулируемая трость|Аксессуары|Мобильность|24.99
Reusable Ice Bag|Многоразовый пузырь для льда|Аксессуары|Компресс|8.49
Trojan ENZ Lubricated Condoms, 12 ct|Latex condoms|Контрацепция|Презервативы|9.99
Trojan Ultra Thin Condoms, 12 ct|Latex condoms|Контрацепция|Презервативы|11.49
Trojan Magnum Large Size Condoms, 12 ct|Latex condoms|Контрацепция|Презервативы|12.49
Durex Extra Sensitive Condoms, 12 ct|Latex condoms|Контрацепция|Презервативы|10.99
Durex Invisible Ultra Thin Condoms, 10 ct|Latex condoms|Контрацепция|Презервативы|12.99
SKYN Original Non-Latex Condoms, 12 ct|Polyisoprene condoms|Контрацепция|Презервативы|11.99
SKYN Elite Ultra Thin Condoms, 10 ct|Polyisoprene condoms|Контрацепция|Презервативы|13.49
FC2 Internal Condoms, 3 ct|Nitrile internal condoms|Контрацепция|Внутренние презервативы|11.99
VCF Vaginal Contraceptive Film, 9 ct|Nonoxynol-9 spermicide|Контрацепция|Спермицидная плёнка|14.49
VCF Contraceptive Gel, 10 applicators|Nonoxynol-9 spermicide|Контрацепция|Спермицидный гель|16.99
Today Contraceptive Sponge, 3 ct|Nonoxynol-9 contraceptive sponge|Контрацепция|Контрацептивная губка|17.99
Plan B One-Step, 1 tablet|Levonorgestrel 1.5 mg|Контрацепция|Экстренная контрацепция OTC|39.99
Take Action Emergency Contraceptive, 1 tablet|Levonorgestrel 1.5 mg|Контрацепция|Экстренная контрацепция OTC|34.99
Opill Daily Oral Contraceptive, 28 ct|Norgestrel 0.075 mg OTC|Контрацепция|Безрецептурный контрацептив|19.99
K-Y Jelly Personal Lubricant, 4 oz|Water-based lubricant|Интимный уход|Гель-смазка|8.99
K-Y Liquid Personal Lubricant, 2.5 oz|Water-based lubricant|Интимный уход|Гель-смазка|9.49
Astroglide Liquid Personal Lubricant, 2.5 oz|Water-based lubricant|Интимный уход|Гель-смазка|9.99
Astroglide Gel Personal Lubricant, 4 oz|Water-based gel lubricant|Интимный уход|Гель-смазка|11.49
Good Clean Love BioNude Lubricant, 3 oz|Water-based lubricant|Интимный уход|Гель-смазка|12.99
Replens Long-Lasting Vaginal Moisturizer, 8 ct|Vaginal moisturizer|Интимный уход|Увлажняющий гель|14.99
Vagisil pH Balance Daily Intimate Wash, 12 oz|Intimate wash|Интимный уход|Средство для ухода|8.49
Summer's Eve Simply Sensitive Wash, 15 oz|Intimate wash|Интимный уход|Средство для ухода|7.99
First Response Early Result Pregnancy Test, 3 ct|hCG urine test|Тесты и планирование|Тест на беременность|15.99
Clearblue Digital Pregnancy Test, 2 ct|hCG urine test|Тесты и планирование|Цифровой тест|17.99
Pregmate Pregnancy Test Strips, 25 ct|hCG urine test strips|Тесты и планирование|Тест-полоски|12.99
Clearblue Advanced Digital Ovulation Test, 10 ct|LH / estrogen urine test|Тесты и планирование|Тест на овуляцию|29.99
Pregmate Ovulation Test Strips, 25 ct|LH urine test strips|Тесты и планирование|Тест-полоски|13.99
AZO Test Strips UTI, 3 ct|Leukocytes / nitrite urine test|Тесты и планирование|Домашний тест|11.49
Always Ultra Thin Pads Regular, 44 ct|Menstrual pads|Женское здоровье|Прокладки|10.99
Tampax Pearl Regular, 36 ct|Tampons|Женское здоровье|Тампоны|10.99
Carefree Original Pantiliners, 60 ct|Pantiliners|Женское здоровье|Ежедневные прокладки|7.49
DivaCup Menstrual Cup Model 1|Reusable menstrual cup|Женское здоровье|Менструальная чаша|29.99
Midol Heat Vibes Menstrual Heat Patch, 3 ct|Heat therapy patch|Женское здоровье|Тепловой пластырь|10.99
Mount Zonah Wellness Compact Personal Massager|Rechargeable wellness massager|18+ Wellness|Персональный массажёр|24.99
Mount Zonah Wellness Mini Personal Massager|Compact rechargeable wellness massager|18+ Wellness|Компактный массажёр|19.99
Mount Zonah Wellness Couples Massager|Soft silicone wellness accessory|18+ Wellness|Массажёр для пар|29.99
Mount Zonah Wellness Silicone Ring Set, 3 ct|Flexible silicone wellness rings|18+ Wellness|Набор колец|14.99
Mount Zonah Wellness Pelvic Floor Trainer|Silicone pelvic floor trainer|18+ Wellness|Тренажёр мышц тазового дна|26.99
Mount Zonah Wellness Premium Water-Based Gel, 5 oz|Water-based intimate wellness gel|18+ Wellness|Интимный гель|12.99
Mount Zonah Wellness Toy Cleaner, 6 oz|Toy and intimate accessory cleaner|18+ Wellness|Средство для очистки|10.99
Mount Zonah Wellness Discreet Storage Pouch|Washable storage pouch|18+ Wellness|Чехол для хранения|8.99
`.trim()

function productImage(index) {
  return `/pharmacy/products/${String(index + 1).padStart(3, '0')}.svg`
}

export const pharmacyProducts = rawProducts
  .split('\n')
  .filter(Boolean)
  .map((line, index) => {
    const [name, active, category, form, la] = line.split('|')
    const basePrice = Number(la)

    return {
      id: index + 1,
      name,
      active,
      category,
      form,
      la: basePrice,
      price: Number((basePrice * PRICE_MULTIPLIER).toFixed(2)),
      icon: category === 'Аксессуары' ? '□' : (category === '18+ Wellness' ? '18+' : '+'),
      adult: category === '18+ Wellness',
      adultVisual: category === '18+ Wellness'
        ? (/Ring/i.test(name) ? 'rings'
          : /Pelvic Floor/i.test(name) ? 'trainer'
          : /Cleaner|Gel/i.test(name) ? 'bottle'
          : /Pouch/i.test(name) ? 'pouch'
          : /Couples/i.test(name) ? 'couples'
          : 'massager')
        : '',
      image: category === '18+ Wellness' ? '' : productImage(index),
    }
  })
