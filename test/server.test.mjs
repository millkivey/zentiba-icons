// A real server process and a real MCP client: this is how an editor sees it.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

const CLI = fileURLToPath(new URL('../src/cli.js', import.meta.url))
const project = mkdtempSync(join(tmpdir(), 'zentiba-icons-site-'))
writeFileSync(join(project, 'index.html'), '<!doctype html>')
const clients = []
after(async () => { await Promise.all(clients.map(c => c.close())); rmSync(project, { recursive: true, force: true }) })

async function connect({ args = ['--project', project], env = {}, cwd = tmpdir(), options } = {}) {
  const client = new Client({ name: 'test', version: '1' }, options)
  const errors = []
  const transport = new StdioClientTransport({ command: process.execPath, args: [CLI, ...args], cwd, env: { ...process.env, CLAUDE_PROJECT_DIR: '', ...env }, stderr: 'pipe' })
  transport.stderr?.on('data', d => errors.push(String(d)))
  await client.connect(transport)
  clients.push(client)
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args })
    return { text: r.content.filter(c => c.type === 'text').map(c => c.text).join('\n'), image: r.content.find(c => c.type === 'image'), failed: Boolean(r.isError) }
  }
  return { client, call, errors }
}
let call, client, errors
before(async () => { ({ call, client, errors } = await connect()) })

test('five tools with short descriptions', async () => {
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(t => t.name).sort(), ['get_icon', 'list_categories', 'preview_icons', 'save_icons', 'search_icons'])
  assert.ok(JSON.stringify(tools).length < 7000, 'the model reads the descriptions in every conversation')
  assert.ok(client.getInstructions().length < 1000)
  assert.deepEqual(tools.filter(t => !t.annotations.readOnlyHint).map(t => t.name), ['save_icons'])
})

test('the new protocol works too', async () => {
  const modern = await connect({ options: { versionNegotiation: { mode: 'auto' } } })
  assert.match((await modern.call('search_icons', { query: 'корзина' })).text, /solar: cart/)
})

test('what a person does: find, look, take, save', async () => {
  const found = await call('search_icons', { query: 'корзина' })
  assert.match(found.text, /^«корзина»: \d+ икон\S+, показаны первые 24\nsolar: cart, /); assert.match(found.text, /page=2/)
  assert.ok(found.text.length < 1200, `ответ короткий: ${found.text.length}`)
  const shown = await call('preview_icons', { query: 'корзина' })
  assert.equal(shown.image.mimeType, 'image/png')
  const png = Buffer.from(shown.image.data, 'base64')
  assert.equal(png.subarray(1, 4).toString(), 'PNG'); assert.ok(png.length < 200_000)
  assert.ok(existsSync(/Картинка: (.+)$/m.exec(shown.text)[1]))
  const code = await call('get_icon', { icon: 'solar/cart-large-bold', size: 32, color: '#1d1d1f' })
  assert.match(code.text, /<svg [^>]*width="32"[^>]*fill="#1d1d1f"/); assert.match(code.text, /CC BY 4\.0[\s\S]*480 Design/)
  const saved = await call('save_icons', { icons: ['solar/cart-large', 'vadivam/heart'], folder: 'img' })
  assert.match(saved.text, /Записано 2 файла/); assert.deepEqual(readdirSync(join(project, 'img')).sort(), ['LICENSE-ICONS.txt', 'cart-large.svg', 'heart.svg'])
  assert.match(readFileSync(join(project, 'img', 'heart.svg'), 'utf8'), /^<svg /)
})

