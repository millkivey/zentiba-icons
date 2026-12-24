// The five MCP tools. Searching, drawing and saving are in the files next to this one, here are only the input, the output and the words.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { SETS, STYLES, CATEGORIES, ICONS, shapes, findIcon, iconId, iconTree, isLogo } from './library.js'
import { search, similar, closestIcons, narrowing } from './search.js'
import { isRussian } from './text.js'
import { FORMATS, readColor, writeIcon, plainName, componentName, isColorful, isTwoTone, isStroked } from './formats.js'
import { drawSheet } from './sheet.js'
import { resolveFolder, writeFiles, writeStyles, writeLicenses, keepPreview, SaveError, LICENSE_FILE } from './save.js'
import { messages } from './messages.js'

const PAGE = 24, MOST = 100
export const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

const INSTRUCTIONS = `${ICONS} open source icons for websites and apps, searchable in Russian and English.
Order of work: search_icons with the user's own words, preview_icons when the look matters, then get_icon to paste code or save_icons to write files.
Icon ids look like solar/cart-large or, with a style, solar/cart-large-bold.
Icons from solar are CC BY 4.0: when you use one, tell the user that the site or its README needs the credit line that get_icon and save_icons return, best in a visible place and not only in a code comment.`

const about = {
  set: z.enum(Object.keys(SETS)).optional().describe('Only this set'),
  style: z.enum(STYLES).optional().describe('Only icons that have this style. solar: linear, line-duotone, line-dual, broken, outline, bold, bold-duotone; vadivam: outline; pixelarticons: regular, sharp, solid'),
  category: z.string().optional().describe('Category id from list_categories, for example food'),
  page: z.number().int().min(1).optional().describe('Next results, 24 per page'),
  size: z.number().min(8).max(2048).optional().describe('Pixels, 24 by default'),
  color: z.string().optional().describe('CSS colour. By default the icon takes the text colour (currentColor)'),
  color2: z.string().optional().describe('Colour of the second layer in line-duotone, line-dual and bold-duotone'),
  stroke_width: z.number().min(0.25).max(4).optional().describe('Line thickness for line icons: solar has 1.5, vadivam 2'),
  format: z.enum(Object.keys(FORMATS)).optional().describe('svg by default. css is a class with the icon inside, coloured by the text colour'),
}

