// Finds drawings by Russian and English words.
import { shapes, SETS, STYLES, CATEGORIES } from './library.js'
import { splitWords, normalize, wordKeys, isRussian, switchLayout, distance, slip, ALIKE } from './text.js'

const SKIP = new Set(splitWords('в во на с со из от до для и или к ко по у о об под над за при the an of to in on with for and or by my'))
const FILLERS = new Set(splitWords(`иконка иконки иконку иконок значок значки значка символ картинка картинку рисунок кнопка кнопки кнопку кнопок сайт сайта сайте приложение приложения проект нужна нужен нужно найди покажи дай сделать
  icon icons symbol pictogram glyph svg image picture button site website app ui find show me a а`))
/** «Все иконки», "svg": such a query does not say what is drawn. */
const GENERAL = new Set(splitWords('иконка иконки иконку иконок значок значки символ все icon icons symbol symbols pictogram glyph svg all'))
const ADJECTIVE = /[а-я]{2}(ая|яя|ый|ий|ое|ее|ые|ие)$/
const COLORS = new Set(splitWords(`красный оранжевый желтый зеленый голубой синий фиолетовый розовый черный белый серый коричневый золотой серебряный
  red orange yellow green blue purple violet pink black white gray grey brown gold silver`).flatMap(wordKeys))

// Words about the look of an icon: «залитая корзина» (a filled cart), "pixel cart".
const LOOKS = new Map()
for (const [names, look] of [
  ['залитый закрашенный сплошной заполненный filled solid', { styles: ['bold', 'solid'] }],
  ['контурный линейный тонкий outlined linear', { styles: ['linear', 'outline', 'regular'] }],
  ['двухцветный двуцветный duotone', { styles: ['bold-duotone', 'line-duotone'] }],
  ['пиксельный пиксель pixel pixelated', { set: 'pixelarticons' }],
  ['цветной разноцветный наклейка стикер colorful colored sticker', { set: 'sticker' }],
]) for (const word of splitWords(names)) for (const key of wordKeys(word)) LOOKS.set(key, look)

const phraseKeys = list => list.map(wordKeys).reduce((all, keys) => all.flatMap(a => keys.map(k => a ? `${a} ${k}` : k)), [''])
/** The word in exactly the same form: «банк» has to find a bank first, and a jar, «банка», only after that. */
const exactKey = list => `=${list.join(' ')}`
const required = list => { const main = list.filter(w => !SKIP.has(w)); return main.length ? main : list }

// Parts of a name that hardly change its meaning: cart-2, cart-large, circle-check.
const SMALL = new Set(splitWords('circle square rounded round large big small minimal minimalistic angle alt glyph line box unread dashed'))
const extra = ({ parts }, mask) => parts.reduce((sum, part, i) => sum + (mask >> i & 1 ? 0 : /^\d+$/.test(part) ? 0.02 : SMALL.has(part) ? 0.04 : 0.1), 0)

/** What a word, or several words in a row, will find: key to drawings. mask: which parts of the name the word explains. */
const lookup = new Map()
const vocabulary = new Map()
function learn(text, hits) {
  const list = required(splitWords(text))
  if (!list.length) return
  for (const key of [...phraseKeys(list), exactKey(list)]) {
    if (!lookup.has(key)) lookup.set(key, new Map())
    const found = lookup.get(key)
    for (const [shape, weight, mask] of hits) {
      const was = found.get(shape)
      if (!was || weight > was.weight || weight === was.weight && extra(shape, mask) < extra(shape, was.mask)) found.set(shape, { weight, mask })
    }
  }
  if (list.length === 1 && list[0].length > 2) for (const key of wordKeys(list[0])) if (!vocabulary.has(key)) vocabulary.set(key, text.toLowerCase())
}

