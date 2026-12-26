// A story: the articles, from one newsroom or several, that are about the same event. The page
// lists stories, not articles, so an event ten newsrooms covered is one row with ten links, and
// how widely it was covered is plain to see.
//
// Articles are matched on their headlines alone, by the words they share. That is deliberately
// cautious: two headlines join only when they share several words and the words they share are
// uncommon ones (a name, a place), so two stories are rarely taken for one, and the cost is that
// two reports of one event worded differently stay apart. Nothing here reads an article.
//
// This file says which headlines are alike and what a story is; shared/utils/storyPlan.ts files
// the articles into stories as they arrive.
import type { Article } from './articles'
import type { SectionId } from './sections'
import { SECTION_IDS } from './sections'
import { isOfficial } from './sources'

export interface Story {
  /** Short, and the story's for good: made from its first article's address when the story is
   *  first filed (shared/utils/storyPlan.ts), and what `/story/<id>` is found by. */
  id: string
  /** The newest article's time: when the story last moved. */
  at: number
  /** The lead first (the newest report by a newsroom), then the other reports newest first,
   *  then official statements. */
  articles: Article[]
  /** Every section an article of it is in, in the sections' own order. */
  sections: SectionId[]
  /** How many newsrooms reported it independently. Two that ran the same headline ran the same
   *  wire copy and count once; an institution's own statement is not coverage and counts for
   *  nothing. */
  coverage: number
}

export interface StoriesResponse {
  /** Newest first. */
  stories: Story[]
  /** What to ask for the stories after these (`?before=`); null when these are the last. */
  more: string | null
  /** The stories several newsrooms carry, among those that moved in the last day: the most
   *  covered first, and the newer of two covered alike. That is the whole ranking; nothing a
   *  reader does feeds into it. */
  covered: Story[]
  /** When the answer was put together: what ages on the page are counted from at first. */
  now: number
  /** The oldest reading among the feeds behind this answer; null before any feed was read. */
  oldestRead: number | null
  feeds: {
    total: number
    /** Read at least once. */
    read: number
    /** Whose last reading failed. */
    failing: number
  }
}

export interface StoryResponse {
  story: Story
  now: number
}

/** What a story's id looks like: all a route or an endpoint accepts as one. */
export const STORY_ID = /^[0-9a-z]{1,16}$/

// Words too common in a headline to say what it is about.
const STOP = new Set(`a about after again against all also amid an and are as at be been before being but by can could
  did do does for from had has have he her here his how if in into is it its just may more most much new no not now of
  off on one or our out over own say says said she should so some still than that the their them then there these
  they this those to too up us was we were what when where which while who why will with would you your
  day week year years time first last latest live update updates watch video news report reports
  amid over under back make makes made get gets take takes set call calls called want wants go goes going`.split(/\s+/))

/** The words of a headline that can tell one story from another: lower case, without
 *  punctuation, possessives, common words, or a plural's `s`. Each once. */
