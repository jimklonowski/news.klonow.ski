// Reads a feed: RSS 2.0, RSS 1.0 (RDF) or Atom, as text, into its items' title, link, time, id
// and category labels. Nothing else in a feed is looked at.
//
// Written by hand, with patterns, because a Worker has no XML parser and this needs five fields
// of a format that is rarely well formed anyway. It does not validate: whatever it cannot read,
// it skips. What comes out is still a stranger's text; shared/utils/articles.ts checks it before
// anything is shown.

export interface FeedEntry {
  /** Plain text: markup and entities resolved, but not yet trimmed to a line. */
  title: string
  link: string
  /** Epoch milliseconds; null when the item has no date that can be read. */
  at: number | null
  /** The feed's own id for the item (`guid`, `id`); the link when it has none. */
  id: string
  categories: string[]
}

/** Feeds are cut off here: no feed read today comes near it, and a pattern over a body of any
 *  size is time a Worker is billed for. */
export const MAX_FEED_CHARS = 2_000_000
const MAX_ENTRIES = 150

// The entities a headline turns up with. XML defines the first five; the rest are HTML's, which
// feeds use anyway. One not listed stays as written.
const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', sbquo: '‚', bdquo: '„',
  ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·',
  laquo: '«', raquo: '»', deg: '°', pound: '£', euro: '€', yen: '¥', cent: '¢',
  copy: '©', reg: '®', trade: '™', times: '×', frac12: '½',
  eacute: 'é', egrave: 'è', aacute: 'á', agrave: 'à', iacute: 'í', oacute: 'ó', uacute: 'ú',
  ntilde: 'ñ', ccedil: 'ç', uuml: 'ü', ouml: 'ö', auml: 'ä', szlig: 'ß'
}

function codePoint(code: number, fallback: string): string {
  // Control characters and anything outside Unicode stay as written.
  if (!Number.isInteger(code) || code < 0x20 || code > 0x10FFFF || (code >= 0xD800 && code <= 0xDFFF)) return fallback
  return String.fromCodePoint(code)
}

/** One pass of entity decoding: `&amp;` becomes `&`, `&#8217;` a right quote. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z][a-z0-9]{1,10});/gi, (whole, body: string) => {
    if (body[0] !== '#') return NAMED[body] ?? NAMED[body.toLowerCase()] ?? whole
    const hex = body[1] === 'x' || body[1] === 'X'
    return codePoint(Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10), whole)
  })
}

/** An element's content as text: a CDATA section taken as written, anything else decoded. */
function content(raw: string): string {
  const cdata = raw.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)
  return cdata ? cdata[1]! : decodeEntities(raw)
}

/** A title as plain text. Titles are often HTML that was escaped again for the feed
 *  (`&amp;#8217;`, `&lt;em&gt;`), so a second pass of decoding follows the first, and then any
 *  tags go. `<` only opens a tag before a letter or a slash, so "5 < 6" is left alone. */
function plainText(raw: string): string {
  return decodeEntities(content(raw)).replace(/<\/?[a-z][^<>]*>/gi, '')
}

/** The content of the first `<name>` element in `block`. `name` may carry a prefix (`dc:date`);
 *  the element may carry attributes. */
function element(block: string, name: string): string | null {
  const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}\\s*>`, 'i'))
  return match ? match[1]! : null
}

function attribute(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))
  return match ? decodeEntities(match[1] ?? match[2] ?? '') : null
}

/** The page an item is about. RSS: the text of `<link>`. Atom: the `href` of the `<link>` that
 *  is the item itself (`rel="alternate"`, or no `rel`), not its comments or its enclosure. */
function linkOf(block: string): string {
  const text = element(block, 'link')
  if (text?.trim()) return content(text).trim()
  for (const [tag] of block.matchAll(/<link\s[^>]*>/gi)) {
    const rel = attribute(tag, 'rel')
    if (rel && rel !== 'alternate') continue
    const href = attribute(tag, 'href')
    if (href) return href.trim()
  }
  // A guid is the page's address unless it says otherwise.
  const guid = block.match(/<guid(\s[^>]*)?>([\s\S]*?)<\/guid\s*>/i)
  if (guid && !/isPermaLink\s*=\s*["']false["']/i.test(guid[1] ?? '')) return content(guid[2]!).trim()
  return ''
}

function timeOf(block: string): number | null {
  // `published` before `updated`: when it ran, not when a typo was fixed.
  for (const name of ['pubDate', 'published', 'dc:date', 'updated']) {
    const text = element(block, name)
    if (!text) continue
    const at = Date.parse(content(text).trim())
    if (Number.isFinite(at)) return at
  }
  return null
}

function categoriesOf(block: string): string[] {
  const labels: string[] = []
  for (const [tag, , inner] of block.matchAll(/<(category|dc:subject)(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/\1\s*>)/gi)) {
    const label = (inner === undefined ? attribute(tag, 'term') ?? '' : plainText(inner)).replace(/\s+/g, ' ').trim()
    if (label) labels.push(label)
  }
  return labels
}

/** The feed's items, in the feed's order. An item with no title or no link is left out. */
export function parseFeed(xml: string): FeedEntry[] {
  const entries: FeedEntry[] = []
  const body = xml.length > MAX_FEED_CHARS ? xml.slice(0, MAX_FEED_CHARS) : xml
  for (const [, , block] of body.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1\s*>/gi)) {
    const rawTitle = element(block!, 'title')
    const title = rawTitle === null ? '' : plainText(rawTitle)
    const link = linkOf(block!)
    if (!title.trim() || !link) continue
    const rawId = element(block!, 'guid') ?? element(block!, 'id')
    entries.push({
      title,
      link,
      at: timeOf(block!),
      id: (rawId === null ? '' : content(rawId).trim()) || link,
      categories: categoriesOf(block!)
    })
    if (entries.length >= MAX_ENTRIES) break
  }
  return entries
}