test('bad cases: the answer is clear and nothing crashes', async () => {
  for (const [name, args, want, failed] of [
    ['search_icons', { query: 'квазимодо' }, /ничего нет[\s\S]*Попробуй слово пошире/, false],
    ['search_icons', { query: '' }, /Пустой запрос/, true],
    ['search_icons', {}, /Пустой запрос/, true],
    ['search_icons', { query: '   ' }, /Пустой запрос/, true],
    ['search_icons', { query: '???' }, /ничего нет/, false],
    ['search_icons', { query: 'все иконки' }, /Слишком широкий запрос, всего здесь 14.263/, true],
    ['search_icons', { query: 'стрелка' }, /Можно уточнить/, false],
    ['search_icons', { query: 'корзина', page: 99 }, /Такой страницы нет, всего страниц: \d/, true],
    ['search_icons', { query: 'корзина', category: 'коты' }, /Раздела «коты» нет/, true],
    ['search_icons', { query: 'корзина', set: 'solar', style: 'solid' }, /С условием set=solar, style=solid ничего нет, а без него \d+/, false],
    ['get_icon', { icon: 'solar/hart' }, /Нет такой иконки: solar\/hart\. Похожие: .*solar\/heart/, true],
    ['get_icon', { icon: '' }, /Нет такой иконки/, true],
    ['get_icon', { icon: '../../package.json' }, /Нет такой иконки/, true],
    ['get_icon', { icon: 'solar/heart', color: 'красный' }, /не похоже на цвет/, true],
    ['get_icon', { icon: 'solar/heart', color: 'red"/><script>alert(1)</script>' }, /не похоже на цвет/, true],
    ['save_icons', { icons: [], folder: 'x' }, /Не указано ни одной иконки[\s\S]*Ничего не записано/, true],
    ['save_icons', { icons: ['solar/heart', 'solar/нет'], folder: 'x' }, /Нет такой иконки: solar\/нет[\s\S]*Ничего не записано/, true],
    ['save_icons', { icons: Array.from({ length: 101 }, (_, i) => `a${i}`), folder: 'x' }, /можно до 100/, true],
    ['save_icons', { icons: ['solar/heart'], folder: '' }, /Не указана папка/, true],
    ['save_icons', { icons: ['solar/heart'], folder: '../../наружу' }, /лежит вне проекта[\s\S]*Ничего не записано/, true],
    ['save_icons', { icons: ['solar/heart'], folder: 'index.html' }, /на этом месте файл, а не папка/, true],
    ['preview_icons', {}, /Пустой запрос/, true],
    ['preview_icons', { icons: ['нет'] }, /Нет такой иконки/, true],
    ['preview_icons', { icons: Array.from({ length: 49 }, (_, i) => `a${i}`) }, /можно до 48/, true],
  ]) {
    const r = await call(name, args)
    assert.match(r.text, want, JSON.stringify(args)); assert.equal(r.failed, failed, JSON.stringify(args))
    assert.ok(r.text.length < 1200, `${JSON.stringify(args)}: ${r.text.length}`)
  }
  assert.ok(!existsSync(join(project, 'x')), 'an error leaves no empty folder behind')
})

test('the second time: the same files are left alone, others are not replaced unasked', async () => {
  const args = { icons: ['solar/bell'], folder: 'again' }
  await call('save_icons', args)
  assert.match((await call('save_icons', args)).text, /Новых файлов нет[\s\S]*Уже были точно такие же: bell\.svg/)
  assert.match((await call('save_icons', { ...args, color: 'red' })).text, /Под этими именами уже есть другие, они не тронуты: bell\.svg/)
  assert.match((await call('save_icons', { ...args, color: 'red', overwrite: true })).text, /Записано 1 файл/)
  assert.match(readFileSync(join(project, 'again', 'bell.svg'), 'utf8'), /stroke="red"/)
})

test('the same names from different sets do not overwrite each other', async () => {
  await call('save_icons', { icons: ['solar/heart', 'vadivam/heart', 'solar/heart-linear'], folder: 'same' })
  assert.deepEqual(readdirSync(join(project, 'same')).sort(), ['LICENSE-ICONS.txt', 'heart-solar.svg', 'heart-vadivam.svg'])
})

test('a company logo: it says whose it is', async () => {
  assert.match((await call('get_icon', { icon: 'pixelarticons/telegram' })).text, /telegram: это товарный знак компании/)
  assert.match((await call('save_icons', { icons: ['vadivam/apple', 'solar/bluetooth', 'sticker/apple', 'solar/home'], folder: 'logos' })).text, /\napple, bluetooth: это товарные знаки компаний/)
  assert.doesNotMatch((await call('get_icon', { icon: 'sticker/apple' })).text, /товарный знак/, 'это фрукт')
})

test('one icon without a style is shown in every style', async () => {
  const r = await call('preview_icons', { icons: ['solar/bell'] })
  for (const style of ['linear', 'line-duotone', 'line-dual', 'broken', 'outline', 'bold', 'bold-duotone']) assert.match(r.text, new RegExp(`solar/bell-${style}\\b`))
})

test('English answers to English queries, and Russian again after a Russian one', async () => {
  const other = await connect()
  assert.match((await other.call('search_icons', { query: 'cart' })).text, /^"cart": \d+ icons\nsolar: cart, /)
  assert.match((await other.call('search_icons', { query: 'arrow' })).text, /showing the first 24[\s\S]*You can narrow it down: /)
  assert.match((await other.call('get_icon', { icon: 'vadivam/heart' })).text, /MIT licence/)
  assert.match((await other.call('search_icons', { query: 'корзина' })).text, /показаны/)
  assert.match((await other.call('search_icons', { query: 'telegram' })).text, /иконк/)
})

test('the project folder: from the editor, and without it a full path is needed', async () => {
  const editor = await connect({ args: [], env: { CLAUDE_PROJECT_DIR: project } })
  assert.match((await editor.call('save_icons', { icons: ['solar/heart'], folder: 'from-editor' })).text, /Записано 1 файл/)
  assert.ok(existsSync(join(project, 'from-editor', 'heart.svg')))
  const desktop = await connect({ args: [] })
  assert.match((await desktop.call('save_icons', { icons: ['solar/heart'], folder: 'icons' })).text, /нужен полный путь/)
  assert.match((await desktop.call('save_icons', { icons: ['solar/heart'], folder: resolve(project, 'full') })).text, /Записано 1 файл/)
})

test('nothing in stderr, only the protocol in stdout', () => assert.deepEqual(errors, []))
