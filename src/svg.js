// Reads, cleans and writes SVG. Only the tags and attributes listed below get out: people paste this into their own
// sites, so there can be no scripts, event handlers or foreign addresses in it.

const ELEMENTS = new Set([
  'svg', 'g', 'defs', 'clipPath', 'mask', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon',
  'linearGradient', 'radialGradient', 'stop',
])

const ATTRIBUTES = new Set([
  'id', 'viewBox', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points',
  'transform', 'opacity', 'clip-path', 'clip-rule', 'clipPathUnits', 'mask', 'maskUnits', 'maskContentUnits',
  'fill', 'fill-rule', 'fill-opacity',
  'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity',
  'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform',
  // Our own mark: the second layer of a two-tone icon. It never reaches the finished code, see paint().
  'data-layer',
])

const FUNCTIONS = new Set(['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'var', 'matrix', 'translate', 'scale', 'rotate', 'skewX', 'skewY'])

/** The value of an attribute, or null if it holds anything but numbers, colours and links inside the same icon. */
function safeValue(value) {
  const v = value.trim()
  if (/url/i.test(v)) return /^url\(#[\w-]+\)$/.test(v) ? v : null
  if (!/^[\w\s.,#()%/+-]*$/.test(v)) return null
  for (const [, name] of v.matchAll(/([\w-]*)\(/g)) if (!FUNCTIONS.has(name)) return null
  return v
}

const TAG = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/y
const ATTRIBUTE = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

/** @typedef {{ tag: string, attrs: Record<string, string>, children: Node[] }} Node */

/**
 * SVG to a tree. Anything unclear is an error, not a reason to guess.
 * @param {string} source
 * @returns {Node}
 */
export function parseSvg(source) {
  const top = { tag: '', attrs: {}, children: [] }
  const stack = [top]
  let at = 0
  while ((at = source.indexOf('<', at)) >= 0) {
    const skip = [['<!--', '-->'], ['<![CDATA[', ']]>'], ['<?', '?>']].find(([open]) => source.startsWith(open, at))
    if (skip) {
      const end = source.indexOf(skip[1], at + skip[0].length)
      if (end < 0) throw new Error('SVG: a comment is not closed')
      at = end + skip[1].length
      continue
    }
    TAG.lastIndex = at
    const m = TAG.exec(source)
    if (!m) throw new Error(`SVG: cannot read "${source.slice(at, at + 40)}"`)
    at = TAG.lastIndex
    const [, closing, tag, rawAttrs, selfClosing] = m
    if (closing) {
      if (stack.length < 2 || stack.pop().tag !== tag) throw new Error(`SVG: </${tag}> closes nothing`)
      continue
    }
    const attrs = {}
    for (const [, name, a, b] of rawAttrs.matchAll(ATTRIBUTE)) attrs[name] = a ?? b
    const node = { tag, attrs, children: [] }
    stack.at(-1).children.push(node)
    if (!selfClosing) stack.push(node)
  }
  if (stack.length > 1) throw new Error(`SVG: <${stack.at(-1).tag}> is not closed`)
  const svg = top.children.find(n => n.tag === 'svg')
  if (!svg) throw new Error('SVG: there is no <svg> tag')
  return svg
}

/**
 * A copy of the tree with only what is allowed. `removed`, if given, collects what was thrown out.
 * @param {Node} node
 * @param {string[]} [removed]
 * @returns {Node}
 */
export function cleanTree(node, removed = []) {
  const attrs = {}
  for (const [name, value] of Object.entries(node.attrs)) {
    const v = ATTRIBUTES.has(name) ? safeValue(value) : null
    if (v === null) { if (name !== 'xmlns') removed.push(`${node.tag}@${name}`) } else attrs[name] = v
  }
  const children = []
  for (const child of node.children) {
    if (ELEMENTS.has(child.tag)) children.push(cleanTree(child, removed))
    else removed.push(`<${child.tag}>`)
  }
  return { tag: node.tag, attrs, children }
}

/** Clean SVG out of any text. */
export const cleanSvg = source => writeSvg(cleanTree(parseSvg(source)))

const JSX_NAMES = { 'clip-path': 'clipPath', 'clip-rule': 'clipRule' }
const jsxName = name => JSX_NAMES[name] ?? name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())

/** @param {Node} node */
export function writeSvg(node, { jsx = false } = {}) {
  const attrs = Object.entries(node.attrs).map(([k, v]) => ` ${jsx ? jsxName(k) : k}="${v}"`).join('')
  const xmlns = node.tag === 'svg' && !jsx ? ' xmlns="http://www.w3.org/2000/svg"' : ''
  const inner = node.children.map(c => writeSvg(c, { jsx })).join('')
  return inner ? `<${node.tag}${xmlns}${attrs}>${inner}</${node.tag}>` : `<${node.tag}${xmlns}${attrs}${jsx ? ' ' : ''}/>`
}

/**
 * Colours the tree and changes the stroke width. The second layer of a two-tone icon takes color2, without it the layer stays as drawn.
 * @param {Node} node
 * @param {{ color?: string, color2?: string, strokeScale?: number }} options
 * @returns {Node}
 */
export function paint(node, options, inherited = { fill: 'currentColor', stroke: 'none', second: false }) {
  const { color, color2, strokeScale = 1 } = options
  const { 'data-layer': layer, ...attrs } = node.attrs
  const second = inherited.second || layer === '2'
  const now = { fill: attrs.fill ?? inherited.fill, stroke: attrs.stroke ?? inherited.stroke, second }
  const drawn = node.tag !== 'svg' && node.tag !== 'g' && node.tag !== 'defs'
  for (const name of ['fill', 'stroke']) {
    if (now[name] !== 'currentColor') continue
    if (second && color2 && drawn) attrs[name] = color2
    else if (attrs[name] && color) attrs[name] = color
  }
  if (second && color2 && layer === '2') delete attrs.opacity
  if (attrs['stroke-width'] && strokeScale !== 1) attrs['stroke-width'] = String(+(attrs['stroke-width'] * strokeScale).toFixed(3))
  return { tag: node.tag, attrs, children: node.children.map(c => paint(c, options, now)) }
}