const byEntry = new Map()
for (const shape of shapes) {
  for (const { entry, mask } of shape.matches) {
    if (!byEntry.has(entry)) byEntry.set(entry, [])
    byEntry.get(entry).push([shape, mask])
  }
  const { parts } = shape, all = (1 << parts.length) - 1, whole = shape.matches.filter(m => m.alone).map(m => m.mask)
  for (let from = 0; from < parts.length; from++) for (let to = from + 1; to <= parts.length; to++) {
    const mask = ((1 << to - from) - 1) << from
    if (!whole.some(w => w & mask && w & ~mask)) learn(parts.slice(from, to).join(' '), [[shape, shape.misnamed ? 0.6 : 1, mask]])
  }
  shape.tags.forEach((tag, i) => learn(tag, [[shape, Math.max(0.5 - 0.01 * i, 0.4), all]]))
}
for (const [entry, found] of byEntry) for (const { text, weight } of entry.words) learn(text, found.map(([shape, mask]) => [shape, weight, mask]))
for (const [id, { ru, en }] of CATEGORIES) for (const text of [id, ...ru.split(' и '), ...en.split(' and ')]) learn(text, shapes.filter(s => s.category === id).map(s => [s, 0.45, (1 << s.parts.length) - 1]))

/** Pixel icons and coloured stickers do not suit every site, so other things being equal they come after the plain ones. */
const STYLISED = { pixelarticons: 0.96, sticker: 0.95 }
const SET_ORDER = Object.keys(SETS)
const order = (a, b) => b.score - a.score || SET_ORDER.indexOf(a.shape.set) - SET_ORDER.indexOf(b.shape.set) || a.shape.name.length - b.shape.name.length || (a.shape.name < b.shape.name ? -1 : 1)

/**
 * @param {string} query
 * @param {{ set?: string, style?: string, category?: string }} [filter]
 * @returns {{ found: { shape: import('./library.js').Shape, score: number }[], read: { word: string, as: string }[], unknown: string[],
 *   partly: boolean, colors: boolean, general: boolean, set?: string, styles?: string[] }} general: the query does not say what is drawn
 */
