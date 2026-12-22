// An article, as this app knows one: a headline, who published it, when, and where to read it.
// `toArticles` makes them from a feed's items, and is where a stranger's text is checked: a link
// must be http(s), a headline one short line of plain text. Opinion is left out here too.
import type { FeedEntry } from './feedXml'
import type { SectionId } from './sections'
import type { Feed } from './sources'
import { sourceName } from './sources'

export interface Article {
  /** The article's address on the publisher's site, without tracking parameters; always
   *  http(s). It is also what tells one article from another. */
  url: string
  /** A source's id (shared/utils/sources.ts). */
  source: string
  headline: string
  /** When it was published, in epoch milliseconds. */
  at: number
  /** The sections of the feeds it arrived in; none for an article only ever seen in a feed of
   *  every subject. */
  sections: SectionId[]
}

/** How far back the site goes. A feed's older items (many keep a year of them) are dropped. */
export const WINDOW_MS = 72 * 60 * 60_000
const MAX_HEADLINE = 240

/** One line of plain text, no longer than `max`. */
function line(value: string, max: number): string {
  // Control and invisible characters go; so does the picture some desks open a headline with (a
  // red dot for a live story, a basketball).
  const text = value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/^[\s\p{Extended_Pictographic}\p{M}]+/u, '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

/** The headline without the publisher's name tacked on its end ("… - BBC News"): the row names
 *  the source already. */
function withoutSource(headline: string, names: string[]): string {
  for (const name of names) {
    for (const dash of [' - ', ' | ', ' – ', ' — ']) {
      const tail = dash + name
      if (headline.length > tail.length && headline.toLowerCase().endsWith(tail.toLowerCase())) {
        return headline.slice(0, -tail.length).trimEnd()
      }
    }
  }
  return headline
}

// Parameters that say where a click came from, not which page is wanted.
const TRACKING = /^(utm_.+|at_.+|maca|ref|ref_src|cmpid|cmp|ftag|ocid|ncid|smid|src|source|traffic_source|ito|fbclid|gclid|mc_cid|mc_eid|xtor)$/i

/** The address a reader can safely be sent to, tidied so that the same page reached through two
 *  feeds is one address: no fragment, no tracking parameters. Null for anything not http(s). */
export function cleanUrl(value: string): string | null {
  let url: URL
  try {
    url = new URL(value.trim())
  }
  catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username || url.password) return null
  url.hash = ''
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING.test(key)) url.searchParams.delete(key)
  }
  return url.href
}

// The last five are not opinion, and not news either: a paper's advice column, its horoscope,
// and its shopping pages (the Wall Street Journal's "Buy Side").
const OPINION_PATH = /\/(opinions?|commentisfree|editorials?|op-?eds?|commentary|columnists?|columns?|letters|letters-to-the-editor|perspectives?|advice|dear-abby|horoscopes?|puzzles?|buyside)(\/|$)/i
const OPINION_LABEL = /^(opinions?|editorials?|op-?eds?|commentary|columns?|columnists?|letters( to the editor)?|perspectives?|first opinion)$/i
const OPINION_HEADLINE = /^(opinion|editorial|commentary|column|op-?ed|letters?( to the editor)?|perspective)\s*[:|]/i

/** Whether an item is opinion (or a column that is not news at all): by where it is filed, what
 *  the feed labels it, or how its headline opens. Only what a publisher marks as opinion is
 *  caught; analysis is kept. */
export function isOpinion(url: string, headline: string, categories: readonly string[]): boolean {
  let path = ''
  try {
    path = new URL(url).pathname
  }
  catch {
    // Not an address: it will be refused for that elsewhere.
  }
  return OPINION_PATH.test(path) || OPINION_HEADLINE.test(headline) || categories.some(c => OPINION_LABEL.test(c.trim()))
}

/**
 * A feed's items as articles: checked, opinion left out, nothing older than the window, newest
 * first, each address once.
 *
 * `known` is the feed's articles from the last reading, by address. An item with no date is
 * given the time it was first seen, and keeps it for as long as the feed carries it; a date in
 * the future is taken as now.
 */
export function toArticles(entries: readonly FeedEntry[], feed: Feed, now: number, known: ReadonlyMap<string, Article> = new Map()): Article[] {
  const names = [sourceName(feed.source), `${sourceName(feed.source)} News`]
  const seen = new Set<string>()
  const articles: Article[] = []
  for (const entry of entries) {
    const url = cleanUrl(entry.link)
    if (!url || seen.has(url)) continue
    const headline = withoutSource(line(entry.title, MAX_HEADLINE), names)
    if (!headline || isOpinion(url, headline, entry.categories)) continue
    const at = Math.min(entry.at ?? known.get(url)?.at ?? now, now)
    if (now - at > WINDOW_MS) continue
    seen.add(url)
    articles.push({ url, source: feed.source, headline, at, sections: feed.section ? [feed.section] : [] })
  }
  return articles.sort((a, b) => b.at - a.at)
}

/** Several feeds' articles as one list, each once: the same article often arrives in a
 *  publisher's "world" feed and its "top stories" one, and then belongs to both sections. A
 *  publisher's two pages under one headline (the story and its video, or one page at two
 *  addresses) are one article too: the newer. Newest first. */
export function mergeArticles(lists: readonly (readonly Article[])[]): Article[] {
  const all = lists.flat().sort((a, b) => b.at - a.at || a.url.localeCompare(b.url))
  const byUrl = new Map<string, Article>()
  const byHeadline = new Map<string, Article>()
  for (const article of all) {
    const headline = `${article.source}\n${article.headline.toLowerCase()}`
    const have = byUrl.get(article.url) ?? byHeadline.get(headline)
    if (!have) {
      const copy = { ...article, sections: [...article.sections] }
      byUrl.set(article.url, copy)
      byHeadline.set(headline, copy)
      continue
    }
    for (const section of article.sections) {
      if (!have.sections.includes(section)) have.sections.push(section)
    }
  }
  return [...new Set(byUrl.values())]
}
