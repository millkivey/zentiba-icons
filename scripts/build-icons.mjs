// Writes every icon as a file, icons/<set>/<style>/<name>.svg, and puts the licence next to each set.
// In the two-tone styles the second layer keeps its mark, data-layer="2", so that CSS can colour it on its own.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SETS, shapes, iconTree } from '../src/library.js'
import { writeLicenses } from '../src/save.js'
import { writeSvg } from '../src/svg.js'

const OUT = new URL('../icons/', import.meta.url)

export function fileOf(shape, style) {
  const tree = iconTree({ shape, style })
  const { width, height, viewBox, ...attrs } = tree.attrs
  return { path: `${shape.set}/${style}/${shape.name}.svg`, content: writeSvg({ ...tree, attrs: { width: '24', height: '24', viewBox: '0 0 24 24', ...attrs } }) + '\n' }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let count = 0
  for (const [set, { styles }] of Object.entries(SETS)) {
    rmSync(new URL(`${set}/`, OUT), { recursive: true, force: true })
    for (const style of styles) mkdirSync(new URL(`${set}/${style}/`, OUT), { recursive: true })
    writeLicenses(fileURLToPath(new URL(set, OUT)), [set])
  }
  for (const shape of shapes) for (const style of shape.styles) {
    const { path, content } = fileOf(shape, style)
    writeFileSync(new URL(path, OUT), content, { flag: 'wx' })
    count++
  }
  console.log(`${count} icons`)
}