export function search(query, filter = {}) {
  let tokens = required(splitWords(query.slice(0, 200)).slice(0, 12))
  const layout = switchLayout(query.slice(0, 200))
  // What share of the letters falls on words we know. Single letters do not count: «бухгалтер» in the other layout starts with "e".
  const known = list => list.filter(w => w.length > 1 && (FILLERS.has(w) || wordKeys(w).some(k => lookup.has(k) || LOOKS.has(k) || COLORS.has(k)))).join('').length / (list.join('').length || 1)
  const other = required(splitWords(layout).slice(0, 12))
  const read = []
  // The keys «хъжэбю» are punctuation in the English layout: «сфке» is cart, while «арбуз» is just a word we do not know.
  const wrongLayout = !/[хъжэбюё]/i.test(query)
  if (wrongLayout && known(tokens) < 0.5 && known(other) > known(tokens)) { read.push({ word: query.trim(), as: other.join(' ') }); tokens = other }

  const isLook = w => wordKeys(w).some(k => LOOKS.has(k)), isColor = w => wordKeys(w).some(k => COLORS.has(k))
  const main = tokens.filter(w => !isLook(w) && !isColor(w)), about = main.filter(w => !GENERAL.has(w))
  let { set } = filter, styles = filter.style ? [filter.style] : undefined, colors = false, general = false
  if (about.some(w => !FILLERS.has(w)) || main.length && !about.length) {
    for (const w of tokens) for (const look of wordKeys(w).map(k => LOOKS.get(k)).filter(Boolean)) { set ??= look.set; styles ??= look.styles }
    colors = tokens.some(isColor)
    general = !about.length
    tokens = about.length ? main : []
  }
  const allowed = s => (!set || s.set === set) && (!styles || styles.some(x => s.styles.includes(x))) && (!filter.category || s.category === filter.category)
  const result = { read, unknown: [], partly: false, colors, general, set, styles }
  if (!tokens.length && query.trim() && !general) return { ...result, found: [] }
  if (!tokens.length) return { ...result, found: shapes.filter(allowed).map(shape => ({ shape, score: 0 })).sort(order) }

  tokens = tokens.flatMap(word => {
    const parts = !FILLERS.has(word) && !isKnown(word) && !nearest(word) && unglue(word)
    if (parts) read.push({ word, as: parts.join(' ') })
    return parts || word
  })
  const spare = tokens.map(w => FILLERS.has(w))
  if (spare.every(Boolean)) spare.fill(false)
  const total = spare.filter(s => !s).length
  /** The pieces of the query that found something: words from..to. */
  const spans = []
  for (let from = 0; from < tokens.length; from++) for (let to = from + 1; to <= Math.min(tokens.length, from + 5); to++) {
    if (to === from + 1 && spare[from]) continue
    // «Мужская обувь», men's shoes: if nothing fits both words, shoes matter more than men's.
    const part = tokens.slice(from, to), scale = to === from + 1 && total > 1 && ADJECTIVE.test(part[0]) ? 0.9 : 1
    for (const key of phraseKeys(part)) if (lookup.has(key)) spans.push({ from, to, hits: lookup.get(key), scale })
    if (lookup.has(exactKey(part))) spans.push({ from, to, hits: lookup.get(exactKey(part)), scale: scale * 1.02 })
  }
  tokens.forEach((word, i) => {
    if (spare[i] || spans.some(s => s.from <= i && i < s.to)) return
    const near = nearest(word)
    if (!near) return result.unknown.push(word)
    read.push({ word, as: near.word })
    spans.push({ from: i, to: i + 1, hits: lookup.get(near.key), scale: near.scale })
  })

  const candidates = new Set(spans.flatMap(s => [...s.hits.keys()]))
  let found = []
  for (const shape of candidates) {
    if (!allowed(shape)) continue
    // The best way to cut the query into pieces: best[i] for the words from i to the end.
    const best = Array(tokens.length + 1).fill(null)
    best[tokens.length] = { sum: 0, words: 0, mask: 0 }
    for (let i = tokens.length - 1; i >= 0; i--) {
      best[i] = best[i + 1]
      for (const s of spans) {
        const hit = s.from === i && s.hits.get(shape)
        if (!hit) continue
        const words = spare.slice(i, s.to).filter(x => !x).length, bonus = (s.to - i - words) * 0.05
        const sum = best[s.to].sum + hit.weight * s.scale * words + bonus
        if (sum > best[i].sum) best[i] = { sum, words: best[s.to].words + words, mask: best[s.to].mask | hit.mask }
      }
    }
    const { sum, words, mask } = best[0]
    if (words) found.push({ shape, words, score: (sum / total - extra(shape, mask)) * (STYLISED[shape.set] ?? 1) })
  }
  const most = found.reduce((n, f) => Math.max(n, f.words), 0)
  found = found.filter(f => f.words === most).sort(order)
  result.partly = most > 0 && most < total - result.unknown.length
  const floor = Math.max((found[0]?.score ?? 0) * 0.5, 0.2)
  return { ...result, found: found.filter(f => f.score >= floor) }
}

const isKnown = word => wordKeys(word).some(k => lookup.has(k))
const PREFIXES = { видео: 'видео', фото: 'фото', аудио: 'аудио', радио: 'радио', кино: 'кино', авто: 'авто', вело: 'велосипед', мото: 'мотоцикл', теле: 'телевизор', электро: 'электричество' }
/** Two words written as one: shoppingcart, фотогалерея, велопарковка. Or a familiar beginning: видеонаблюдение. */
function unglue(word) {
  const start = Object.keys(PREFIXES).find(s => word.startsWith(s) && word.length > s.length + 2)
  if (start) return isKnown(word.slice(start.length)) ? [PREFIXES[start], word.slice(start.length)] : [PREFIXES[start]]
  const least = isRussian(word) ? 4 : 3, whole = part => lookup.has(exactKey([part]))
  for (let i = word.length - least; i >= least; i--) if (whole(word.slice(0, i)) && whole(word.slice(i))) return [word.slice(0, i), word.slice(i)]
}

/** How much a word names an icon by itself: 1 for "heart", 0.5 for words that are only close in meaning. */
const strength = key => Math.max(...[...lookup.get(key).values()].map(hit => hit.weight))

