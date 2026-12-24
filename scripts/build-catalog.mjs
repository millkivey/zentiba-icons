// Draws catalog/: a page for every section with all its icons and their names, and the pictures for the README files.
// The pictures are svg, so they stay sharp and follow the light or the dark theme of the reader. Phones get their own.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { CATEGORIES, ICONS, SETS, shapes } from '../src/library.js'
import { drawIcon } from '../src/formats.js'
import { search } from '../src/search.js'
import { drawSheet } from '../src/sheet.js'
import { writeSvg } from '../src/svg.js'

const OUT = new URL('../catalog/', import.meta.url)
const PHONE = '(max-width: 700px)'
const FONT = '-apple-system,BlinkMacSystemFont,Segoe UI,Inter,Roboto,Helvetica,Arial,sans-serif'
const STYLE = `<style>svg{color:#1f2328}text{font:12px ${FONT};fill:#1f2328}.b{font-weight:600}.g{fill:#59636e}.p{fill:#fff}`
  + '@media(prefers-color-scheme:dark){svg{color:#f0f6fc}text{fill:#f0f6fc}.g{fill:#9198a1}.p{fill:#0d1117}}</style>'

const byName = (a, b) => a.name < b.name ? -1 : 1

let placed = 0
/** An icon inside a bigger picture. Its ids get a number, or else two icons could cut each other. */
function put(shape, style, x, y, size) {
  const tree = drawIcon({ shape, style }, { size, color2: style === 'line-dual' ? '#2f7cf6' : undefined })
  const mark = `i${++placed}-`
  const rename = node => {
    if (node.attrs.id) node.attrs.id = mark + node.attrs.id
    for (const [k, v] of Object.entries(node.attrs)) if (v.startsWith('url(#')) node.attrs[k] = v.replace('url(#', `url(#${mark}`)
    node.children.forEach(rename)
  }
  rename(tree)
  tree.attrs = { x: String(x), y: String(y), ...tree.attrs }
  return writeSvg(tree).replace(' xmlns="http://www.w3.org/2000/svg"', '')
}
const text = (x, y, t, cls, size) => `<text x="${x}" y="${y}"${cls ? ` class="${cls}"` : ''}${size ? ` style="font-size:${size}px"` : ''}>${t}</text>`
const picture = (width, height, body) => {
  placed = 0
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${STYLE}<rect class="p" width="${width}" height="${height}"/>${body}</svg>\n`
}

/** A long name breaks after a hyphen. */
function wrap(name) {
  const lines = ['']
  for (const part of name.split(/(?<=-)/)) if (lines.at(-1) && (lines.at(-1) + part).length > 16) lines.push(part); else lines[lines.length - 1] += part
  return lines
}

/** All the icons of one section from one set, each with its name. */
function sheet(list, columns) {
  const CELL = 112, ICON = 32, LINE = 15
  let y = 4, body = ''
  for (let from = 0; from < list.length; from += columns) {
    const row = list.slice(from, from + columns).map(shape => ({ shape, lines: wrap(shape.name) }))
    row.forEach(({ shape, lines }, i) => {
      body += put(shape, shape.styles[0], i * CELL, y, ICON) + lines.map((t, k) => text(i * CELL, y + ICON + 18 + k * LINE, t)).join('')
    })
    y += ICON + 18 + Math.max(...row.map(r => r.lines.length)) * LINE + 14
  }
  return picture(columns * CELL, y - 20, body)
}

/** One row of icons without names. */
const strip = (list, step) => picture(list.length * step - step + 28, 36, list.map((shape, i) => put(shape, shape.styles[0], i * step, 4, 28)).join(''))

/** The same things from every set, as far as it has them. */
const SAME = {
  solar: 'home bell heart cart-large-2 user-rounded calendar camera lock star gift rocket-2 cup-hot',
  vadivam: 'house bell heart shopping-cart user calendar camera lock star gift rocket coffee',
  sticker: 'home bell heart shopping-cart user calendar camera lock star gift rocket coffee',
  regular: 'home bell heart shopping-cart user calendar camera lock star gift map-pin coffee',
  sharp: 'home bell book-open shopping-bag user calendar camera lock crown gift gamepad coffee',
  solid: 'key sun snowflake compass hourglass watch tools plug wand usb infinity mug',
}

/** Every set in every style. */
function overview({ columns, left, step, size, row, counts }) {
  let y = 0, body = ''
  for (const [set, { title, styles }] of Object.entries(SETS)) {
    body += text(0, y + 18, title, 'b', 17)
    y += 34
    for (const style of styles) {
      const own = new Map(shapes.filter(s => s.set === set && s.styles.includes(style)).map(s => [s.name, s]))
      const list = (SAME[style] ?? SAME[set]).split(' ').slice(0, columns)
      for (const name of list) if (!own.has(name)) throw new Error(`there is no ${set}/${name} in ${style}`)
      const middle = y + size / 2 + 5
      body += text(0, middle, style[0].toUpperCase() + style.slice(1).replace('-', ' '), '', 14)
      if (counts) body += text(108, middle, String(own.size), 'g', 14)
      body += list.map((name, i) => put(own.get(name), style, left + i * step, y, size)).join('')
      y += row
    }
    y += 16
  }
  return picture(left + columns * step - step + size, y - 16 - row + size + 4, body)
}

/** What a section is about, all from the set that has the most of it: names that other sets have too, and the shortest of them. */
function typical(list, count) {
  const own = Object.keys(SETS).map(set => list.filter(s => s.set === set)).sort((a, b) => Math.min(b.length, count * 2) - Math.min(a.length, count * 2))[0]
  const shared = name => list.filter(s => s.name === name).length
  return own.toSorted((a, b) => shared(b.name) - shared(a.name) || a.name.split('-').length - b.name.split('-').length || a.name.length - b.name.length).slice(0, count)
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(new URL('img/', OUT), { recursive: true })
const write = (name, content) => writeFileSync(new URL(name, OUT), content)
/** A picture and its version for phones. */
function draw(name, alt, make, wide, phone) {
  write(`img/${name}.svg`, make(...wide)); write(`img/${name}-phone.svg`, make(...phone))
  return `<picture><source media="${PHONE}" srcset="img/${name}-phone.svg"><img src="img/${name}.svg" alt="${alt}"></picture>`
}

draw('sets', '', overview, [{ columns: 12, left: 172, step: 52, size: 30, row: 43, counts: true }], [{ columns: 6, left: 100, step: 45, size: 28, row: 40 }])
// What the search answers to "cart", the way it comes in a chat.
const carts = search('cart').found.slice(0, 12).map(({ shape }) => ({ icon: { shape, style: shape.styles[0] }, label: shape.name, note: shape.set }))
write('img/search.png', (await drawSheet(carts)).large)
write('img/search-phone.png', (await drawSheet(carts, { columns: 3 })).large)

const rows = []
for (const [id, { ru, en }] of CATEGORIES) {
  const list = shapes.filter(s => s.category === id).sort(byName)
  const parts = [`# ${en} · ${ru}`, '[All sections · Все разделы](README.md)']
  if (id === 'brands') parts.push('The marks belong to their companies. Use them where you mean the company, a link to its page for example.<br>\nЗнаки принадлежат своим компаниям. Ставь их там, где речь о самой компании, например в ссылке на её страницу.')
  for (const [set, { title, styles }] of Object.entries(SETS)) {
    const own = list.filter(s => s.set === set)
    if (!own.length) continue
    const count = style => own.filter(s => s.styles.includes(style)).length
    const links = styles.filter(count).map(style => `[${style}](../icons/${set}/${style})${count(style) < own.length ? ` (${count(style)})` : ''}`)
    parts.push(`## ${title}`, `Folders · Папки: ${links.join(', ')}`, draw(`${id}-${set}`, `${title}: ${en}`, sheet, [own, 8], [own, 3]),
      // GitHub shows only the first thousand files of a folder, so every file gets a link of its own.
      `<details><summary>Open a file by its name · Открыть файл по имени</summary><br>\n\n${own.map(s => `[${s.name}](../icons/${set}/${s.styles[0]}/${s.name}.svg)`).join(', ')}\n\n</details>`)
  }
  write(`${id}.md`, parts.join('\n\n') + '\n')
  const shown = typical(list, 11)
  // A tbody for every row: GitHub paints every second row of a tbody grey, and the pictures would stand out on it.
  rows.push(`<tbody><tr><td><a href="${id}.md">${en}</a><br>${ru}\u00a0·\u00a0${list.length}</td><td><a href="${id}.md">${draw(id, en, strip, [shown, 52], [shown.slice(0, 4), 38])}</a></td></tr></tbody>`)
}
write('README.md', `# All the icons · Все иконки

[Back](../README.md) · [Назад](../README.ru.md)

Open a section, all its icons are there with their names. Under every picture there is a list, a name in it opens the file.<br>
Открой раздел, там все его иконки с именами. Под каждой картинкой есть список, имя в нём открывает файл.

<table>
${rows.join('\n')}
</table>

${shapes.length.toLocaleString('en')} drawings, many of them in several styles, ${ICONS.toLocaleString('en')} files in all.<br>
Рисунков ${shapes.length.toLocaleString('ru')}, многие в нескольких стилях, всего файлов ${ICONS.toLocaleString('ru')}.
`)
console.log(`${CATEGORIES.size} sections, ${shapes.length} drawings`)
