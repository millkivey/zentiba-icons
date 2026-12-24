import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync, chmodSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, sep, parse } from 'node:path'
import { resolveFolder, findProject, writeFiles, writeStyles, writeLicenses, SaveError, LICENSE_FILE } from '../src/save.js'

const root = mkdtempSync(join(tmpdir(), 'icons-mcp-test-'))
after(() => rmSync(root, { recursive: true, force: true }))
const folder = name => { const path = join(root, name); mkdirSync(path, { recursive: true }); return path }
const reason = fn => { try { fn() } catch (error) { assert.ok(error instanceof SaveError, String(error)); return error.reason } return null }
const windows = sep === '\\'

test('where to write: a short path starts from the project', () => {
  const project = folder('site')
  for (const text of ['public/icons', './public/icons', '/public/icons', '"public/icons"', ' public/icons ', 'public\\icons'].filter(t => windows || !t.includes('\\') && !t.startsWith('/'))) {
    assert.equal(resolveFolder(text, project), join(project, 'public', 'icons'), text)
  }
  assert.equal(resolveFolder('.', project), project)
  assert.equal(resolveFolder(join(root, 'other'), project), join(root, 'other'))
  assert.equal(resolveFolder('~/site-icons', project), join(homedir(), 'site-icons'))
  if (windows) {
    assert.equal(resolveFolder('/c/site/icons', project), 'c:\\site\\icons'.replace('c:', 'c:'))
    assert.equal(resolveFolder('file:///C:/site/icons', project), 'C:\\site\\icons')
  }
})

test('where not to write', () => {
  const project = folder('site2')
  assert.equal(reason(() => resolveFolder('', project)), 'empty')
  assert.equal(reason(() => resolveFolder('icons', null)), 'no-project')
  assert.equal(reason(() => resolveFolder('../other', project)), 'outside')
  assert.equal(reason(() => resolveFolder('a/../../b', project)), 'outside')
  assert.equal(reason(() => resolveFolder('.git/hooks', project)), 'system')
  assert.equal(reason(() => resolveFolder('node_modules/x', project)), 'system')
  assert.equal(reason(() => resolveFolder('~/.ssh', project)), 'system')
  assert.equal(reason(() => resolveFolder(parse(root).root, project)), 'system')
  assert.equal(reason(() => resolveFolder('$HOME/icons', project)), 'name')
  assert.equal(reason(() => resolveFolder('ico\0ns', project)), 'name')
  assert.equal(reason(() => resolveFolder('//server/share', project)), 'network')
  assert.equal(reason(() => resolveFolder('\\\\server\\share', project)), 'network')
  assert.equal(reason(() => resolveFolder('\\\\?\\C:\\x', project)), 'network')
  if (windows) for (const path of ['C:\\Windows\\System32', 'c:/windows', 'C:\\Program Files\\x', '%USERPROFILE%\\icons']) assert.ok(['system', 'name'].includes(reason(() => resolveFolder(path, project))), path)
  else assert.equal(reason(() => resolveFolder('/etc/icons', project)), 'system')
})

test('project: from the argument, from the editor, from where it was started', () => {
  const a = folder('a'), b = folder('b'), c = folder('c')
  writeFileSync(join(c, 'package.json'), '{}')
  assert.equal(findProject(a, { CLAUDE_PROJECT_DIR: b }, c), a)
  assert.equal(findProject(undefined, { CLAUDE_PROJECT_DIR: b }, c), b)
  assert.equal(findProject('${workspaceFolder}', {}, c), c, 'a variable nobody filled in is not a path')
  assert.equal(findProject(undefined, {}, c), c)
  assert.equal(findProject(undefined, {}, a), null, 'an ordinary folder is not a project yet')
  assert.equal(findProject(undefined, {}, homedir()), null)
  assert.equal(findProject(undefined, {}, process.cwd().endsWith('test') ? join(process.cwd(), '..') : process.cwd()), null, 'the folder of the server itself is not a project')
})

test('files: new ones are written, the ones already there are left alone', () => {
  const path = join(folder('files'), 'deep', 'er')
  assert.deepEqual(writeFiles(path, [{ name: 'a.svg', content: '1\n' }, { name: 'b.svg', content: '2\n' }]), { written: ['a.svg', 'b.svg'], same: [], kept: [] })
  writeFileSync(join(path, 'a.svg'), 'моё')
  writeFileSync(join(path, 'b.svg'), '2\r\n')
  assert.deepEqual(writeFiles(path, [{ name: 'a.svg', content: '1\n' }, { name: 'b.svg', content: '2\n' }, { name: 'c.svg', content: '3\n' }]), { written: ['c.svg'], same: ['b.svg'], kept: ['a.svg'] })
  assert.equal(readFileSync(join(path, 'a.svg'), 'utf8'), 'моё')
  assert.deepEqual(writeFiles(path, [{ name: 'a.svg', content: '1\n' }], true).written, ['a.svg'])
  assert.equal(readFileSync(join(path, 'a.svg'), 'utf8'), '1\n')
  assert.deepEqual(readdirSync(path).sort(), ['a.svg', 'b.svg', 'c.svg'], 'временных файлов не осталось')
})

