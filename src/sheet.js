// A picture with numbered icons, to choose by eye.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { Resvg, initWasm } from '@resvg/resvg-wasm'
import { drawIcon, isColorful } from './formats.js'
import { writeSvg } from './svg.js'

const CELL = 160, MARGIN = 32, ICON = 56, LINE = 18
let ready, fonts

async function prepare() {
  ready ??= initWasm(readFileSync(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm')))
  await ready
  fonts ??= [400, 600].map(weight => readFileSync(new URL(`../data/inter-${weight}.ttf`, import.meta.url)))
}

function render(svg, scale) {
  const resvg = new Resvg(svg, { fitTo: { mode: 'zoom', value: scale }, font: { fontBuffers: fonts, defaultFontFamily: 'Inter', loadSystemFonts: false } })
  const image = resvg.render()
  try { return { png: Buffer.from(image.asPng()), pixels: Buffer.from(image.pixels) } } finally { image.free(); resvg.free() }
}

/** What a colour looks like in the picture. CSS variables and new formats such as oklch cannot be drawn here and come out black. */
function shownColor(color) {
  if (!color || color === 'currentColor' || color.startsWith('var(')) return null
  const [r, g, b, a] = render(`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="${color}"/></svg>`, 1).pixels
  return a ? { color, light: 0.299 * r + 0.587 * g + 0.114 * b > 170 } : null
}

/** A long name breaks after a hyphen. */
function wrap(name, width) {
  const lines = ['']
  for (const part of name.split(/(?<=-)/)) if (lines.at(-1) && (lines.at(-1) + part).length > width) lines.push(part); else lines[lines.length - 1] += part
  return lines
}

/**
 * @param {{ icon: import('./formats.js').Icon, label: string, note: string }[]} items
 * @param {{ color?: string, color2?: string, strokeWidth?: number, columns?: number }} look
 * @returns {Promise<{ small: Buffer, large: Buffer }>} small goes into the answer, large stays as a file for the person
 */
export async function drawSheet(items, look = {}) {
  await prepare()
  const main = shownColor(look.color), second = shownColor(look.color2)
  const dark = Boolean(main?.light) && !items.every(i => isColorful(i.icon))
  const [back, ink, grey] = dark ? ['#111', '#fff', '#9a9a9a'] : ['#fff', '#111', '#6b6b6b']
  const colors = { color: main?.color ?? ink, color2: second?.color, strokeWidth: look.strokeWidth }

  const cells = items.map((item, i) => ({ ...item, number: String(i + 1), lines: wrap(item.label, 17) }))
  const columns = Math.min(look.columns ?? 6, cells.length)
  let y = MARGIN, body = ''
  for (let row = 0; row < cells.length; row += columns) {
    const line = cells.slice(row, row + columns)
    line.forEach((cell, i) => {
      const x = MARGIN + i * CELL, indent = cell.number.length * 8 + 7
      const icon = drawIcon(cell.icon, { ...colors, size: ICON })
      icon.attrs = { x: String(x), y: String(y), ...icon.attrs }
      body += writeSvg(icon) + text(x, y + ICON + 26, cell.number, 600, ink)
      cell.lines.forEach((t, k) => { body += text(x + indent, y + ICON + 26 + k * LINE, t, 400, ink) })
      body += text(x + indent, y + ICON + 26 + cell.lines.length * LINE, cell.note, 400, grey)
    })
    y += ICON + 26 + Math.max(...line.map(c => c.lines.length)) * LINE + 34
  }
  const width = Math.max(columns, 3) * CELL + MARGIN * 2 - 16, height = y - 10
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${back}"/>${body}</svg>`
  return { small: render(svg, 1).png, large: render(svg, 2).png }
}
const text = (x, y, t, weight, fill) => `<text x="${x}" y="${y}" font-family="Inter" font-size="14" font-weight="${weight}" fill="${fill}">${t}</text>`
