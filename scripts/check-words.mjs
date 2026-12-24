// Checks the dictionary: lines that point at nothing, and words in the names that have no translation.
import { readFileSync } from 'node:fs'
import { readWords } from '../src/words.js'

const { shapes } = JSON.parse(readFileSync(new URL('../data/index.json', import.meta.url), 'utf8'))
const { entries } = readWords()
const names = shapes.map(([set, name]) => ({ set, name, parts: name.split('-') }))
const covered = new Map(names.map(n => [n, new Set()]))
const dead = []
for (const entry of entries) for (const p of entry.patterns) {
  let hits = 0
  for (const n of names) {
    if (p.set && p.set !== n.set || p.whole && p.parts.length !== n.parts.length) continue
    for (let i = 0; i + p.parts.length <= n.parts.length; i++) if (p.parts.every((x, k) => n.parts[i + k] === x)) { hits++; p.parts.forEach((_, k) => covered.get(n).add(i + k)) }
  }
  if (!hits) dead.push(`${entry.at} ${p.parts.join('-')}`)
}
console.log(`${entries.length} lines, ${entries.reduce((n, e) => n + e.words.length, 0)} words`)
console.log(`\npoint at nothing (${dead.length}):\n${dead.join('\n')}`)
const missing = new Map()
for (const n of names) n.parts.forEach((part, i) => { if (!covered.get(n).has(i) && !/^\d+$/.test(part)) { const m = missing.get(part) ?? []; m.push(`${n.set[0]}:${n.name}`); missing.set(part, m) } })
const bare = names.filter(n => !covered.get(n).size)
console.log(`\nwords in the names without a translation (${missing.size}):\n${[...missing].sort((a, b) => b[1].length - a[1].length).map(([w, list]) => `${w} ×${list.length}: ${list.slice(0, 4).join(', ')}`).join('\n')}`)
console.log(`\nicons with no words at all (${bare.length}): ${bare.map(n => `${n.set[0]}:${n.name}`).join(', ')}`)