export function headlineWords(headline: string): string[] {
  const words = new Set<string>()
  const text = headline.toLowerCase().replace(/[’‘`]/g, '\'').replace(/'s\b/g, '')
  for (const raw of text.split(/[^\p{L}\p{N}]+/u)) {
    if (raw.length < 2 || STOP.has(raw)) continue
    // "strikes" and "strike" are one word; "us", "gas" and "press" are left alone.
    const word = raw.length > 3 && raw.endsWith('s') && !raw.endsWith('ss') ? raw.slice(0, -1) : raw
    if (!STOP.has(word)) words.add(word)
  }
  return [...words]
}

/** A headline reduced to what makes two copies of it the same: the same wire story run by two
 *  newsrooms differs, if at all, in case and punctuation. */
export function headlineKey(headline: string): string {
  return headline.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/** Articles further apart than this are never one story: the same words a week later are the
 *  next event. */
const MAX_GAP_MS = 48 * 60 * 60_000
/** How much of the shorter headline (its words weighted, rare words heavier) must be in the
 *  longer one. Measured against the shorter because a desk that writes long headlines and one
 *  that writes short ones still report the same event. */
const MIN_CONTAINED = 0.6
/** How much of both headlines together must be common to them: what keeps three words of a
 *  short headline from joining any long one that happens to hold them. */
const MIN_COMMON = 0.25
/** And never on fewer shared words than this. */
const MIN_SHARED = 3
/** On exactly that many, more must be common: three words is "Premier League teams". */
const MIN_COMMON_AT_FEWEST = 0.4

interface Entry {
  article: Article
  words: string[]
  weight: number
}

/** A short id from a string (the djb2 hash, twice over two seeds, in base 36). */
function shortId(text: string): string {
  let a = 5381
  let b = 52711
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = (a * 33) ^ c
    b = (b * 33) ^ c
  }
  return ((a >>> 0) * 4096 + ((b >>> 0) % 4096)).toString(36)
}

/** How many newsrooms reported a story independently (see `Story.coverage`). */
export function coverageOf(articles: readonly Article[]): number {
  const reports = articles.filter(a => !isOfficial(a.source))
  // Sources joined by a headline they share: each group is one report.
  const group = new Map<string, string>()
  const find = (source: string): string => {
    const parent = group.get(source) ?? source
    if (parent === source) return source
    const root = find(parent)
    group.set(source, root)
    return root
  }
  const byHeadline = new Map<string, string>()
  for (const article of reports) {
    if (!group.has(article.source)) group.set(article.source, article.source)
    const key = headlineKey(article.headline)
    const other = byHeadline.get(key)
    if (other === undefined) byHeadline.set(key, article.source)
    else group.set(find(article.source), find(other))
  }
  return new Set([...group.keys()].map(find)).size
}

/** How many sources a row in a list names under its lead before the rest are only counted. */
const ROW_SOURCES = 5

export interface RowReports {
  /** What stands under the lead, in the story's own order. */
  shown: Article[]
  /** Sources with nothing in the row. */
  moreSources: number
  /** Whether the row leaves any article out. */
  cut: boolean
}

/** What a row in a list shows under a story's lead: the newest headline of each other source,
 *  up to a limit. The whole of it is on the story's page. Nothing is left out where saying so
 *  would take the line that it would have had. */
export function rowReports(story: Pick<Story, 'articles'>): RowReports {
  const [lead, ...others] = story.articles
  const seen = new Set([lead?.source])
  const firsts = others.filter(a => !seen.has(a.source) && seen.add(a.source))
  const shown = firsts.length > ROW_SOURCES + 1 ? firsts.slice(0, ROW_SOURCES) : firsts
  if (others.length - shown.length <= 1) return { shown: others, moreSources: 0, cut: false }
  return { shown, moreSources: firsts.length - shown.length, cut: true }
}

const newestFirst = (a: Article, b: Article) => b.at - a.at || a.url.localeCompare(b.url)

/** The id for a story being filed for the first time: from its oldest article's address. */
export function newStoryId(articles: readonly Article[]): string {
  const newest = [...articles].sort(newestFirst)
  return shortId(newest[newest.length - 1]!.url)
}

/** A story of these articles (at least one), under this id. */
export function storyOf(id: string, articles: readonly Article[]): Story {
  const newest = [...articles].sort(newestFirst)
  return {
    id,
    at: newest[0]!.at,
    articles: [...newest.filter(a => !isOfficial(a.source)), ...newest.filter(a => isOfficial(a.source))],
    sections: SECTION_IDS.filter(id => articles.some(a => a.sections.includes(id))),
    coverage: coverageOf(articles)
  }
}

/**
 * Every two of these articles whose headlines are alike enough (the limits above) to be reports
 * of one event, as the articles themselves, the earlier first. A word's weight falls with how
 * many of these headlines use it, so the president's name links nothing by itself while a town's
 * name nearly does.
 */
export function alikePairs(articles: readonly Article[]): [Article, Article][] {
  const entries: Entry[] = [...articles]
    .sort((a, b) => a.at - b.at || a.url.localeCompare(b.url))
    .map(article => ({ article, words: headlineWords(article.headline), weight: 0 }))

  const uses = new Map<string, number>()
  for (const entry of entries) {
    for (const word of entry.words) uses.set(word, (uses.get(word) ?? 0) + 1)
  }
  const weights = new Map<string, number>()
  for (const [word, count] of uses) weights.set(word, Math.log(1 + entries.length / count))
  for (const entry of entries) entry.weight = entry.words.reduce((sum, word) => sum + weights.get(word)!, 0)

  const pairs: [Article, Article][] = []
  /** The entries that use a word: the only ones a later entry needs comparing with. */
  const index = new Map<string, number[]>()

  entries.forEach((entry, i) => {
    // The weight shared with each earlier entry that shares any word, and the count.
    const shared = new Map<number, [weight: number, count: number]>()
    for (const word of entry.words) {
      const weight = weights.get(word)!
      for (const j of index.get(word) ?? []) {
        const have = shared.get(j)
        if (have) {
          have[0] += weight
          have[1]++
        }
        else {
          shared.set(j, [weight, 1])
        }
      }
    }

    for (const [j, [weight, count]] of shared) {
      const other = entries[j]!
      if (count < MIN_SHARED || entry.article.at - other.article.at > MAX_GAP_MS) continue
      const common = weight / (entry.weight + other.weight - weight)
      if (common < (count === MIN_SHARED ? MIN_COMMON_AT_FEWEST : MIN_COMMON)) continue
      if (weight / Math.min(entry.weight, other.weight) >= MIN_CONTAINED) pairs.push([other.article, entry.article])
    }

    for (const word of entry.words) {
      const list = index.get(word)
      if (list) list.push(i)
      else index.set(word, [i])
    }
  })
  return pairs
}

/** Items in sets that are joined two at a time; `sets()` is what has been joined so far. */
export function joiner<T>(items: readonly T[]): { join: (a: T, b: T) => void, sets: () => T[][] } {
  const parent = new Map<T, T>(items.map(item => [item, item]))
  const root = (item: T): T => {
    let at = item
    while (parent.get(at) !== at) at = parent.get(at)!
    // Everything on the way now points straight at the root.
    while (parent.get(item) !== at) {
      const next = parent.get(item)!
      parent.set(item, at)
      item = next
    }
    return at
  }
  return {
    join: (a, b) => {
      parent.set(root(a), root(b))
    },
    sets: () => {
      const sets = new Map<T, T[]>()
      for (const item of items) {
        const members = sets.get(root(item))
        if (members) members.push(item)
        else sets.set(root(item), [item])
      }
      return [...sets.values()]
    }
  }
}

/** Under this, an age is drawn as fresh. */
const FRESH_MS = 15 * 60_000
/** Past this, as old. */
const OLD_MS = 24 * 60 * 60_000

/** Whether an age stands out from the rest: `fresh` in its first quarter of an hour, `old`
 *  past a day, and nothing in between. Like the age itself (the layer's `formatAge`), the same
 *  on the server and in the browser. */
export function ageTone(at: number, now: number): 'fresh' | 'old' | undefined {
  const age = now - at
  if (age < FRESH_MS) return 'fresh'
  if (age >= OLD_MS) return 'old'
  return undefined
}

/** How far back "gaining" looks. */
export const GAINED_WINDOW_MS = 60 * 60_000
/** A story is said to be gaining from this many newsrooms on. */
export const GAINED_MIN = 3

/** How many newsrooms took a story up in the last hour: its coverage now, less what it was an
 *  hour ago. Counted as coverage is, so two that ran the same wire copy are one. It is a count
 *  of the publishers' own times and nothing else: no reader's doing is in it. */
export function gainedCoverage(articles: readonly Article[], now: number): number {
  return coverageOf(articles) - coverageOf(articles.filter(a => now - a.at >= GAINED_WINDOW_MS))
}

/** How many of these times fall in each of `bins` equal spans from `from` to `to`, the earliest
 *  span first: when a story's reports came. A time outside the range goes in the nearest span. */
export function timeline(times: readonly number[], from: number, to: number, bins: number): number[] {
  const counts = Array.from({ length: bins }, () => 0)
  const span = to - from
  for (const at of times) {
    const i = span > 0 ? Math.floor(((at - from) / span) * bins) : bins - 1
    counts[Math.min(bins - 1, Math.max(0, i))]!++
  }
  return counts
}
