# Publishers' marks

One SVG per source, named by the source's id in `shared/utils/sources.ts`, shown before the
source's name in the lists and on a story's page (`OutletMark.vue`). Each is one color, `currentColor`, so the page
draws it in the color of its own text. A source with no file here has an empty place.

To add one: put `<id>.svg` here, in `currentColor` only, and add the id to `MARKS` in
`shared/utils/sources.ts` (a test holds the two equal). A mark that is light shapes on a dark
block is drawn as the block with the shapes cut out of it, through a `<mask>` (white keeps,
black cuts). Take a drawing from a set whose
licence allows it, and say below where it is from.

The marks are the publishers' trademarks, shown to say whose report a headline is. The
licences below are for the drawings, and give no right to a mark itself.

| File | From | Licence of the drawing |
| --- | --- | --- |
| `ars` `cbc` `cbs` `dw` `nasa` `nbc` `nyt` `techcrunch` `un` `vox` `wapo` | [Simple Icons](https://github.com/simple-icons/simple-icons) | CC0 1.0 |
| `abc` `bbc` `espn` `fox` `pbs` | [Custom Brand Icons](https://github.com/elax46/custom-brand-icons) | MIT |
| `aljazeera` | [theSVG](https://github.com/glincker/thesvg): the emblem alone, without the name beside it, in one color | MIT |
| `wsj` | [theSVG](https://github.com/glincker/thesvg): the W, S and J of the full name, set together | MIT |
| `npr` | [selfh.st/icons](https://github.com/selfhst/icons) | CC BY 4.0 |
| `verge` | [Arcticons](https://github.com/Arcticons-Team/Arcticons), by Donnnno: the outline filled in | CC BY-SA 4.0 (this file is under the same licence) |

Those were taken through [Iconify](https://iconify.design) on 2026-12-24. These are from
[Wikimedia Commons](https://commons.wikimedia.org), taken on 2026-12-25, each made one color;
Commons gives every one as public domain (a logo of plain letters and shapes):

| File | From (the file's name on Commons) | What was done |
| --- | --- | --- |
| `france24` | `France 24 logo (2013).svg` | the letters and rings cut out of the block |
| `hill` | `The Hill (2020-01-15).svg` | the letters cut out of the block |
| `ecb` | `Logo European Central Bank.svg` | the stars and the euro sign cut out |
| `msnow` | `MS NOW logo.svg` | the emblem alone, without the name beside it; its stripes cut out |
| `wttw` | `WTTW logo.svg` | the name alone, without the PBS mark beside it |
| `axios` | `Axios logo (2020).svg` | whole |
| `nypost` | `New York Post.svg` | the N, Y and P of the full name, set together |
| `washtimes` | `The Washington Times (2019-10-31).svg` | the W and T of the full name, set together |

`wsj`, `nypost` and `washtimes` are initials set from the letters of the publisher's own name,
because no set has a short mark for them: the letter shapes are theirs, the arrangement is
this site's. Replace one with the publisher's own short mark if a drawing of it is found.
