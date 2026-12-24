<h1 align="center">Zentiba Icons</h1>

<p align="center">14,263 open source icons in one place, and a search that understands plain words.</p>

<p align="center">
  <b><a href="catalog/README.md">See them all</a></b>
  &nbsp;·&nbsp;
  <b><a href="#find-them-right-in-the-editor">Find them right in the editor</a></b>
  &nbsp;·&nbsp;
  <a href="README.ru.md">По-русски</a>
</p>

<p align="center"><picture><source media="(max-width: 700px)" srcset="catalog/img/sets-phone.svg"><img src="catalog/img/sets.svg" width="774" alt="The same things drawn in four sets: Solar in seven styles, Vadivam, Pixelarticons in three styles and coloured stickers"></picture></p>

Four open sets are gathered here: [Solar](https://www.figma.com/community/file/1166831539721848736) by 480 Design, [Vadivam](https://github.com/praveenjuge/vadivam) by Praveen Juge, [Pixelarticons](https://github.com/halfmage/pixelarticons) by Gerrit Halfmann and [withicons](https://github.com/withevergrow/withicons) by Evergrow. They drew the icons, we only put them together and in order. Every icon is a separate `svg` file, 24 by 24, with nothing but the drawing inside. It takes the colour of the text around it, only the stickers keep their own.

## Take one by hand

Open [the catalogue](catalog/README.md), choose a section and find the icon you like. Under every picture there is a list with the same names, a name in it opens the file. The address is always the set, the style and the name:

```text
icons/solar/bold/heart.svg
```

Copy the code of the file into your page. The size is in `width` and `height`, the colour is `color` in CSS.

If black will do, there is nothing to download:

```html
<img src="https://cdn.jsdelivr.net/gh/millkivey/zentiba-icons@1/icons/solar/bold/heart.svg" width="24" height="24" alt="">
```

In the two-tone styles of Solar (`line-dual`, `line-duotone`, `bold-duotone`) the second layer is marked, so one rule gives it a colour of its own:

```css
svg [data-layer="2"] { color: #2f7cf6; opacity: 1 }
```

## Find them right in the editor

Write "show me carts" in the chat of your editor, and a picture comes back:

<p><picture><source media="(max-width: 700px)" srcset="catalog/img/search-phone.png"><img src="catalog/img/search.png" width="774" alt="Twelve carts and baskets from different sets, each with a number and a name"></picture></p>

Then "put number 3 in the header", and it is on the page. You can ask in English or in Russian, typos do no harm, and there is no need to know the exact name.

This is an MCP server, so any editor that understands MCP will do. You also need [Node](https://nodejs.org) 22 or newer.

The easiest way is to let the editor add it. Send it this:

```text
Add an MCP server called icons. This command starts it:
npx -y https://github.com/millkivey/zentiba-icons/releases/latest/download/zentiba-icons.tgz
```

Or write it into the settings yourself. In Cursor the file is `~/.cursor/mcp.json`, many others read `.mcp.json` in the folder of the project:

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

Restart the editor after that and ask, for example:

- Find a cart icon and show me what there is
- Put the second one in the header, 24 pixels
- Save the cart, the heart and the magnifier to `public/icons`
- Make them React components
- What icons are there about food?

An icon comes as `svg`, as a React component or as CSS, in any size and colour. Files that are already in the project are not replaced until you say so. Everything runs on your computer, without keys and accounts.

If the editor cannot find `npx`, install Node and restart the editor. If it does not know where to save the icons, give it the full path to the folder.

## Whose icons these are

All four sets may be used anywhere, in paid projects too.

| Set | Icons | Licence |
| --- | ---: | --- |
| Solar | 10,157 | CC BY 4.0 |
| Vadivam | 2,070 | MIT |
| Pixelarticons | 1,036 | MIT |
| withicons Sticker | 1,000 | MIT |

The licence of Solar requires naming its author. Put this line on your site, at the bottom of the page for example:

```text
Icons: based on Solar by 480 Design (https://www.figma.com/community/file/1166831539721848736), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), modified by icons-d2
```

The other three need no line on the page, their licence stays next to the files. Company logos belong to the companies.

The files come from [icons-d2](https://github.com/godwin159/icons-d2), where the four sets had been brought to one format. The full texts are in [LICENSE-ICONS.md](LICENSE-ICONS.md).

## Licence

The code is [MIT](LICENSE).
