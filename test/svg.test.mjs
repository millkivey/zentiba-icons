import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanSvg, cleanTree, parseSvg, writeSvg } from '../src/svg.js'
import { shapes, iconTree } from '../src/library.js'
import { readColor, writeIcon, FORMATS } from '../src/formats.js'

const svg = inside => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${inside}</svg>`
const PATH = '<path d="M1 1h2"/>'
const DANGEROUS = /script|on\w+=|href|javascript|data:|https?:(?!\/\/www\.w3\.org\/2000\/svg)|foreignObject|<style|style=|<image|<use|<a[ >]|iframe|expression|@import|<!|&/i

/** What people try to smuggle in with an svg. An extra tag goes together with what is inside it, the rest of the drawing stays. */
const ATTACKS = {
  'a script inside': `<script>alert(1)</script>${PATH}`,
  'a script with an address': `<script href="https://evil.example/x.js"/>${PATH}`,
  'a script with a namespace': `<svg:script>alert(1)</svg:script>${PATH}`,
  'a click handler': '<path d="M1 1h2" onclick="alert(1)"/>',
  'a load handler in capitals': '<g ONLOAD="alert(1)"><path d="M1 1h2"/></g>',
  'a link to another site': `<a href="https://evil.example"><path d="M9 9h9"/></a>${PATH}`,
  'a javascript link through xlink': `<a xlink:href="javascript:alert(1)"><path d="M9 9h9"/></a>${PATH}`,
  'a foreign picture': `<image href="https://evil.example/pixel.png" width="1" height="1"/>${PATH}`,
  'a data picture': `<image xlink:href="data:image/svg+xml;base64,PHN2Zz4="/>${PATH}`,
  'a foreign drawing through use': `<use href="https://evil.example/a.svg#x"/>${PATH}`,
  'html inside': `<foreignObject><iframe src="https://evil.example"/></foreignObject>${PATH}`,
  'styles with a foreign address': `<style>@import url(https://evil.example/a.css);</style>${PATH}`,
  'a style in an attribute': '<path d="M1 1h2" style="background:url(https://evil.example)"/>',
  'a fill with a foreign address': '<path d="M1 1h2" fill="url(https://evil.example/a.svg#x)"/>',
  'a fill with a quoted address': '<path d="M1 1h2" fill="url(\'//evil.example#x\')"/>',
  'a mask with a foreign address': '<path d="M1 1h2" mask="url(https://evil.example#m)"/>',
  'an animated href': `<a><animate attributeName="href" values="javascript:alert(1)"/><path d="M9 9h9"/></a>${PATH}`,
  'set changes a handler': `<set attributeName="onclick" to="alert(1)"/>${PATH}`,
  'hidden in a comment': `<!-- --><script>alert(1)</script><!-- -->${PATH}`,
  'hidden in CDATA': `<![CDATA[ <script>alert(1)</script> ]]>${PATH}`,
  'code in a value': '<path d="M1 1h2" fill="red&quot; onload=&quot;alert(1)"/>',
  'an entity in a value': '<path d="M1 1h2" fill="&#106;avascript:alert(1)"/>',
  'expression': '<path d="M1 1h2" fill="expression(alert(1))"/>',
}
for (const [name, inside] of Object.entries(ATTACKS)) test(`cleaning: ${name}`, () => {
  const clean = cleanSvg(svg(inside))
  assert.doesNotMatch(clean, DANGEROUS)
  assert.match(clean, /<path d="M1 1h2"/, 'the drawing itself has to stay')
})

test('cleaning: outside entities and broken markup are not read', () => {
  for (const source of [
    '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///c:/windows/win.ini">]>' + svg('<path d="&x;"/>'),
    svg('<path d="M1 1h2" fill="a<b"/>'), svg('<path d="M1 1h2"'), svg('<g><path d="M1 1h2"/>'), svg('</g>'), svg('<path d=M1/>'), '<html></html>', '', 'just text',
  ]) assert.throws(() => cleanSvg(source), /SVG/, source)
})

test('cleaning: a good drawing does not change', () => {
  const source = svg('<defs><clipPath id="a"><path d="M0 0h24v24H0z"/></clipPath></defs><g clip-path="url(#a)"><path d="M1 1h2" fill="currentColor" transform="rotate(45 12 12)"/></g>')
  const removed = []
  assert.equal(writeSvg(cleanTree(parseSvg(source), removed)), source)
  assert.deepEqual(removed, [])
})

test('every icon: cleaning throws nothing out, and there is nothing extra in the code', () => {
  let count = 0
  for (const shape of shapes) for (const style of shape.styles) {
    const icon = { shape, style, chosen: true }
    const code = writeIcon(icon, 'svg')
    count++
    assert.doesNotMatch(code, DANGEROUS, shape.name)
    assert.ok(code.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"'), shape.name)
    assert.ok(!code.includes('data-layer'), shape.name)
    for (const [, id] of code.matchAll(/url\(#([\w-]+)\)/g)) assert.ok(code.includes(`id="${id}"`), `${shape.name}: a link to something that is not there`)
    const removed = []
    cleanTree(iconTree(icon), removed)
    assert.deepEqual(removed, [], shape.name)
  }
  assert.equal(count, 14263)
})

test('colour: only a colour gets through', () => {
  for (const [value, want] of [['#FFF', '#fff'], ['1d1d1f', '#1d1d1f'], ['Red', 'red'], [' currentcolor ', 'currentColor'], ['rgb(0 0 0 / 50%)', 'rgb(0 0 0 / 50%)'], ['oklch(0.7 0.1 200)', 'oklch(0.7 0.1 200)'], ['var(--accent)', 'var(--accent)']]) assert.equal(readColor(value), want)
  for (const value of ['красный', 'red;}', '"onload="alert(1)', 'url(https://evil.example)', 'expression(1)', 'javascript:1', 'red"/><script>', 'var(--a, url(x))', 'rgb(0,0,0)}*{color:red', '#12', 'rgb(</style>)', '']) assert.equal(readColor(value), null, value)
})
