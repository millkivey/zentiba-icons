// Russian and English words: stems, keyboard layouts, typos.

export const normalize = text => text.toLowerCase().replaceAll('ё', 'е')
// "sign in" and "zoom in" are one word each: on their own in, out and up mean nothing.
const COMPOUND = /\b(sign|log|zoom|check|plug)[\s-]+(in|out|up|off)\b/g
/** @param {string} text */
export const splitWords = text => normalize(text).replace(COMPOUND, '$1$2').match(/[a-zа-я0-9]+/g) ?? []
export const isRussian = text => /[а-яё]/i.test(text)

// The stem of a Russian word, by the Snowball algorithm: «корзину», «корзины», «корзин» all give «корзин». The past tense and
// participles are not cut off: otherwise «винил», vinyl, turns into «вино», wine, and «курсив», italics, into «курсы», courses.
const REFLEXIVE = /(ся|сь)$/
const ADJECTIVE = /(ими|ыми|его|ого|ему|ому|ее|ие|ые|ое|ей|ий|ый|ой|ем|им|ым|ом|их|ых|ую|юю|ая|яя|ою|ею)$/
const PARTICIPLE = /((?<=[ая])(ем|нн|вш|ющ|щ)|ивш|ывш|ующ)$/
const VERB = /((?<=[ая])(ете|йте|й|ем|ет|ют|ть|ешь)|ейте|уйте|ите|ей|уй|им|ым|ят|ует|уют|ит|ыт|ить|ыть|ишь|ую|ю)$/
const NOUN = /(иями|ями|ами|иях|иям|ием|ией|ах|ях|ев|ов|ие|ье|еи|ии|ей|ой|ий|ям|ем|ам|ом|ию|ью|ия|ья|а|е|и|й|о|у|ы|ь|ю|я)$/

/** Words whose stem would be the same as that of another word: платье and плата, следующий and след, подписаться and подпись. */
const SPECIAL = [[/^плать/, 'платье'], [/^следующ/, 'следующий'], [/^перелом/, 'перелом'], [/^подпи(саться|шись|шитесь|сывайся|сывайтесь)$/, 'подписк'], [/^(день|дн(я|ю|и|ей|ем|ям|ями|ях))$/, 'день']]

function russianStem(word) {
  for (const [start, stem] of SPECIAL) if (start.test(word)) return stem
  const vowel = word.search(/[аеиоуыэюя]/)
  if (vowel < 0 || word.length < 3) return word
  const head = word.slice(0, vowel + 1)
  let rest = word.slice(vowel + 1)
  rest = rest.replace(REFLEXIVE, '')
  if (ADJECTIVE.test(rest)) rest = rest.replace(ADJECTIVE, '').replace(PARTICIPLE, '')
  else if (VERB.test(rest)) rest = rest.replace(VERB, '')
  else rest = rest.replace(NOUN, '')
  rest = rest.replace(/и$/, '')
  if (/[^аеиоуыэюя][аеиоуыэюя]+[^аеиоуыэюя]+[аеиоуыэюя].*ость?$/.test(head + rest)) rest = rest.replace(/ость?$/, '')
  const stem = head + rest.replace(/(нн)?ейше?$/, (_, n) => n ? 'н' : '').replace(/нн$/, 'н').replace(/ь$/, '')
  // Of short words such as «иена» the algorithm leaves a single letter.
  return stem.length < 3 && word.length > 3 ? word.replace(/[аеиоуыэюяьй]+$/, '') : stem
}

const singular = word => word.length < 4 ? word
  : word.replace(/ies$/, 'y').replace(/(ss|x|z|ch|sh)es$/, '$1').replace(/([^su])s$/, '$1')

/**
 * The keys a word has in the dictionary. A Russian word may have several: замок and замки, альбом and альбомы.
 * @param {string} word
 * @returns {string[]}
 */
export function wordKeys(word) {
  if (!isRussian(word)) return [singular(word)]
  const stem = russianStem(word)
  // A vowel comes and goes only where the word has no ending.
  const short = word === stem || word === `${stem}ь` ? stem.replace(/^(.+[^аеиоуыэюя])[ое]([кцнлр])$/, '$1$2') : stem
  // «альбом» looks like an adjective ending in «ом», so the word without just its last vowel is remembered too.
  const bare = word.length > 4 ? word.replace(/[аеиоуыьюяй]$/, '') : stem
  return [...new Set([stem, short, bare])]
}

const LATIN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`"
const CYRILLIC = 'йцукенгшщзхъфывапролджэячсмитьбюё'
/** Text typed in the wrong keyboard layout: rjhpbyf is корзина, сфке is cart. */
export function switchLayout(text) {
  const [from, to] = isRussian(text) ? [CYRILLIC, LATIN] : [LATIN, CYRILLIC]
  return [...text.toLowerCase()].map(c => to[from.indexOf(c)] ?? c).join('')
}

const ROWS = ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const KEYS = new Map(ROWS.flatMap((row, i) => [...row].map((letter, k) => [letter, { row: i, x: k + [0, 0.25, 0.75][i % 3] }])))
// Letters people confuse by ear: карзина, тилефон, calender.
export const ALIKE = new Set('ао еи еэ иы ея ия юу бп вф гк дт жш зс сц шщ щч йи ьъ ae ai ao au ei eo eu io iu ou iy ey ck cs sz gj'.split(' ').flatMap(p => [p, p[1] + p[0]]))
/** A plausible swap of letters: they sound alike or sit side by side on the keyboard. Any other swap costs twice as much. */
export function slip(a, b) {
  const p = KEYS.get(a), q = KEYS.get(b)
  return ALIKE.has(a + b) || p && q && Math.floor(p.row / 3) === Math.floor(q.row / 3) && Math.abs(p.row - q.row) < 2 && Math.abs(p.x - q.x) <= 1 ? 1 : 2
}

/** How many letters have to be corrected to get b from a. Stops counting beyond limit. replace: the cost of swapping one letter for another. */
export function distance(a, b, limit, replace = () => 1) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let before = [], last = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : replace(a[i - 1], b[j - 1])))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1)
    }
    before = last; last = row
  }
  return last[b.length]
}
