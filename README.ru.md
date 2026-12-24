<h1 align="center">Zentiba Icons</h1>

<p align="center">14 263 открытые иконки в одном месте и поиск, который понимает обычные слова.</p>

<p align="center">
  <b><a href="catalog/README.md">Посмотреть все</a></b>
  &nbsp;·&nbsp;
  <b><a href="#искать-прямо-в-редакторе">Искать прямо в редакторе</a></b>
  &nbsp;·&nbsp;
  <a href="README.md">In English</a>
</p>

<p align="center"><picture><source media="(max-width: 700px)" srcset="catalog/img/sets-phone.svg"><img src="catalog/img/sets.svg" width="774" alt="Одни и те же предметы в четырёх наборах: Solar в семи стилях, Vadivam, Pixelarticons в трёх стилях и цветные наклейки"></picture></p>

Здесь собраны четыре открытых набора: [Solar](https://www.figma.com/community/file/1166831539721848736) от 480 Design, [Vadivam](https://github.com/praveenjuge/vadivam) от Praveen Juge, [Pixelarticons](https://github.com/halfmage/pixelarticons) от Gerrit Halfmann и [withicons](https://github.com/withevergrow/withicons) от Evergrow. Рисовали их авторы, мы только собрали всё вместе и навели порядок. Каждая иконка лежит отдельным файлом `svg` 24 на 24, и в нём нет ничего, кроме рисунка. Цвет она берёт у текста рядом, свои цвета есть только у наклеек.

## Взять вручную

Открой [каталог](catalog/README.md), выбери раздел и найди там иконку. Под каждой картинкой есть список с теми же именами, нажми на имя, и откроется файл. Адрес складывается из набора, стиля и имени:

```text
icons/solar/bold/heart.svg
```

Скопируй код из файла к себе на страницу. Размер меняется в `width` и `height`, цвет через `color` в CSS.

Если хватит чёрной, скачивать ничего не нужно:

```html
<img src="https://cdn.jsdelivr.net/gh/millkivey/zentiba-icons@1/icons/solar/bold/heart.svg" width="24" height="24" alt="">
```

В стилях Solar с двумя тонами (`line-dual`, `line-duotone`, `bold-duotone`) второй слой помечен, поэтому свой цвет ему даёт одна строка:

```css
svg [data-layer="2"] { color: #2f7cf6; opacity: 1 }
```

## Искать прямо в редакторе

Пишешь в чате редактора «покажи корзины», и приходит картинка:

<p><picture><source media="(max-width: 700px)" srcset="catalog/img/search-phone.png"><img src="catalog/img/search.png" width="774" alt="Двенадцать корзин и тележек из разных наборов, у каждой номер и имя"></picture></p>

Потом «поставь третью в шапку», и она уже на странице. Спрашивать можно по-русски и по-английски, опечатки не мешают, точное имя знать не надо.

Это MCP-сервер, он подойдёт к любому редактору, который понимает MCP. Ещё нужен [Node](https://nodejs.org) 22 или новее.

Проще всего попросить сам редактор. Отправь ему это:

```text
Добавь MCP-сервер icons. Он запускается этой командой:
npx -y https://github.com/millkivey/zentiba-icons/releases/latest/download/zentiba-icons.tgz
```

Или впиши его в настройки сам. У Cursor это файл `~/.cursor/mcp.json`, многие другие читают `.mcp.json` в папке проекта:

```json
{
  "mcpServers": {
    "icons": {
      "command": "npx",
      "args": ["-y", "https://github.com/millkivey/zentiba-icons/releases/latest/download/zentiba-icons.tgz"]
    }
  }
}
```

После этого перезапусти редактор и попроси, например:

- Найди иконку корзины и покажи варианты
- Вставь вторую в шапку, 24 пикселя
- Сохрани корзину, сердечко и лупу в `public/icons`
- Сделай их компонентами для React
- Какие есть иконки про еду?

Иконка приходит как `svg`, как компонент React или как CSS, любого размера и цвета. Файлы, которые уже лежат в проекте, без твоего слова не заменяются. Всё работает на твоём компьютере, без ключей и регистрации.

Если редактор не находит `npx`, поставь Node и перезапусти редактор. Если он не знает, куда сохранять иконки, напиши полный путь к папке.

## Чьи это иконки

Все четыре набора можно ставить куда угодно, на платные сайты тоже.

| Набор | Иконок | Лицензия |
| --- | ---: | --- |
| Solar | 10 157 | CC BY 4.0 |
| Vadivam | 2 070 | MIT |
| Pixelarticons | 1 036 | MIT |
| withicons Sticker | 1 000 | MIT |

Лицензия Solar требует назвать автора. Поставь эту строку на сайт, например внизу страницы:

```text
Icons: based on Solar by 480 Design (https://www.figma.com/community/file/1166831539721848736), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), modified by icons-d2
```

Остальным трём строка на странице не нужна, их лицензия лежит рядом с файлами. Логотипы компаний принадлежат самим компаниям.

Файлы взяты из [icons-d2](https://github.com/godwin159/icons-d2), там все четыре набора привели к одному виду. Полные тексты лицензий лежат в [LICENSE-ICONS.md](LICENSE-ICONS.md).

## Лицензия

Код под [MIT](LICENSE).
