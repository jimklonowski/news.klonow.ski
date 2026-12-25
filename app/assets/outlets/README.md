# Publishers' marks

One SVG per source, named by the source's id in `shared/utils/sources.ts`, shown before the
source's name in the lists and on a story's page (`OutletMark.vue`). Each is one color, `currentColor`, so the page
draws it in the color of its own text. A source with no file here has an empty place.

To add one: put `<id>.svg` here, in `currentColor` only, and add the id to `MARKS` in
`shared/utils/sources.ts` (a test holds the two equal). Take a drawing from a set whose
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

All were taken through [Iconify](https://iconify.design) on 2026-12-24.
