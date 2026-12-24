// Everything the server says in words. It answers in the language of the query.

export function plural(n, [one, few, many]) {
  const a = n % 10, b = n % 100
  return `${n.toLocaleString('ru-RU')} ${a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many}`
}
const icons = n => plural(n, ['иконка', 'иконки', 'иконок'])
const files = n => plural(n, ['файл', 'файла', 'файлов'])
const count = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`

const ru = {
  found: (query, total, from, to) => `${query ? `«${query}»: ` : ''}${icons(total)}${total > to - from + 1 ? `, показаны ${from === 1 ? `первые ${to}` : `с ${from} по ${to}`}` : ''}`,
  readAs: (word, as) => `«${word}» прочитано как «${as}».`,
  unknown: words => `Таких слов нет: ${words.map(w => `«${w}»`).join(', ')}. Показано по остальным.`,
  partly: 'Всё вместе не нашлось, показано по части слов.',
  colors: 'Цвет в поиске не нужен, он задаётся параметром color.',
  narrow: words => `Можно уточнить: ${words.join(', ')}.`,
  nextPage: page => `Дальше: page=${page}.`,
  styles: (example, styles) => `У solar 7 стилей, обычный ${styles[0]}. Другой дописывается к имени: ${example} (${styles.slice(1).join(', ')}).`,
  nothing: query => `По запросу «${query}» ничего нет.`,
  similar: words => `Похожие слова: ${words.join(', ')}.`,
  tryOther: 'Попробуй слово пошире, например «фрукты» вместо «арбуз», на русском или английском. Разделы покажет list_categories.',
  withoutFilter: (total, filter) => `С условием ${filter} ничего нет, а без него ${icons(total)}.`,
  emptyQuery: 'Пустой запрос. Напиши, что нужно: «корзина», «сердечко», «cart». Разделы покажет list_categories.',
  tooGeneral: total => `Слишком широкий запрос, всего здесь ${icons(total)}. Напиши, что должно быть нарисовано: «корзина», «сердечко», «cart». Разделы покажет list_categories.`,
  noCategory: name => `Раздела «${name}» нет. Все разделы покажет list_categories.`,
  noPage: pages => `Такой страницы нет, всего страниц: ${pages}.`,

  sets: 'Наборы:', categories: 'Разделы (имя для category, название, сколько рисунков):',
  set: (shapes, styles) => `${plural(shapes, ['рисунок', 'рисунка', 'рисунков'])}, ${styles.length > 1 ? `стили ${styles.join(', ')}` : `стиль ${styles[0]}`}`,
  mustCredit: 'автора нужно указать', noCredit: 'указывать автора на сайте не нужно',
  total: n => `Всего ${icons(n)}.`,

  noIcon: ids => `Нет ${ids.length > 1 ? 'таких иконок' : 'такой иконки'}: ${ids.join(', ')}.`,
  closest: ids => `Похожие: ${ids.join(', ')}.`,
  badColor: value => `«${value}» не похоже на цвет. Подойдёт #1d1d1f, red, rgb(0 0 0 / 50%) или var(--accent).`,
  credit: line => `Solar под лицензией CC BY 4.0: на сайте или в README нужна строка про автора, лучше на видном месте, например внизу страницы. Скажи об этом человеку. Готовая строка:\n${line}`,
  mit: sets => `${sets.join(', ')}: лицензия MIT, указывать автора на сайте не нужно.`,
  brand: names => `${names.join(', ')}: ${names.length > 1 ? 'это товарные знаки компаний. Рисунки брать можно, но сами знаки принадлежат им, и у них' : 'это товарный знак компании. Рисунок брать можно, но сам знак принадлежит ей, и у неё'} бывают правила, как его показывать.`,
  ownColors: 'У набора sticker свои цвета, color на него не действует.',
  oneTone: 'color2 красит второй слой, он есть только у стилей line-duotone, line-dual и bold-duotone.',
  noStroke: 'stroke_width не подействовал: иконка залита, линий в ней нет.',

  saved: (n, folder) => `Записано ${files(n)} в ${folder}:`,
  savedStyles: (n, path) => `${plural(n, ['класс записан', 'класса записано', 'классов записано'])} в ${path}:`,
  nothingSaved: folder => `Новых файлов нет, в ${folder} ничего не изменилось.`,
  same: names => `Уже были точно такие же: ${names.join(', ')}.`,
  kept: names => `Под этими именами уже есть другие, они не тронуты: ${names.join(', ')}. Чтобы заменить, нужен overwrite=true.`,
  licenses: file => `Рядом лежит ${file}: в нём лицензии, его лучше не удалять.`,
  notWritten: 'Ничего не записано.',
  writtenBefore: names => `До этого успели записаться: ${names.join(', ')}.`,
  save: {
    empty: () => 'Не указана папка. Например: public/icons.',
    'no-project': () => 'Непонятно, где проект, поэтому нужен полный путь к папке, например C:\\site\\icons или /home/me/site/icons.',
    outside: ({ folder, project }) => `Папка ${folder} лежит вне проекта ${project}. Если туда и надо, дай полный путь.`,
    system: ({ folder }) => `В ${folder} иконки не пишутся: это системная или служебная папка. Выбери папку внутри проекта.`,
    network: ({ folder }) => `${folder} это сетевая папка, туда иконки не пишутся. Выбери папку на этом компьютере.`,
    access: ({ folder }) => `Нет прав на запись: ${folder}. Файл может быть открыт в другой программе или защищён от записи. Выбери другую папку.`,
    readonly: ({ folder }) => `Диск только для чтения: ${folder}. Выбери другую папку.`,
    space: ({ folder }) => `На диске кончилось место: ${folder}.`,
    'not-folder': ({ folder }) => `${folder}: на этом месте файл, а не папка. Выбери другую папку.`,
    taken: ({ folder }) => `${folder}: на этом месте папка с таким же именем.`,
    name: ({ folder }) => `Такой путь не подходит: ${folder}. Проверь имя папки и букву диска.`,
    busy: ({ folder }) => `Файл занят другой программой: ${folder}. Закрой его и повтори.`,
    other: ({ folder, code }) => `Не получилось записать ${folder}: ${code}.`,
  },

  onPicture: 'Номера на картинке:',
  picture: path => `Картинка: ${path}`,
  tooMany: n => `Слишком много иконок сразу, можно до ${n}.`,
  noIcons: 'Не указано ни одной иконки. Имена даст search_icons.',
}