/** @param {{ project?: string | null }} [options] project: the folder that short paths in save_icons start from */
export function createServer({ project = null } = {}) {
  const server = new McpServer({ name: 'icons', title: 'Icons', version }, { instructions: INSTRUCTIONS })
  // Russian first. A query in English switches to English, but once somebody has written in Russian, everything after that is in Russian.
  let say = messages.ru, russian = false
  const speak = text => {
    russian ||= isRussian(text)
    if (russian || /[a-z]/i.test(text)) say = russian ? messages.ru : messages.en
  }

  server.registerTool('search_icons', {
    title: 'Search icons',
    description: 'Find icons by meaning. Pass the user\'s own words as they are, in Russian or English: «корзина», «залитое сердечко», "arrow right". Typos and a wrong keyboard layout are fine. Returns icon names grouped by set.',
    inputSchema: z.object({ query: z.string().optional().describe('What the icon shows. May be empty if category is given'), set: about.set, style: about.style, category: about.category, page: about.page }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, input => {
    const result = lookUp(input)
    if (result.problem) return reply(result.problem, result.failed)
    const { found, page, notes, style } = result
    const lines = Object.keys(SETS).map(set => [set, page.filter(f => f.shape.set === set)]).filter(([, list]) => list.length)
      .map(([set, list]) => `${set}: ${list.map(f => nameWithStyle(f.shape, style)).join(', ')}`)
    const solar = !style && page.find(f => f.shape.set === 'solar')
    const wide = found.length > PAGE * 2 && narrowing(found, input.query ?? '', say === messages.ru)
    return reply([
      result.title, ...lines, ...notes,
      wide?.length && say.narrow(wide), result.more && say.nextPage(result.more),
      solar && say.styles(iconId(solar.shape, 'bold'), SETS.solar.styles),
    ])
  })

  server.registerTool('list_categories', {
    title: 'Icon sets and categories',
    description: 'All sets with their styles and licences, and all categories with the number of drawings in each.',
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, () => {
    const number = test => shapes.filter(test).length
    return reply([
      say.total(ICONS), '', say.sets,
      ...Object.entries(SETS).map(([id, s]) => `${id}: ${s.title}, ${s.author}; ${say.set(number(x => x.set === id), s.styles)}; ${s.license}, ${s.credit ? say.mustCredit : say.noCredit}`),
      '', say.categories,
      ...[...CATEGORIES].map(([id, c]) => `${id}: ${say === messages.ru ? c.ru : c.en}, ${number(x => x.category === id)}`),
    ])
  })

  server.registerTool('get_icon', {
    title: 'Get icon code',
    description: 'Code of one icon, ready to paste into a page: clean SVG, a React component or a CSS class.',
    inputSchema: z.object({ icon: z.string().describe('Icon id, for example solar/cart-large-bold'), format: about.format, size: about.size, color: about.color, color2: about.color2, stroke_width: about.stroke_width }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, ({ icon: id, format = 'svg', ...look }) => {
    const icon = findIcon(id)
    if (!icon) return reply(unknownIcons([id]), true)
    const { options, problem } = readLook(look)
    if (problem) return reply(problem, true)
    return reply([icon.id, writeIcon(icon, format, options), '', ...lookNotes([icon], look), ...rights([icon])])
  })

  server.registerTool('save_icons', {
    title: 'Save icons to the project',
    description: 'Write icons as files into the user\'s project, with a licence file next to them. Existing files stay as they are unless overwrite is true. react and react-ts give one component per file, css puts all classes into icons.css.',
    inputSchema: z.object({
      icons: z.array(z.string()).describe('Icon ids'),
      folder: z.string().describe('Full path is best. A short path such as public/icons is counted from the project folder'),
      format: about.format, size: about.size, color: about.color, color2: about.color2, stroke_width: about.stroke_width,
      overwrite: z.boolean().optional().describe('Replace files that already exist. Ask the user first'),
    }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, ({ icons: ids, folder, format = 'svg', overwrite = false, ...look }) => {
    const { icons, problem } = readIcons(ids)
    if (problem) return reply([problem, say.notWritten], true)
    const { options, problem: badLook } = readLook(look)
    if (badLook) return reply([badLook, say.notWritten], true)
    try {
      const path = resolveFolder(folder, project)
      const names = fileNames(icons)
      const made = icons.map((icon, i) => ({ icon, name: names[i] }))
      const result = format === 'css'
        ? writeStyles(path, made.map(({ icon, name }) => ({ name: `icon-${name}`, content: writeIcon(icon, 'css', options, name) })), overwrite)
        : writeFiles(path, made.map(({ icon, name }) => ({ name: `${format === 'svg' ? name : componentName(name)}.${FORMATS[format]}`, content: writeIcon(icon, format, options, name) + '\n' })), overwrite)
      let licences
      try { licences = writeLicenses(path, [...new Set(icons.map(i => i.shape.set))]) } catch (error) { throw Object.assign(error, { written: result.written }) }
      return reply([
        !result.written.length ? say.nothingSaved(path) : result.file ? say.savedStyles(result.written.length, join(path, result.file)) : say.saved(result.written.length, path),
        result.written.join(', '), result.same.length && say.same(result.same), result.kept.length && say.kept(result.kept), licences && say.licenses(LICENSE_FILE), '',
        ...lookNotes(icons, look), ...rights(icons),
      ])
    } catch (error) {
      if (!(error instanceof SaveError)) throw error
      return reply([say.save[error.reason](error), error.written?.length ? say.writtenBefore(error.written) : say.notWritten], true)
    }
  })

  server.registerTool('preview_icons', {
    title: 'Show icons as a picture',
    description: 'A picture with numbered icons, to choose by eye. Give a query as in search_icons, or icons with exact ids; one id without a style shows all its styles. The picture is also saved as a file: if the user cannot see it in the chat, give them the path or open it.',
    inputSchema: z.object({
      query: z.string().optional(), icons: z.array(z.string()).optional().describe('Icon ids, up to 48'),
      set: about.set, style: about.style, category: about.category, page: about.page, color: about.color, color2: about.color2, stroke_width: about.stroke_width,
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ icons: ids, color, color2, stroke_width, ...input }) => {
    const { options, problem } = readLook({ color, color2, stroke_width })
    if (problem) return reply(problem, true)
    let list, title, notes = []
    if (ids?.length) {
      const read = readIcons(ids, 48, input.style)
      if (read.problem) return reply(read.problem, true)
      list = read.icons
      if (list.length === 1 && !list[0].chosen && list[0].shape.styles.length > 1) list = list[0].shape.styles.map(style => ({ shape: list[0].shape, style, id: iconId(list[0].shape, style), chosen: true }))
    } else {
      const result = lookUp(input)
      if (result.problem) return reply(result.problem, result.failed)
      list = result.page.map(f => ({ shape: f.shape, ...pickStyle(f.shape, result.style) }))
      title = result.title; notes = [...result.notes, result.more && say.nextPage(result.more)]
    }
    const oneShape = list.length > 1 && list.every(i => i.shape === list[0].shape)
    const { small, large } = await drawSheet(list.map(icon => ({ icon, label: oneShape ? icon.style : icon.shape.name, note: oneShape ? icon.shape.name : icon.chosen ? `${icon.shape.set}, ${icon.style}` : icon.shape.set })), options)
    const path = keepPreview(large)
    return reply([
      title, say.onPicture, list.map((icon, i) => `${i + 1} ${icon.chosen ? icon.id : `${icon.shape.set}/${icon.shape.name}`}`).join(', '),
      ...notes, ...lookNotes(list, { color, color2, stroke_width }), path && say.picture(path),
    ], false, small)
  })

  /** The search behind search_icons and preview_icons: one page of results and everything that has to be said about it. */
  function lookUp({ query = '', set, style, category, page = 1 }) {
    speak(query)
    const id = category?.trim().toLowerCase()
    const known = id && (CATEGORIES.has(id) ? id : [...CATEGORIES].find(([, c]) => [c.ru, c.en].some(n => n.toLowerCase() === id))?.[0])
    if (id && !known) return { problem: say.noCategory(category), failed: true }
    if (!/[a-zа-яё0-9]/i.test(query) && !known) {
      if (query.trim()) return { problem: [say.nothing(query.trim().slice(0, 60)), say.tryOther] }
      if (!set && !style) return { problem: say.emptyQuery, failed: true }
    }
    const shown = query.trim().replace(/\s+/g, ' ').slice(0, 60)
    const result = search(query, { set, style, category: known })
    if (result.read.length) speak(result.read[0].as)
    const { found } = result
    if (result.general && !result.set && !result.styles && !known) return { problem: say.tooGeneral(ICONS), failed: true }
    if (!found.length) {
      const free = set || style || known ? search(query).found.length : 0
      if (free) return { problem: [say.nothing(shown), say.withoutFilter(free, [set && `set=${set}`, style && `style=${style}`, known && `category=${known}`].filter(Boolean).join(', '))] }
      const near = [...new Set(result.unknown.flatMap(w => similar(w)))].slice(0, 5)
      return { problem: [say.nothing(shown), near.length && say.similar(near), say.tryOther] }
    }
    const pages = Math.ceil(found.length / PAGE)
    if (page > pages) return { problem: say.noPage(pages), failed: true }
    const from = (page - 1) * PAGE + 1, to = Math.min(page * PAGE, found.length)
    return {
      found, page: found.slice(from - 1, to), more: page < pages ? page + 1 : 0, style: result.styles,
      title: say.found(shown || known && CATEGORIES.get(known)[say === messages.ru ? 'ru' : 'en'], found.length, from, to),
      notes: [...result.read.map(r => say.readAs(r.word, r.as)), result.unknown.length && say.unknown(result.unknown), result.partly && say.partly, result.colors && say.colors],
    }
  }

  function readIcons(ids, most = MOST, style) {
    const names = [...new Set(ids.map(i => i.trim()).filter(Boolean))]
    if (!names.length) return { problem: say.noIcons }
    if (names.length > most) return { problem: say.tooMany(most) }
    const found = names.map(name => findIcon(name, style))
    const missing = names.filter((_, i) => !found[i])
    return missing.length ? { problem: unknownIcons(missing) } : { icons: [...new Map(found.map(i => [i.id, i])).values()] }
  }

  function unknownIcons(ids) {
    const near = [...new Set(ids.flatMap(id => closestIcons(id)))].slice(0, 8)
    return [say.noIcon(ids), near.length ? say.closest(near) : say.tryOther].join(' ')
  }

  function readLook({ size, color, color2, stroke_width: strokeWidth }) {
    const options = { size, strokeWidth }
    for (const [name, value] of Object.entries({ color, color2 })) {
      if (!value?.trim()) continue
      options[name] = readColor(value)
      if (!options[name]) return { problem: say.badColor(value.slice(0, 40)) }
    }
    return { options }
  }

  const lookNotes = (icons, { color, color2, stroke_width }) => [
    (color || color2) && icons.some(isColorful) && say.ownColors,
    color2 && !icons.some(isTwoTone) && !icons.every(isColorful) && say.oneTone,
    stroke_width && !icons.some(i => isStroked(iconTree(i))) && say.noStroke,
  ]

  function rights(icons) {
    const sets = [...new Set(icons.map(i => i.shape.set))], free = sets.filter(s => !SETS[s].credit)
    const brands = icons.filter(i => isLogo(i.shape)).map(i => i.shape.name)
    return [brands.length && say.brand([...new Set(brands)]), free.length && say.mit(free.map(s => SETS[s].title)), sets.includes('solar') && say.credit(SETS.solar.credit)]
  }

  return server
}

const reply = (lines, isError = false, png) => ({
  content: [{ type: 'text', text: [lines].flat().filter(l => l || l === '').join('\n').trim() }, ...(png ? [{ type: 'image', data: png.toString('base64'), mimeType: 'image/png' }] : [])],
  ...(isError && { isError }),
})

const pickStyle = (shape, styles) => {
  const style = styles?.find(s => shape.styles.includes(s))
  return { style: style ?? shape.styles[0], id: iconId(shape, style ?? shape.styles[0]), chosen: Boolean(style) && style !== shape.styles[0] }
}
const nameWithStyle = (shape, styles) => { const { style, chosen } = pickStyle(shape, styles); return chosen ? `${shape.name}-${style}` : shape.name }

/** File names without the set. If two sets give the same name, the set is added. */
function fileNames(icons) {
  const names = icons.map(plainName)
  return names.map((name, i) => names.indexOf(name) !== names.lastIndexOf(name) ? `${name}-${icons[i].shape.set}` : name)
}