test('files: cannot be written, and it is clear why', () => {
  const path = folder('errors')
  writeFileSync(join(path, 'file'), 'x'); mkdirSync(join(path, 'dir.svg'))
  assert.equal(reason(() => writeFiles(join(path, 'file'), [{ name: 'a.svg', content: '' }])), 'not-folder')
  assert.equal(reason(() => writeFiles(join(path, 'file', 'inside'), [{ name: 'a.svg', content: '' }])), 'not-folder')
  assert.ok(['taken', 'access'].includes(reason(() => writeFiles(path, [{ name: 'dir.svg', content: '' }], true))))
  assert.ok(['taken', 'access'].includes(reason(() => writeFiles(path, [{ name: 'dir.svg', content: '' }]))))
  assert.deepEqual(readdirSync(path).sort(), ['dir.svg', 'file'], 'временных файлов не осталось')
  if (windows) assert.equal(reason(() => writeFiles('Q:\\нет такого диска', [{ name: 'a.svg', content: '' }])), 'name')
  try { writeFiles(path, [{ name: 'ok.svg', content: '1' }, { name: 'dir.svg', content: '' }, { name: 'later.svg', content: '' }], true); assert.fail() } catch (error) { assert.deepEqual(error.written, ['ok.svg']) }
})

test('a read-only file', { skip: !windows && process.getuid?.() === 0 }, () => {
  const path = folder('readonly')
  writeFileSync(join(path, 'a.svg'), 'старое'); chmodSync(join(path, 'a.svg'), 0o444)
  const got = reason(() => writeFiles(path, [{ name: 'a.svg', content: 'новое' }], true))
  assert.equal(readFileSync(join(path, 'a.svg'), 'utf8'), got ? 'старое' : 'новое')
  assert.deepEqual(readdirSync(path), ['a.svg'])
  chmodSync(join(path, 'a.svg'), 0o666)
})

test('css: classes are added, the rules already there stay', () => {
  const path = folder('css'), file = join(path, 'icons.css')
  writeFileSync(file, 'body { margin: 0 }\n.card .icon-a { color: red }')
  const a = { name: 'icon-a', content: '.icon-a {\n  width: 1px;\n}' }, b = { name: 'icon-b', content: '.icon-b {\n  width: 2px;\n}' }
  assert.deepEqual(writeStyles(path, [a, b]).written, ['.icon-a', '.icon-b'])
  assert.equal(readFileSync(file, 'utf8'), 'body { margin: 0 }\n.card .icon-a { color: red }\n\n.icon-a {\n  width: 1px;\n}\n\n.icon-b {\n  width: 2px;\n}\n')
  assert.deepEqual(writeStyles(path, [a]), { written: [], same: ['.icon-a'], kept: [], file: 'icons.css' })
  const red = { name: 'icon-a', content: '.icon-a {\n  width: $& 9px;\n}' }
  assert.deepEqual(writeStyles(path, [red]).kept, ['.icon-a'])
  assert.deepEqual(writeStyles(path, [red], true).written, ['.icon-a'])
  assert.equal(readFileSync(file, 'utf8'), 'body { margin: 0 }\n.card .icon-a { color: red }\n\n.icon-a {\n  width: $& 9px;\n}\n\n.icon-b {\n  width: 2px;\n}\n')
})

test('licences: the file grows and is not replaced', () => {
  const path = folder('licenses'), read = () => readFileSync(join(path, LICENSE_FILE), 'utf8')
  assert.equal(writeLicenses(path, ['solar']), true)
  assert.match(read(), /480 Design/); assert.match(read(), /creativecommons\.org\/licenses\/by\/4\.0/)
  assert.equal(writeLicenses(path, ['solar']), false)
  assert.equal(writeLicenses(path, ['pixelarticons', 'solar', 'vadivam', 'sticker']), true)
  for (const line of ['== Solar ==', '== Vadivam ==', '== Pixelarticons ==', '== withicons Sticker ==', 'Copyright (c) 2019 Gerrit Halfmann', 'Copyright (c) Praveen Juge', 'Copyright (c) 2026 with icons contributors']) assert.equal(read().split(line).length, 2, line)
  assert.ok(existsSync(join(path, LICENSE_FILE)))
})
