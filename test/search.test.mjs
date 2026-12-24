import test from 'node:test'
import assert from 'node:assert/strict'
import { search, similar, closestIcons, narrowing } from '../src/search.js'
import { wordKeys } from '../src/text.js'

const names = (query, filter) => search(query, filter).found.map(f => f.shape.name)

/** Query = names, at least one of which has to be among the first three different names. */
const EXPECTED = `
корзина = cart shopping-cart
корзину = cart shopping-cart
cart = cart shopping-cart
сердечко = heart hearts
сердце = heart
like = like thumbs-up
лайк = like thumbs-up
меню = hamburger-menu menu
бургер меню = hamburger-menu menu
поиск = magnifier search
лупа = magnifier search
закрыть = close x
крестик = close x
галочка = check
плюс = add plus
добавить = add plus
назад = arrow-left
вперёд = arrow-right
вперед = arrow-right
вверх = arrow-up
вниз = arrow-down
стрелка вправо = arrow-right
домой = home house
дом = home house
профиль = user
личный кабинет = user-id user-circle id-card
вход = login log-in
войти = login log-in
выход = exit logout
регистрация = user-plus
настройки = settings cog gear
шестерёнка = settings cog gear
шестеренка = settings cog gear
уведомления = bell
колокольчик = bell
избранное = star bookmark heart
звезда = star
рейтинг = ranking star
комментарии = chat-round-line comment message-circle-text
чат = chat-round chat-square
письмо = letter mail
почта = letter mail
телефон = phone
позвонить = phone phone-calling
адрес = map-point map-pin
геолокация = gps map-point
карта = map
календарь = calendar
часы = clock watch-round watch-square
время = clock clock-circle
будильник = alarm alarm-clock
доставка = delivery truck
доставка еды = scooter delivery truck
магазин = shop store
скидка = sale percent ticket-sale
цена = dollar tag-price
оплата = hand-money bill card
способы оплаты = card
кошелёк = wallet
деньги = banknote money
рубль = ruble russian-ruble
банковская карта = card
чек = bill receipt
подарок = gift
фото = gallery image
камера = camera
видео = videocamera video
музыка = music-note music
пауза = pause
микрофон = microphone mic
громкость = volume
выключить звук = volume-off muted volume-cross
скачать = download
загрузить файл = upload file-download
поделиться = share
ссылка = link
скопировать = copy
редактировать = edit pen pencil
удалить = trash paper-bin delete
мусорка = trash paper-bin delete
папка = folder
файл = file
документ = document file-text
pdf = file-pdf
пдф = file-pdf
скрепка = paperclip
печать = printer stamp
распечатать = printer
сохранить = diskette save
фильтр = filter
сортировка = sort
обновить = refresh
загрузка = loader loading
глаз = eye
скрыть пароль = eye-closed eye-off
пароль = password lock-password
замок = lock
замки = lock
щит = shield
ключ = key
отпечаток пальца = fingerprint fingerprint-pattern
вопрос = question-circle
частые вопросы = question-circle
поддержка = headset chat-round-question-mark
информация = info info-circle
ошибка = danger folder-error
молния = bolt zap
огонь = fire flame
ракета = rocket
идея = lightbulb
цель = target
кубок = cup trophy
медаль = award medal
корона = crown
бриллиант = gem
график = chart graph
статистика = analytics chart
код = code
база данных = database
сервер = server
облако = cloud
вай фай = wi-fi wifi
wi-fi = wi-fi
блютуз = bluetooth
батарея = battery
ноутбук = laptop
компьютер = display monitor computer
клавиатура = keyboard
мышка = mouse
наушники = headphones headphones-round-sound
принтер = printer
робот = bot robot
нейросеть = brain-circuit ai-scan
искусственный интеллект = brain-circuit ai-scan
машина = car
такси = taxi car-taxi-front
самолёт = plane
велосипед = bicycling bike person-cycling
светофор = traffic-light
парковка = parking
солнце = sun
луна = moon
тёмная тема = moon
светлая тема = sun
дождь = cloud-rain
снежинка = snowflake
кофе = mug coffee cup-hot
пицца = pizza
торт = cake
яблоко = apple
эпл = apple
токен = toke-circle toke-square
окно = window-frame app-window app-windows
кот = cat
кошка = cat
собака = dog
цветок = flower rose
дерево = trees tree-pine
ёлка = tree-pine christmas-tree
день рождения = cake
спортзал = dumbbell
таблетки = pill pills
врач = stethoscope
больница = hospital
книга = book
школа = school
диплом = diploma certificate
портфель = case briefcase suitcase
команда = command user-group
улыбка = smile smile-circle
геймпад = gamepad gameboy
ножницы = scissors
палитра = palette
слои = layers
таблица = table sheet
список = list
чек-лист = checklist list-check
телеграм = telegram
тг = telegram
ватсап = whatsapp
гитхаб = github
фигма = figma
банк = landmark
банка = can
диван = sofa
дверь = door-open door-closed
скалка = rolling-pin
услуги = toolbox case-round concierge-bell
преимущества = verified-check badge-check medal-ribbon-star
возврат товара = undo-left package-x
самовывоз = shop store
тарифы = tag-price
вакансии = file-user case-round briefcase
режим работы = clock-circle clock
соцсети = telegram tiktok youtube facebook
недвижимость = home-2 house key
страхование = umbrella shield-check
налоги = calculator percent receipt
парикмахерская = scissors
search = magnifier search
home = home house
user = user
settings = settings
delete = trash
close = close x
next = arrow-right
arrow left = arrow-left
bell = bell
notification = bell
share = share
download = download
lock = lock
edit = edit pen
copy = copy
email = letter mail
sign in = login log-in
sign up = user-plus
log out = logout log-out exit
credit card = card credit-card
dark mode = moon
print = printer
hide password = eye-closed eye-off
rocket = rocket
добавить в корзину = cart-plus shopping-cart-plus
корзина с крестиком = cart-cross
разбитое сердце = heart-crack
папка с замком = folder-lock
добавить друга = user-plus
без интернета = wi-fi-off wifi-off
иконка корзины для сайта = cart
нужна иконка поиска = magnifier search
найди мне значок телефона = phone
`.trim().split('\n').map(line => line.split(' = '))

