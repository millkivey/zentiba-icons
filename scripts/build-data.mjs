// Builds data/ from a clone of icons-d2: node scripts/build-data.mjs <folder with the clone>
// None of its code is run, the drawings are read as text from the Flutter files: there all the sets are stored the same way.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants } from 'node:zlib'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { parseSvg, cleanTree, writeSvg } from '../src/svg.js'

const FOLDERS = { solar: 'icons', vadivam: 'vadivam', pixelarticons: 'pixelarticons', sticker: 'sticker' }
const STYLES = {
  solar: ['line-duotone', 'line-dual', 'bold-duotone', 'linear', 'broken', 'outline', 'bold'],
  vadivam: ['outline'], pixelarticons: ['sharp', 'solid'], sticker: ['color'],
}
const SIZE = 96

const data = new URL('../data/', import.meta.url)
if (isMainThread) await main(process.argv[2])
else work()

async function main(repo) {
  if (!repo) throw new Error('Name the folder with a clone of https://github.com/godwin159/icons-d2')
  const icons = readIcons(repo)
  const threads = 10
  const done = (await Promise.all(Array.from({ length: threads }, (_, i) => new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: icons.filter((_, k) => k % threads === i) })
    worker.on('message', resolve).on('error', reject)
  })))).flat()

  const files = {}, shapes = new Map()
  for (const { set, shape, style, svg } of done.sort((a, b) => (a.order - b.order))) {
    (files[`${set}-${style}`] ??= {})[shape] = svg
    const key = `${set}/${shape}`
    if (!shapes.has(key)) shapes.set(key, [set, shape, []])
    shapes.get(key)[2].push(style)
  }
  const names = new Set([...shapes.values()].map(s => s[1]))
  const lucide = JSON.parse(readFileSync(new URL('lucide-tags.json', import.meta.url), 'utf8'))
  const tags = Object.fromEntries(Object.entries(lucide).filter(([name]) => names.has(name)).map(([name, list]) => [name, [...new Set(list.map(t => t.toLowerCase()))]]))
  const commit = execFileSync('git', ['-C', repo, 'rev-parse', '--short=12', 'HEAD'], { encoding: 'utf8' }).trim()

  rmSync(new URL('icons/', data), { recursive: true, force: true })
  mkdirSync(new URL('icons/', data), { recursive: true })
  let bytes = 0
  for (const [name, content] of Object.entries(files)) {
    const packed = brotliCompressSync(JSON.stringify(content), { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 22 } })
    writeFileSync(new URL(`icons/${name}.json.br`, data), packed)
    bytes += packed.length
  }
  writeFileSync(new URL('index.json', data), JSON.stringify({ source: 'https://github.com/godwin159/icons-d2', commit, icons: done.length, shapes: [...shapes.values()], tags }))

  const was = icons.reduce((n, i) => n + i.svg.length, 0), now = done.reduce((n, i) => n + i.svg.length, 0)
  const worst = done.sort((a, b) => b.diff - a.diff).slice(0, 3).map(i => `${i.set}/${i.shape}-${i.style} ${i.diff.toFixed(4)}`)
  console.log(`${done.length} icons, ${shapes.size} drawings, the code is ${Math.round(100 - 100 * now / was)}% shorter, ${(bytes / 1e6).toFixed(1)} MB on the disk`)
  console.log(`${done.filter(i => !i.packed).length} left with their paths as they were, the biggest difference from the source: ${worst.join(', ')}`)
}

function readIcons(repo) {
  const LINE = /^const \w+ \w+ = \w+\('([a-z0-9-]+)', r'([^'\n\r]*)'(?:, stroked: true)?\);$/
  const icons = []
  for (const [set, folder] of Object.entries(FOLDERS)) {
    const dir = join(repo, 'packages/flutter/lib/src', folder)
    for (const file of readdirSync(dir).filter(f => f.endsWith('.dart')).sort()) {
      for (const line of readFileSync(join(dir, file), 'utf8').split(/\r?\n/)) {
        if (!line.startsWith('const ')) continue
        const m = LINE.exec(line)
        if (!m) throw new Error(`${file}: cannot read the line ${line.slice(0, 100)}`)
        const [, name, svg] = m
        const style = STYLES[set].find(s => name.endsWith(`-${s}`))
        const fallback = { vadivam: 'outline', pixelarticons: 'regular', sticker: 'color' }[set]
        if (!style && !fallback) throw new Error(`${name}: unknown style`)
        const own = set === 'solar' || set === 'pixelarticons' ? style : undefined
        icons.push({ set, shape: own ? name.slice(0, -own.length - 1) : name, style: own ?? fallback, svg, order: icons.length })
      }
    }
  }
  // The second layer of Line Dual is not marked in these files, so the marks come from Line Duotone, which has the same lines.
  const duotone = new Map(icons.filter(i => i.style === 'line-duotone').map(i => [i.shape, i.svg]))
  for (const icon of icons) if (icon.style === 'line-dual') icon.twin = duotone.get(icon.shape)
  return icons
}

