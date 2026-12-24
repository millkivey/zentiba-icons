// Writes files into somebody's project: nothing is overwritten unasked, and the file names are only ever ours.
import { existsSync, readFileSync, mkdirSync, openSync, writeFileSync, closeSync, renameSync, rmSync, readdirSync, statSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { isAbsolute, join, parse, relative, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { SETS } from './library.js'

/** Why it cannot be written. The words for people are in messages.js. */
export class SaveError extends Error {
  constructor(reason, details = {}) { super(reason); this.reason = reason; Object.assign(this, details) }
}

const PROJECT_SIGNS = ['.git', 'package.json', 'index.html', '.cursor', '.vscode', 'composer.json', 'pyproject.toml']
const SELF = resolve(fileURLToPath(new URL('..', import.meta.url)))

/** The project folder, if it can be known: from the argument, from the editor, or from where the server was started. */
export function findProject(named, env = process.env, cwd = process.cwd()) {
  for (const folder of [named, env.CLAUDE_PROJECT_DIR]) if (folder && !folder.includes('${') && existsSync(folder)) return resolve(folder)
  const here = resolve(cwd)
  return here !== SELF && here !== homedir() && PROJECT_SIGNS.some(sign => existsSync(join(here, sign))) ? here : null
}

export function resolveFolder(folder, project) {
  let text = folder.trim().replace(/^(["'])(.*)\1$/, '$2').replace(/^file:\/\/\/?/, sep === '/' ? '/' : '').replace(/^~(?=$|[\\/])/, () => homedir())
  // Git Bash writes drive C: as /c.
  if (sep === '\\') text = text.replace(/^\/([a-z])(?=$|\/)/i, '$1:/')
  if (!text) throw new SaveError('empty')
  // Nobody expands variables like $HOME or %USERPROFILE% here, it would end up as a folder with that name.
  if (/[\0-\x1f]|^\$|%\w+%/.test(text)) throw new SaveError('name', { folder: text })
  if (/^[\\/]{2}/.test(text)) throw new SaveError('network', { folder: text })
  if (isAbsolute(text) && (sep === '/' || /^[a-z]:/i.test(text))) {
    const full = resolve(text)
    if (isProtected(full)) throw new SaveError('system', { folder: full })
    return full
  }
  if (!project) throw new SaveError('no-project')
  const full = resolve(project, text.replace(/^[\\/]+/, ''))
  const path = relative(project, full)
  if (path.split(sep)[0] === '..' || isAbsolute(path)) throw new SaveError('outside', { folder: full, project })
  if (isProtected(full)) throw new SaveError('system', { folder: full })
  return full
}

function isProtected(full) {
  if (full === parse(full).root || full.split(sep).some(part => ['.git', '.ssh', 'node_modules'].includes(part.toLowerCase()))) return true
  const env = process.env
  const system = sep === '\\'
    ? [env.SystemRoot, env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramData]
    : ['/bin', '/boot', '/dev', '/etc', '/lib', '/proc', '/root/.', '/run', '/sbin', '/sys', '/usr', '/System', '/Library', '/Applications']
  const low = s => s.toLowerCase() + sep
  return system.some(s => s && low(full).startsWith(low(resolve(s))))
}

const REASONS = {
  EACCES: 'access', EPERM: 'access', EROFS: 'readonly', ENOSPC: 'space', EDQUOT: 'space', ENOTDIR: 'not-folder', EEXIST: 'not-folder', EISDIR: 'taken',
  ENAMETOOLONG: 'name', EINVAL: 'name', ENOENT: 'name', EBUSY: 'busy', EMFILE: 'busy',
}
const explain = (error, path) => error instanceof SaveError ? error : new SaveError(REASONS[error.code] ?? 'other', { folder: path, code: error.code ?? error.message })

/**
 * @param {string} folder full path
 * @param {{ name: string, content: string }[]} files
 * @returns {{ written: string[], same: string[], kept: string[] }} same: the same file was already there, kept: another one was there and was left alone
 */
export function writeFiles(folder, files, overwrite = false) {
  try { mkdirSync(folder, { recursive: true }) } catch (error) { throw explain(error, folder) }
  const done = { written: [], same: [], kept: [] }
  for (const { name, content } of files) {
    const path = join(folder, name)
    try { done[writeOne(path, content, overwrite)].push(name) } catch (error) { throw Object.assign(explain(error, path), { written: done.written }) }
  }
  return done
}

// Git on Windows changes line endings, that does not make it another file.
const alike = (a, b) => a.replaceAll('\r\n', '\n').trimEnd() === b.trimEnd()

function writeOne(path, content, overwrite) {
  if (!overwrite) {
    let file
    try { file = openSync(path, 'wx') } catch (error) {
      if (error.code === 'EEXIST') return alike(readFileSync(path, 'utf8'), content) ? 'same' : 'kept'
      throw error
    }
    let whole = false
    try { writeFileSync(file, content); whole = true } finally { closeSync(file); if (!whole) rmSync(path, { force: true }) }
    return 'written'
  }
  // First next to it, then into place: if the writing breaks off, the old file stays whole.
  const draft = `${path}.${process.pid}.tmp`
  try { writeFileSync(draft, content, { flag: 'wx' }); renameSync(draft, path) } catch (error) { rmSync(draft, { force: true }); throw error }
  return 'written'
}

/**
 * Adds classes to icons.css. Leaves everybody else's lines alone.
 * @param {{ name: string, content: string }[]} classes name without the dot: icon-heart
 */
export function writeStyles(folder, classes, overwrite = false) {
  const name = 'icons.css', path = join(folder, name)
  let text = ''
  try { mkdirSync(folder, { recursive: true }) } catch (error) { throw explain(error, folder) }
  try { if (existsSync(path)) text = readFileSync(path, 'utf8') } catch (error) { throw explain(error, path) }
  const done = { written: [], same: [], kept: [], file: name }
  for (const { name: cls, content } of classes) {
    // There is no } inside our blocks: the drawing in them is encoded.
    const block = new RegExp(`^\\.${cls} \\{[^}]*\\}`, 'm'), was = block.exec(text)?.[0]
    if (was === undefined) text += (text && !text.endsWith('\n') ? '\n' : '') + (text ? '\n' : '') + content + '\n'
    else if (alike(was, content)) { done.same.push(`.${cls}`); continue }
    else if (overwrite) text = text.replace(block, () => content)
    else { done.kept.push(`.${cls}`); continue }
    done.written.push(`.${cls}`)
  }
  if (done.written.length) try { writeOne(path, text, true) } catch (error) { throw explain(error, path) }
  return done
}

const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`

export const LICENSE_FILE = 'LICENSE-ICONS.txt'
/** The licences next to the icons: both CC BY and MIT ask for that. The file grows when icons from another set arrive. */
export function writeLicenses(folder, sets) {
  const path = join(folder, LICENSE_FILE)
  let was = ''
  try { if (existsSync(path)) was = readFileSync(path, 'utf8') } catch (error) { throw explain(error, path) }
  const parts = sets.filter(id => !was.includes(`== ${SETS[id].title} ==`)).map(id => {
    const { title, author, url, license, credit, notice } = SETS[id]
    return `== ${title} ==\n${author}, ${url}\n\n${credit ?? `${license} License\n\n${notice}\n\n${MIT}`}\n`
  })
  if (parts.length) try { writeOne(path, [was || null, ...parts].filter(Boolean).join('\n'), true) } catch (error) { throw explain(error, path) }
  return parts.length > 0
}

/** The picture with the results, in the temporary folder. Yesterday's are cleared away. */
export function keepPreview(png) {
  const folder = join(tmpdir(), 'zentiba-icons'), path = join(folder, `icons-${createHash('sha1').update(png).digest('hex').slice(0, 8)}.png`)
  try {
    mkdirSync(folder, { recursive: true })
    for (const file of readdirSync(folder)) if (/^icons-[\da-f]{8}\.png$/.test(file) && Date.now() - statSync(join(folder, file)).mtimeMs > 864e5) rmSync(join(folder, file), { force: true })
    writeFileSync(path, png)
    return path
  } catch { return null }
}
