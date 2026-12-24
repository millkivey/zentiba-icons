import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SETS, shapes } from '../src/library.js'
import { fileOf } from '../scripts/build-icons.mjs'

const ICONS = fileURLToPath(new URL('../icons/', import.meta.url))

test('icons/ holds every icon, and nothing else', () => {
  const want = new Map(shapes.flatMap(shape => shape.styles.map(style => Object.values(fileOf(shape, style)))))
  assert.equal(want.size, 14263)
  const have = readdirSync(ICONS, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
    .map(e => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').slice(ICONS.replaceAll('\\', '/').length)).filter(path => !path.endsWith('/LICENSE-ICONS.txt'))
  assert.deepEqual(have.filter(path => !want.has(path)), [])
  const wrong = [...want].filter(([path, content]) => { try { return readFileSync(ICONS + path, 'utf8') !== content } catch { return true } }).map(([path]) => path)
  assert.deepEqual(wrong, [], 'run: npm run icons')
})

test('every set in icons/ has its licence next to it', () => {
  for (const [set, { author, credit, notice }] of Object.entries(SETS)) {
    const text = readFileSync(`${ICONS}${set}/LICENSE-ICONS.txt`, 'utf8')
    assert.ok(text.includes(author) && text.includes(credit ?? notice), set)
  }
})

test('both README files install the version from package.json', () => {
  // npx compares only the address: a link without a number would keep people on their first version for good.
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  for (const file of ['README.md', 'README.ru.md']) {
    const links = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').match(/releases\/\S*?zentiba-icons\.tgz/g)
    assert.deepEqual([...new Set(links)], [`releases/download/v${version}/zentiba-icons.tgz`], file)
  }
})