for (const [query, want] of EXPECTED) test(`search: ${query}`, () => {
  const top = [...new Set(names(query))].slice(0, 3)
  assert.ok(want.split(' ').some(name => top.includes(name)), `первые: ${top.join(', ')}`)
})

/** Запрос = рисунок, который обязан стоять первым. Проверено глазами: у части имён слово и рисунок не совпадают. */
const FIRST = `
сердечко = solar/heart
сердечки = solar/hearts
тележка = solar/shopping-cart vadivam/shopping-cart solar/cart-large
часы = vadivam/clock
наручные часы = solar/watch-round solar/watch-square
наушники = solar/headphones-round-sound solar/headphones-square-sound
беспроводные наушники = solar/airbuds
самолёт = vadivam/plane
plane = vadivam/plane
бумажный самолётик = solar/plane vadivam/send
привет = solar/hand-shake
рукопожатие = vadivam/handshake
светофор = sticker/traffic-light
трафик = solar/traffic
весы = solar/scale vadivam/scale
правосудие = vadivam/scale
scale = vadivam/scale
напольные весы = solar/scale
гайка = vadivam/bolt
молния = solar/bolt
скалка = solar/rolling-pin
половник = solar/ladle
венчик = solar/whisk
капельница = solar/dropper vadivam/iv-bag
пипетка = solar/pipette
спасательный круг = solar/help vadivam/life-buoy
вопрос = solar/question-circle
трансляция = solar/play-stream solar/translation solar/stream vadivam/airplay solar/screencast
перевод = vadivam/languages
пульт = solar/remote-controller
геймпад = solar/gamepad
приставка = solar/gameboy
самокат = solar/kick-scooter
скутер = solar/scooter
стул = solar/chair
кресло = solar/armchair
швабра = vadivam/mop
лапша = vadivam/bowl-chopsticks
крем = vadivam/tube-lotion
сэндвич = vadivam/sandwich
кекс = vadivam/cupcake
леденец = vadivam/lollipop
лопата = vadivam/shovel
кирка = vadivam/pickaxe
улитка = vadivam/snail
трефы = vadivam/club
омега = vadivam/omega
ромб = vadivam/diamond
воронка = solar/filter vadivam/funnel
крестик = solar/close
медицинский крест = vadivam/cross
удалить = vadivam/trash solar/paper-bin solar/trash-bin-2
бэкспейс = vadivam/backspace solar/backspace vadivam/delete
подписаться = solar/user-plus pixelarticons/subscriptions
мужская обувь = vadivam/sport-shoe
редактировать = solar/pen
животные = solar/cat vadivam/cat vadivam/dog
транспорт = solar/car solar/bus vadivam/car vadivam/bus
посуда = solar/mug solar/wineglass vadivam/cooking-pot
бытовая техника = solar/fridge solar/washing-machine solar/smart-vacuum-cleaner vadivam/washing-machine
финансы = solar/wallet solar/banknote
насекомые = vadivam/bug solar/bug vadivam/spider sticker/bee sticker/butterfly
фрукты = vadivam/grape vadivam/cherry vadivam/banana vadivam/citrus
оценить = solar/star vadivam/star
фильтровать = solar/filter vadivam/funnel
отклонить = solar/dislike solar/close-circle vadivam/circle-x
сравнить = vadivam/scale vadivam/git-compare vadivam/arrow-left-right
забронировать = solar/calendar-add vadivam/calendar-check
зарегистрироваться = solar/user-plus vadivam/user-plus
sign up = solar/user-plus vadivam/user-plus
авторизоваться = solar/login vadivam/log-in
ждать = solar/hourglass solar/clock-circle
вывести деньги = solar/hand-money solar/wallet-money vadivam/banknote-arrow-down
лететь = vadivam/plane sticker/plane
голосовать = vadivam/vote solar/revote
вычесть = solar/minus vadivam/minus vadivam/squares-subtract
осень = solar/leaf vadivam/leaf
авто = solar/car vadivam/car
`.trim().split('\n').map(line => line.split(' = '))

