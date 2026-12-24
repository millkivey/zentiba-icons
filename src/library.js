// All the icons: four sets, their styles, licences and sections. The drawings are read from the disk when they are needed.
import { readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import { readWords } from './words.js'
import { parseSvg, cleanTree } from './svg.js'

const DATA = new URL('../data/', import.meta.url)

// Names that do not give the drawing away: solar/plane is a paper plane, solar/scale a bathroom scale, delete a key.
// These are looked up in the dictionary first of all.
const MISNAMED = /^(solar\/(plane|scale|filters|translation|dropper|lightning|hand-shake|plate|remote-controller|help|unread)|(vadivam|pixelarticons)\/delete|pixelarticons\/scale|sticker\/weight)(-\d|-minimalistic)*$/
// Named as in Lucide but drawn differently: Lucide's English words do not fit here.
const OWN_DRAWING = /^(solar\/(bolt|palette|library)|pixelarticons\/(section|spotlight|tangent))$/

/** The order of the sets is their order in the answers. The first style in a list is taken when no style is named. */
export const SETS = {
  solar: {
    title: 'Solar', author: '480 Design', url: 'https://www.figma.com/community/file/1166831539721848736', license: 'CC BY 4.0',
    styles: ['linear', 'line-duotone', 'line-dual', 'broken', 'outline', 'bold', 'bold-duotone'],
    // The licence asks for this line: the author, a link, the licence, and that the drawings were changed.
    credit: 'Icons: based on Solar by 480 Design (https://www.figma.com/community/file/1166831539721848736), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), modified by icons-d2',
  },
  vadivam: {
    title: 'Vadivam', author: 'Praveen Juge', url: 'https://github.com/praveenjuge/vadivam', license: 'MIT', notice: 'Copyright (c) Praveen Juge',
    styles: ['outline'],
  },
  pixelarticons: {
    title: 'Pixelarticons', author: 'Gerrit Halfmann', url: 'https://github.com/halfmage/pixelarticons', license: 'MIT', notice: 'Copyright (c) 2019 Gerrit Halfmann',
    styles: ['regular', 'sharp', 'solid'],
  },
  sticker: {
    title: 'withicons Sticker', author: 'Evergrow', url: 'https://github.com/withevergrow/withicons', license: 'MIT', notice: 'Copyright (c) 2026 with icons contributors',
    styles: ['color'],
  },
}
export const STYLES = [...new Set(Object.values(SETS).flatMap(s => s.styles))]

/**
 * @typedef {{ set: string, name: string, styles: string[], parts: string[], category: string, tags: string[], misnamed: boolean,
 *   matches: { entry: import('./words.js').Entry, mask: number, at: number, alone: boolean }[] }} Shape a drawing that may come in several styles
 */

const index = JSON.parse(readFileSync(new URL('index.json', DATA), 'utf8'))
const words = readWords()
export const CATEGORIES = words.sections
export const ICONS = index.icons

/** @type {Shape[]} */
export const shapes = index.shapes.map(([set, name, styles]) => {
  const id = `${set}/${name}`, misnamed = MISNAMED.test(id)
  return {
    set, name, misnamed, parts: name.split('-'), tags: misnamed || OWN_DRAWING.test(id) ? [] : index.tags[name] ?? [], matches: [],
    styles: SETS[set].styles.filter(s => styles.includes(s)),
  }
})
const byId = new Map(shapes.map(s => [`${s.set}/${s.name}`, s]))
connectWords()

/** Ties the lines of the dictionary to the drawings: which parts of the name a word explains, and which section the drawing belongs to. */
function connectWords() {
  const patterns = new Map()
  for (const entry of words.entries) for (const p of entry.patterns) {
    const key = p.parts.join('-')
    if (!patterns.has(key)) patterns.set(key, [])
    patterns.get(key).push({ entry, ...p })
  }
  for (const shape of shapes) {
    const { parts, matches } = shape
    for (let from = 0; from < parts.length; from++) for (let to = from + 1; to <= parts.length; to++) {
      for (const p of patterns.get(parts.slice(from, to).join('-')) ?? []) {
        if (p.set && p.set !== shape.set || p.whole && to - from !== parts.length) continue
        matches.push({ entry: p.entry, mask: ((1 << to - from) - 1) << from, at: from, alone: p.alone })
      }
    }
    for (const { mask } of matches.filter(m => m.alone)) shape.matches = shape.matches.filter(m => !(m.mask & mask) || m.mask === mask)
    // The main word of the name: first the ones that are not weak, then the earlier one, then the longer one.
    const size = m => m.mask.toString(2).replaceAll('0', '').length
    const main = [...shape.matches].sort((a, b) => a.entry.weak - b.entry.weak || a.at - b.at || size(b) - size(a))[0]
    shape.category = main?.entry.section ?? 'interface'
  }
}

/**
 * Finds an icon by its name: "solar/cart-large-bold", "cart-large", "vadivam:bell".
 * @returns {{ shape: Shape, style: string, id: string, chosen: boolean } | null} chosen: the style was part of the name
 */
export function findIcon(text, style) {
  const clean = String(text).trim().toLowerCase().replace(/\.svg$/, '').replace(/[\s_]+/g, '-')
  const [, set, name] = /^(?:([a-z]+)[/:])?(.+)$/.exec(clean) ?? []
  if (!name) return null
  for (const s of set ? [set] : Object.keys(SETS)) {
    if (!SETS[s]) return null
    const shape = byId.get(`${s}/${name}`)
    if (shape) {
      const own = shape.styles.includes(style) ? style : shape.styles[0]
      return { shape, style: own, id: iconId(shape, own), chosen: shape.styles.includes(style) }
    }
    for (const suffix of [...SETS[s].styles].sort((a, b) => b.length - a.length)) {
      const base = name.endsWith(`-${suffix}`) && byId.get(`${s}/${name.slice(0, -suffix.length - 1)}`)
      if (base && base.styles.includes(suffix)) return { shape: base, style: suffix, id: iconId(base, suffix), chosen: true }
    }
  }
  return null
}

/** Somebody's company logo. The licence allows the drawing, but the mark belongs to the company, and people should be told so. */
export const isLogo = shape => shape.category === 'brands' || /^(airplay|bluetooth|creative-commons|file-figma)(-|$)/.test(shape.name)

/** The full name. The style is added where there can be several, regular of pixelarticons goes without saying. */
export const iconId = (shape, style) => `${shape.set}/${shape.name}${SETS[shape.set].styles.length > 1 && style !== 'regular' ? `-${style}` : ''}`

const files = new Map()
/** The tree of a drawing. It is cleaned the same way as when the data was built: the files on the disk could have been swapped. */
export function iconTree({ shape, style }) {
  const file = `${shape.set}-${style}`
  if (!files.has(file)) files.set(file, JSON.parse(brotliDecompressSync(readFileSync(new URL(`icons/${file}.json.br`, DATA))).toString()))
  return cleanTree(parseSvg(files.get(file)[shape.name]))
}