const SUFFIX = /^(н|к|ск|ик|ок|ек|ер|ов|ев|льн|ичн|очк|ечк|ушк|ник|щик|чик|ист|s|es|ed|er|or|y|ly|al|ing)$/
/** The most similar word in the dictionary: the same word with another suffix, the beginning of a word, or one or two typos. */
function nearest(word) {
  let best = null
  for (const key of wordKeys(word)) for (const [known, text] of vocabulary) {
    // Hardly anybody gets the first letter wrong, and without this rule unrelated words turn up: корова and ворона, a cow and a crow.
    const ru = isRussian(key)
    if (known[0] !== key[0] || known.length < 3 || isRussian(known) !== ru) continue
    let scale = 0
    if (known.length >= 4 && key.startsWith(known) && SUFFIX.test(key.slice(known.length))) scale = 0.85
    else if (key.length >= (ru ? 6 : 4) && known.startsWith(key)) scale = 0.8 - 0.02 * (known.length - key.length)
    else {
      const short = Math.min(key.length, known.length), limit = short >= 8 ? 2 : short >= 4 ? 1 : 0
      const d = limit ? distance(key, known, limit, slip) : 9, replaced = key.length === known.length
      // A missing or an extra letter is likelier than a wrong one: hart is heart, not hard. But a short Russian word that differs so much
      // is usually another word: ложка is a spoon and лодка is a boat. There only mistakes by ear are forgiven: пачта.
      const heard = replaced && [...key].every((c, i) => c === known[i] || ALIKE.has(c + known[i]))
      if (d <= limit && (!ru || short >= 5 || heard)) scale = 0.8 - 0.1 * (d - 1) - (replaced ? 0.02 : 0)
    }
    if (scale > 0.4 && (scale += 0.05 * strength(known)) > (best?.scale ?? 0)) best = { key: known, word: text, scale }
  }
  return best
}

/** Words similar to an unknown one, a hint for when nothing was found. Only close ones: a casino in reply to Quasimodo confuses people. */
export function similar(word, count = 4) {
  const [key] = wordKeys(normalize(word)), limit = key.length < 7 ? 1 : 2
  const near = [...vocabulary].filter(([k]) => k[0] === key[0] && k.length > 2)
    .map(([k, text]) => ({ text, d: k.length >= 4 && key.length >= 4 && (k.startsWith(key) || key.startsWith(k)) ? 0 : distance(key, k, limit) })).filter(x => x.d <= limit)
  return [...new Set(near.sort((a, b) => a.d - b.d).map(x => x.text))].slice(0, count)
}

/** Names of icons similar to one that does not exist. */
export function closestIcons(id, count = 5) {
  const name = normalize(id).replace(/^[a-z]+[/:]/, '').replaceAll('_', '-')
  const near = shapes.map(s => ({ s, d: distance(s.name, name, 2) })).filter(x => x.d <= Math.min(2, Math.floor(name.length / 3))).sort((a, b) => a.d - b.d).map(x => x.s)
  const byWords = search(name.replaceAll('-', ' ')).found.map(f => f.shape)
  return [...new Set([...near, ...byWords].map(s => `${s.set}/${s.name}`))].slice(0, count)
}

/** Words that narrow down a query that is too broad: what the found icons differ in most often. */
export function narrowing(found, query, ru, count = 6) {
  const asked = new Set(splitWords(query).flatMap(wordKeys)), counts = new Map()
  for (const { shape } of found) for (const { entry } of shape.matches) {
    if (entry.patterns[0].parts[0] === 'off') continue
    const word = entry.words.find(w => w.ru === ru)?.text
    if (word && !splitWords(word).some(w => wordKeys(w).some(k => asked.has(k)))) counts.set(word, (counts.get(word) ?? 0) + 1)
  }
  return [...counts].filter(([, n]) => n > 2 && n < found.length * 0.6).sort((a, b) => b[1] - a[1]).slice(0, count).map(([word]) => word)
}
