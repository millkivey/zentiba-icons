// The finished code of an icon: svg, React and CSS.
import { iconTree } from './library.js'
import { paint, writeSvg } from './svg.js'

export const FORMATS = { svg: 'svg', react: 'jsx', 'react-ts': 'tsx', css: 'css' }

const NAMES = new Set(`aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral
  cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred
  darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
  forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen
  lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
  lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon
  sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen currentcolor`.split(/\s+/))

/** A colour in the form that can go into the code, or null. Nothing but a colour gets through. */
export function readColor(value) {
  const color = value.trim()
  if (/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(color)) return color.toLowerCase()
  if (NAMES.has(color.toLowerCase())) return color.toLowerCase() === 'currentcolor' ? 'currentColor' : color.toLowerCase()
  if (/^(rgb|hsl)a?\([\d\s.,%/]+(deg)?[\d\s.,%/]*\)$|^(hwb|lab|lch|oklab|oklch)\([\d\s.,%/+-]+(deg)?[\d\s.,%/]*\)$/i.test(color)) return color
  if (/^var\(--[\w-]+\)$/.test(color)) return color
  if (/^([\da-f]{6}|[\da-f]{3})$/i.test(color)) return `#${color.toLowerCase()}`
  return null
}

export const isColorful = icon => icon.shape.set === 'sticker'
export const isStroked = tree => tree.attrs.stroke === 'currentColor' || tree.children.some(function has(n) { return n.attrs.stroke === 'currentColor' || n.children.some(has) })
export const isTwoTone = icon => /^(line-duotone|line-dual|bold-duotone)$/.test(icon.style)

/**
 * @param {{ shape: import('./library.js').Shape, style: string, id: string }} icon
 * @param {{ size?: number, color?: string, color2?: string, strokeWidth?: number }} [options]
 */
export function drawIcon(icon, { size = 24, color, color2, strokeWidth } = {}) {
  const tree = iconTree(icon)
  const base = icon.shape.set === 'solar' ? 1.5 : 2
  const painted = isColorful(icon) ? paint(tree, {}) : paint(tree, { color, color2, strokeScale: strokeWidth ? strokeWidth / base : 1 })
  painted.attrs = { width: String(size), height: String(size), viewBox: '0 0 24 24', ...without(painted.attrs, ['width', 'height', 'viewBox']) }
  return painted
}
const without = (attrs, names) => Object.fromEntries(Object.entries(attrs).filter(([k]) => !names.includes(k)))

/** The name without the set: cart-large, or cart-large-bold if a style was named. */
export const plainName = icon => icon.shape.name + (icon.chosen && icon.style !== icon.shape.styles[0] ? `-${icon.style}` : '')
export function componentName(name) {
  const pascal = name.split('-').map(p => p[0].toUpperCase() + p.slice(1)).join('')
  return /^\d/.test(pascal) ? `Icon${pascal}` : `${pascal}Icon`
}

/**
 * @param {keyof FORMATS} format
 * @param {string} [name] for the class and the component
 */
export function writeIcon(icon, format, options = {}, name = plainName(icon)) {
  const tree = drawIcon(icon, options)
  if (format === 'svg') return writeSvg(tree)
  if (format === 'css') return writeCss(icon, tree, options, name)
  const { width, height, ...attrs } = tree.attrs
  const svg = writeSvg({ ...tree, attrs }, { jsx: true })
    .replace('<svg ', '<svg width={size} height={size} ').replace('>', ' aria-hidden="true" {...props}>')
  const type = format === 'react-ts' ? ': SVGProps<SVGSVGElement> & { size?: number | string }' : ''
  return `${type ? "import type { SVGProps } from 'react'\n\n" : ''}export function ${componentName(name)}({ size = ${width}, ...props }${type}) {\n  return (\n    ${svg}\n  )\n}`
}

/** A one-colour icon in CSS is a mask: it takes the colour of the text and changes with color. Two-tone and coloured ones are a background. */
function writeCss(icon, tree, { size = 24, color, color2 }, name) {
  const masked = !isColorful(icon) && !color2
  const shape = masked ? drawIcon(icon, { size, color: '#000' }) : tree
  delete shape.attrs.width; delete shape.attrs.height
  const url = `url("data:image/svg+xml,${encode(writeSvg(shape))}")`
  const box = `  display: inline-block;\n  width: ${size}px;\n  height: ${size}px;\n`
  return masked
    ? `.icon-${name} {\n${box}  background: ${color ?? 'currentColor'};\n  -webkit-mask: var(--icon) center / contain no-repeat;\n  mask: var(--icon) center / contain no-repeat;\n  --icon: ${url};\n}`
    : `.icon-${name} {\n${box}  background: ${url} center / contain no-repeat;\n}`
}
const encode = svg => svg.replaceAll('"', "'").replace(/[%#<>{}|\\^`]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