test('what comes first is what was asked for', () => {
  const wrong = FIRST.map(([query, want]) => { const { shape } = search(query).found[0] ?? { shape: {} }; return want.split(' ').includes(`${shape.set}/${shape.name}`) ? '' : `${query}: ${shape.set}/${shape.name}` }).filter(Boolean)
  assert.deepEqual(wrong, [])
})

test('typos, the wrong layout, two words as one', () => {
  for (const [query, as, name] of [
    ['карзина', 'корзина', 'cart'], ['rjhpbyf', 'корзина', 'cart'], ['сфке', 'cart', 'cart'], ['cthlwt', 'сердце', 'heart'], ['hart', 'heart', 'heart'],
    ['serch', 'search', 'search'], ['settngs', 'settings', 'settings'], ['тилефон', 'телефон', 'phone'], ['shoppingcart', 'shopping cart', 'shopping-cart'], ['arrowleft', 'arrow left', 'arrow-left'],
  ]) {
    const result = search(query)
    assert.equal(result.read[0]?.as, as, query)
    assert.ok(result.found.slice(0, 4).some(f => f.shape.name === name), `${query}: ${result.found.slice(0, 4).map(f => f.shape.name)}`)
  }
})

test('ordinary words are not taken for the other layout', () => {
  for (const query of ['бухгалтер', 'маникюр', 'охота', 'квазимодо', 'zzzzzz', 'йогурт', 'арбуз', 'e-mail']) assert.ok(!search(query).read.some(r => r.word === query && /^[a-z]/.test(r.as) !== /^[a-z]/.test(query)), query)
})

test('an unknown word does not turn into another one', () => {
  // Similar to words we know, but these are not typos.
  for (const query of ['арбуз', 'огурец', 'помидор', 'козырь', 'гвоздь']) assert.deepEqual(search(query).read, [], query)
})

test('every form of a word leads to the same icons', () => {
  for (const forms of ['корзина корзины корзину корзин корзиной', 'замок замки замка', 'альбом альбомы альбома', 'диплом дипломы', 'архив архивы', 'звезда звёзды звездой', 'кнопка кнопки кнопок', 'настройка настройки настроек', 'мышь мыши', 'день дни'].map(s => s.split(' '))) {
    const first = new Set(wordKeys(forms[0].replaceAll('ё', 'е')))
    for (const form of forms.slice(1)) assert.ok(wordKeys(form.replaceAll('ё', 'е')).some(k => first.has(k)) || search(form).found[0]?.shape.name === search(forms[0]).found[0]?.shape.name, `${forms[0]} and ${form}`)
  }
})

test('the look of an icon in a query', () => {
  assert.deepEqual(search('залитая корзина').styles, ['bold', 'solid'])
  assert.equal(search('пиксельное сердце').set, 'pixelarticons')
  assert.equal(search('цветной кот').set, 'sticker')
  assert.ok(search('красная корзина').colors); assert.ok(names('красная корзина').includes('cart'))
  assert.ok(search('pixel heart').found.every(f => f.shape.set === 'pixelarticons'))
})

test('filters', () => {
  assert.ok(search('сердце', { set: 'vadivam' }).found.every(f => f.shape.set === 'vadivam'))
  assert.ok(search('сердце', { style: 'bold' }).found.every(f => f.shape.styles.includes('bold')))
  assert.ok(search('', { category: 'food' }).found.every(f => f.shape.category === 'food'))
  assert.equal(search('корзина', { set: 'solar', style: 'solid' }).found.length, 0)
})

test('what is not there is not there', () => {
  for (const query of ['квазимодо', 'абырвалг', 'qqqqqq', '%%%', '🛒', 'ы']) assert.equal(search(query).found.length, 0, query)
  assert.deepEqual(search('корзина абырвалг').unknown, ['абырвалг']); assert.ok(names('корзина абырвалг').includes('cart'))
  assert.deepEqual(similar('квазимодо'), []); assert.deepEqual(similar('ведьмак'), ['ведьма']); assert.ok(closestIcons('solar/hart').includes('solar/heart'))
})

test('a query that says nothing is recognised', () => {
  for (const query of ['иконка', 'все иконки', 'icons', 'svg', 'значок']) assert.ok(search(query).general, query)
  for (const query of ['кнопка', 'корзина', 'все сердца']) assert.ok(!search(query).general, query)
})

test('the words that narrow a broad query do help', () => {
  const words = narrowing(search('стрелка').found, 'стрелка', true)
  assert.ok(words.length >= 3)
  for (const word of words) assert.ok(search(`стрелка ${word}`).found.length, word)
})

test('strange input does not break the search', () => {
  for (const query of ['а'.repeat(5000), 'корзина '.repeat(300), '\0\n\t', '__proto__', 'constructor', '(((', '<script>', '../..', '𝒄𝒂𝒓𝒕', '=cart', "'; drop table"]) assert.ok(Array.isArray(search(query).found), query.slice(0, 20))
})