async function work() {
  const { Resvg } = await import('@resvg/resvg-js')
  const { optimize } = await import('svgo')
  const pixels = svg => new Resvg(svg.replaceAll('currentColor', '#000'), { fitTo: { mode: 'width', value: SIZE }, font: { loadSystemFonts: false } }).render().pixels
  const shorten = (svg, floatPrecision) => optimize(svg, { plugins: [{ name: 'convertPathData', params: { floatPrecision } }] }).data

  parentPort.postMessage(workerData.map(icon => {
    const id = `${icon.set}/${icon.shape}-${icon.style}`
    const removed = []
    const tree = cleanTree(parseSvg(icon.svg), removed)
    if (removed.length) throw new Error(`${id}: there is something extra in the drawing: ${removed.join(', ')}`)
    markSecondLayer(tree, icon)
    renameIds(tree, `${icon.shape}-${icon.style}`)
    const was = pixels(icon.svg)
    if (was.reduce((n, v, i) => n + (i % 4 === 3 && v > 60 ? 1 : 0), 0) < 20) throw new Error(`${id}: the drawing is empty`)
    for (const precision of [3, 4, 0]) {
      const plain = writeSvg(tree)
      const svg = writeSvg(hoist(cleanTree(parseSvg(precision ? shorten(plain, precision) : plain))))
      const diff = difference(was, pixels(svg))
      if (diff.mean < 0.0015 && diff.max < 60 || !precision) {
        if (diff.mean > 0.0015) throw new Error(`${id}: the drawing has changed (${diff.mean})`)
        return { set: icon.set, shape: icon.shape, style: icon.style, order: icon.order, svg, diff: diff.mean, packed: precision > 0 }
      }
    }
  }))
}

function difference(a, b) {
  let sum = 0, max = 0
  for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); sum += d; if (d > max) max = d }
  return { mean: sum / (a.length * 255), max }
}

const leaves = node => node.children.length ? node.children.flatMap(leaves) : node.tag === 'g' || node.tag === 'svg' ? [] : [node]

function markSecondLayer(tree, { style, twin }) {
  const faded = node => node.attrs.opacity === '.5'
  const walk = (node, found = []) => { if (faded(node)) found.push(node); else node.children.forEach(c => walk(c, found)); return found }
  if (style === 'line-duotone' || style === 'bold-duotone') for (const node of walk(tree)) node.attrs['data-layer'] = '2'
  if (!twin) return
  const second = new Set(walk(cleanTree(parseSvg(twin))).flatMap(leaves).map(n => n.attrs.d))
  for (const node of leaves(tree)) if (second.has(node.attrs.d)) node.attrs['data-layer'] = '2'
}

/** Ids inside the drawings have to differ from icon to icon, or else on one page they would cut each other. */
function renameIds(node, prefix) {
  if (node.attrs.id) node.attrs.id = `${prefix}-${node.attrs.id}`
  for (const [name, value] of Object.entries(node.attrs)) if (value.startsWith('url(#')) node.attrs[name] = value.replace('url(#', `url(#${prefix}-`)
  node.children.forEach(c => renameIds(c, prefix))
}

/** The same fill and stroke move from every line up to <svg>: the code is shorter, the colour and the width are easier to change. */
function hoist(svg) {
  const drawn = svg.children.filter(n => n.tag !== 'defs').flatMap(leaves)
  for (const name of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']) {
    const values = drawn.map(n => n.attrs[name])
    if (!values.length || values.includes(undefined)) continue
    const count = new Map(); for (const v of values) count.set(v, (count.get(v) ?? 0) + 1)
    const [common] = [...count].sort((a, b) => b[1] - a[1])[0]
    svg.attrs[name] = common
    for (const n of drawn) if (n.attrs[name] === common) delete n.attrs[name]
  }
  return svg
}