const en = {
  found: (query, total, from, to) => `${query ? `"${query}": ` : ''}${count(total, 'icon')}${total > to - from + 1 ? `, showing ${from === 1 ? `the first ${to}` : `${from} to ${to}`}` : ''}`,
  readAs: (word, as) => `"${word}" was read as "${as}".`,
  unknown: words => `No such words: ${words.map(w => `"${w}"`).join(', ')}. Showing results for the rest.`,
  partly: 'Nothing matches all the words together, showing icons for some of them.',
  colors: 'Colours are not searched, set them with the color parameter.',
  narrow: words => `You can narrow it down: ${words.join(', ')}.`,
  nextPage: page => `More: page=${page}.`,
  styles: (example, styles) => `solar has 7 styles, the default is ${styles[0]}. Add another one to the name: ${example} (${styles.slice(1).join(', ')}).`,
  nothing: query => `Nothing for "${query}".`,
  similar: words => `Similar words: ${words.join(', ')}.`,
  tryOther: 'Try a broader word, for example "fruit" instead of "watermelon", in English or Russian. list_categories shows the categories.',
  withoutFilter: (total, filter) => `Nothing with ${filter}, but ${count(total, 'icon')} without it.`,
  emptyQuery: 'The query is empty. Say what you need: "cart", "heart", «корзина». list_categories shows the categories.',
  tooGeneral: total => `The query is too broad, there are ${count(total, 'icon')} here. Say what the icon should show: "cart", "heart", «корзина». list_categories shows the categories.`,
  noCategory: name => `There is no category "${name}". list_categories shows them all.`,
  noPage: pages => `No such page, there ${pages === 1 ? 'is 1 page' : `are ${pages} pages`}.`,

  sets: 'Sets:', categories: 'Categories (id for category, name, number of drawings):',
  set: (shapes, styles) => `${count(shapes, 'drawing')}, ${styles.length > 1 ? `styles ${styles.join(', ')}` : `style ${styles[0]}`}`,
  mustCredit: 'credit required', noCredit: 'no credit needed on the site',
  total: n => `${count(n, 'icon')} in total.`,

  noIcon: ids => `No such icon${ids.length > 1 ? 's' : ''}: ${ids.join(', ')}.`,
  closest: ids => `Similar: ${ids.join(', ')}.`,
  badColor: value => `"${value}" does not look like a colour. Use #1d1d1f, red, rgb(0 0 0 / 50%) or var(--accent).`,
  credit: line => `Solar is licensed under CC BY 4.0: the site or its README needs a credit line, best where people can see it, for example at the bottom of the page. Tell the user about it. Ready to paste:\n${line}`,
  mit: sets => `${sets.join(', ')}: MIT licence, no credit needed on the site.`,
  brand: names => `${names.join(', ')}: ${names.length > 1 ? 'company trademarks. The drawings are free to use, but the marks belong to their owners, who' : 'a company trademark. The drawing is free to use, but the mark belongs to its owner, who'} may have rules about showing it.`,
  ownColors: 'The sticker set has its own colours, color does not change it.',
  oneTone: 'color2 paints the second layer, which only line-duotone, line-dual and bold-duotone have.',
  noStroke: 'stroke_width had no effect: this icon is filled and has no lines.',

  saved: (n, folder) => `Saved ${count(n, 'file')} to ${folder}:`,
  savedStyles: (n, path) => `Saved ${n} ${n === 1 ? 'class' : 'classes'} to ${path}:`,
  nothingSaved: folder => `No new files, nothing changed in ${folder}.`,
  same: names => `Already there, the same: ${names.join(', ')}.`,
  kept: names => `Different ones with these names already exist and were left as is: ${names.join(', ')}. Use overwrite=true to replace them.`,
  licenses: file => `${file} next to them holds the licences, better keep it.`,
  notWritten: 'Nothing was written.',
  writtenBefore: names => `Written before that: ${names.join(', ')}.`,
  save: {
    empty: () => 'No folder given. For example: public/icons.',
    'no-project': () => 'The project folder is unknown, so a full path is needed, for example C:\\site\\icons or /home/me/site/icons.',
    outside: ({ folder, project }) => `${folder} is outside the project ${project}. If that is right, give the full path.`,
    system: ({ folder }) => `Icons are not saved to ${folder}: it is a system or service folder. Choose a folder inside the project.`,
    network: ({ folder }) => `${folder} is a network folder, icons are not saved there. Choose a folder on this computer.`,
    access: ({ folder }) => `No permission to write ${folder}. The file may be open in another program or read-only. Choose another folder.`,
    readonly: ({ folder }) => `The disk is read-only: ${folder}. Choose another folder.`,
    space: ({ folder }) => `The disk is full: ${folder}.`,
    'not-folder': ({ folder }) => `${folder} is a file, not a folder. Choose another folder.`,
    taken: ({ folder }) => `${folder}: there is a folder with this name.`,
    name: ({ folder }) => `This path does not work: ${folder}. Check the folder name and the drive letter.`,
    busy: ({ folder }) => `Another program is using the file: ${folder}. Close it and try again.`,
    other: ({ folder, code }) => `Could not write ${folder}: ${code}.`,
  },

  onPicture: 'Numbers in the picture:',
  picture: path => `Picture: ${path}`,
  tooMany: n => `Too many icons at once, the limit is ${n}.`,
  noIcons: 'No icons given. search_icons returns their names.',
}

export const messages = { ru, en }
