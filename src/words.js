// The dictionary: which Russian and English words lead to which parts of names. The words are in words/*.txt, the format is described in 1-interface.txt.
import { readFileSync, readdirSync } from 'node:fs'

const DIR = new URL('./words/', import.meta.url)

/**
 * @typedef {{ parts: string[], whole: boolean, alone: boolean, set?: string }} Pattern a part of a name: ['shopping', 'cart']
 * @typedef {{ patterns: Pattern[], words: { text: string, weight: number, ru: boolean }[], section: string, weak: number, at: string }} Entry
 */

/** @returns {{ sections: Map<string, { ru: string, en: string }>, entries: Entry[] }} */
export function readWords() {
  const sections = new Map(), entries = []
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.txt')).sort()) {
    let section, weak
    readFileSync(new URL(file, DIR), 'utf8').split(/\r?\n/).forEach((line, i) => {
      const at = `${file}:${i + 1}`
      if (!line.trim() || line.startsWith('#')) return
      const head = /^\[(~*)([a-z]+)(?: \| (.+) \| (.+))?\]$/.exec(line)
      if (head) {
        ;[, weak, section] = head
        if (head[3]) sections.set(section, { ru: head[3], en: head[4] })
        if (!sections.has(section)) throw new Error(`${at}: section ${section} has no title`)
        return
      }
      const [names, meaning, ...rest] = line.split(' = ')
      if (!meaning || rest.length) throw new Error(`${at}: a line needs exactly one " = "`)
      const [exact, related = '', english = ''] = meaning.split(';').map(part => part.split(',').map(w => w.trim()).filter(Boolean))
      const words = [
        ...exact.map((text, k) => ({ text, weight: Math.max(1 - 0.03 * k, 0.85), ru: true })),
        ...(related || []).map((text, k) => ({ text, weight: Math.max(0.55 - 0.02 * k, 0.4), ru: true })),
        ...(english || []).map((text, k) => ({ text, weight: Math.max(1 - 0.03 * k, 0.82), ru: false })),
      ]
      entries.push({ patterns: names.trim().split(/\s+/).map(readPattern), words, section, weak: weak.length, at })
    })
  }
  return { sections, entries }
}

function readPattern(text) {
  const [, alone, set, name, whole] = /^(\^?)(?:([a-z]+)\/)?([a-z0-9-]+)(!?)$/.exec(text) ?? []
  if (!name) throw new Error(`cannot read the part of a name "${text}"`)
  return { parts: name.split('-'), whole: Boolean(whole), alone: Boolean(alone), set }
}
