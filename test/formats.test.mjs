import test from 'node:test'
import assert from 'node:assert/strict'
import { findIcon, shapes, SETS, iconId } from '../src/library.js'
import { writeIcon, componentName, plainName } from '../src/formats.js'
import { parseSvg } from '../src/svg.js'

const icon = id => findIcon(id) ?? assert.fail(`нет ${id}`)

test('name: with a set, without one, with a style, written carelessly', () => {
  for (const [text, id] of [
    ['solar/cart-large', 'solar/cart-large-linear'], ['solar/cart-large-bold', 'solar/cart-large-bold'], ['solar/cart-large-bold-duotone', 'solar/cart-large-bold-duotone'],
    ['vadivam:heart', 'vadivam/heart'], ['heart', 'solar/heart-linear'], ['HEART.svg', 'solar/heart-linear'], [' solar/cart large ', 'solar/cart-large-linear'],
    ['pixelarticons/trash', 'pixelarticons/trash'], ['pixelarticons/trash-sharp', 'pixelarticons/trash-sharp'], ['sticker/cat', 'sticker/cat'],
  ]) assert.equal(findIcon(text)?.id, id, text)
  for (const text of ['', '/', 'solar/', 'solar/нет', 'nope/heart', '../../etc/passwd', 'solar/heart-pixel', '__proto__', 'solar/constructor']) assert.equal(findIcon(text), null, text)
})

test('name: every icon has its own, and it leads back to the same icon', () => {
  const seen = new Set()
  for (const shape of shapes) for (const style of shape.styles) {
    const id = iconId(shape, style)
    assert.ok(!seen.has(id), `два раза ${id}`); seen.add(id)
    const found = findIcon(id)
    assert.ok(found?.shape === shape && found.style === style, id)
  }
})

test('svg: size, colour, stroke width', () => {
  const code = writeIcon(icon('vadivam/heart'), 'svg', { size: 32, color: '#ff0000', strokeWidth: 1 })
  assert.match(code, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="32" height="32" viewBox="0 0 24 24"/)
  assert.match(code, /stroke="#ff0000"/); assert.match(code, /stroke-width="1"/); assert.doesNotMatch(code, /currentColor/)
  assert.match(writeIcon(icon('solar/heart'), 'svg', { strokeWidth: 2 }), /stroke-width="2"/)
  assert.match(writeIcon(icon('solar/heart'), 'svg'), /stroke="currentColor"/)
})

test('two colours: the second one paints only the second layer', () => {
  for (const id of ['solar/bell-bold-duotone', 'solar/bell-line-duotone', 'solar/bell-line-dual']) {
    const code = writeIcon(icon(id), 'svg', { color: '#111111', color2: '#5ac8fa' })
    assert.match(code, /#111111/, id); assert.match(code, /#5ac8fa/, id); assert.doesNotMatch(code, /opacity="\.?0?\.?5"/, id)
  }
  assert.doesNotMatch(writeIcon(icon('solar/bell-bold'), 'svg', { color: '#111111', color2: '#5ac8fa' }), /5ac8fa/)
})

test('the coloured set keeps its colours', () => {
  assert.equal(writeIcon(icon('sticker/cat'), 'svg', { color: 'red', color2: 'blue', strokeWidth: 3 }), writeIcon(icon('sticker/cat'), 'svg'))
})

test('react: the name of the component, props, camelCase', () => {
  const code = writeIcon(icon('solar/cart-large-bold'), 'react')
  assert.match(code, /^export function CartLargeBoldIcon\(\{ size = 24, \.\.\.props \}\) \{/)
  assert.match(code, /<svg width=\{size\} height=\{size\} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" \{\.\.\.props\}>/)
  assert.match(writeIcon(icon('solar/heart'), 'react-ts'), /^import type \{ SVGProps \} from 'react'\n\nexport function HeartIcon\(\{ size = 24, \.\.\.props \}: SVGProps<SVGSVGElement> & \{ size\?: number \| string \}\)/)
  for (const shape of shapes) for (const style of shape.styles) {
    const jsx = writeIcon({ shape, style, chosen: true }, 'react')
    for (const [, name] of jsx.matchAll(/ ([a-z]+-[a-z-]+)=/g)) assert.equal(name, 'aria-hidden', `${shape.name}: ${name}`)
    assert.match(jsx, /^export function [A-Z][A-Za-z0-9]*Icon\(/, shape.name)
  }
  assert.equal(componentName('3d-box'), 'Icon3dBox')
})

test('css: the drawing inside is whole, a one-colour icon takes the colour of the text', () => {
  const read = css => parseSvg(decodeURIComponent(/url\("data:image\/svg\+xml,([^"]+)"\)/.exec(css)[1]).replaceAll("'", '"'))
  const mono = writeIcon(icon('solar/heart'), 'css', { size: 20 })
  assert.match(mono, /^\.icon-heart \{\n  display: inline-block;\n  width: 20px;\n  height: 20px;\n  background: currentColor;/); assert.match(mono, /mask: var\(--icon\)/)
  assert.equal(read(mono).tag, 'svg')
  assert.match(writeIcon(icon('solar/heart'), 'css', { color: 'var(--accent)' }), /background: var\(--accent\);/)
  assert.doesNotMatch(writeIcon(icon('sticker/cat'), 'css'), /mask/)
  for (const set of Object.keys(SETS)) for (const shape of shapes.filter(s => s.set === set).slice(0, 200)) {
    const css = writeIcon({ shape, style: shape.styles[0] }, 'css')
    assert.equal(css.split('}').length, 2, `${shape.name}: лишняя скобка`)
    assert.equal(read(css).tag, 'svg')
  }
})

test('file name: the style is there only if it was named', () => {
  assert.equal(plainName(icon('solar/heart')), 'heart'); assert.equal(plainName(icon('solar/heart-bold')), 'heart-bold')
  assert.equal(plainName(icon('solar/heart-linear')), 'heart'); assert.equal(plainName(icon('pixelarticons/trash-sharp')), 'trash-sharp')
})
