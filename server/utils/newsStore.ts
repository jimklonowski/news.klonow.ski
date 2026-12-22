// The store: the three tables of server/database/migrations, read and written. Everything that
// knows a table's or a column's name is in this file.
//
// Rows are written many at a time, as one JSON text that SQLite unpacks (`json_each`): a
// statement takes a hundred values at most, and a reading of the feeds can bring thousands.
import type { Article } from '#shared/utils/articles'
import type { SectionId } from '#shared/utils/sections'
import { isSectionId } from '#shared/utils/sections'
import { sourceFor } from '#shared/utils/sources'
import type { Story } from '#shared/utils/stories'
import { storyOf } from '#shared/utils/stories'
import type { FiledArticle, StoryPlan } from '#shared/utils/storyPlan'
import type { Validators } from './feedReader'

export interface FeedState {
  /** When the feed was last asked, whatever came of it. */
  readAt: number
  /** When it last answered; null until it has. */
  okAt: number | null
  /** How many readings in a row have failed; 0 after one that worked. */
  failures: number
  validators: Validators
}

/** Rows per statement. A row is a few hundred characters, and a value may hold two million. */
const ROWS = 250

function chunks<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** `['world', 'us']` as the tables keep it: `,world,us,`; and `,` for none. */
const packSections = (sections: readonly string[]) => `,${sections.map(id => `${id},`).join('')}`
const unpackSections = (text: string): SectionId[] => text.split(',').filter(isSectionId)

interface ArticleRow {
  url: string
  source: string
  headline: string
  at: number
  sections: string
  story_id: string
}

const ARTICLE_COLUMNS = 'a.url, a.source, a.headline, a.at, a.sections, a.story_id'

function toFiled(row: ArticleRow): FiledArticle {
  return { url: row.url, source: row.source, headline: row.headline, at: row.at, sections: unpackSections(row.sections), storyId: row.story_id }
}

function toArticle(row: ArticleRow): Article {
  return { url: row.url, source: row.source, headline: row.headline, at: row.at, sections: unpackSections(row.sections) }
}

/** A story of these rows, without the ones from a source that has left the list: a publisher
 *  taken out (its terms, its wish) is not shown from that moment, though its rows stay until
 *  the next housekeeping (`forget`). Null when nothing is left. */
function shownStory(id: string, rows: readonly ArticleRow[]): Story | null {
  const listed = rows.filter(row => sourceFor(row.source))
  return listed.length ? storyOf(id, listed.map(toArticle)) : null
}

// ── The feeds ──────────────────────────────────────────────────────────────────────────────

/** Every feed that has been asked, by address. */
export async function readFeedStates(db: D1Database): Promise<Map<string, FeedState>> {
  const { results } = await db.prepare('SELECT url, read_at, ok_at, failures, etag, last_modified FROM feeds')
    .all<{ url: string, read_at: number, ok_at: number | null, failures: number, etag: string | null, last_modified: string | null }>()
  return new Map(results.map((row) => {
    const validators: Validators = {}
    if (row.etag) validators.etag = row.etag
    if (row.last_modified) validators.lastModified = row.last_modified
    return [row.url, { readAt: row.read_at, okAt: row.ok_at, failures: row.failures, validators }]
  }))
}

// ── Filing ─────────────────────────────────────────────────────────────────────────────────

/** Every article of every story that has one published since `since`: the stories a new
 *  article may still join. */
export async function openArticles(db: D1Database, since: number): Promise<FiledArticle[]> {
  const { results } = await db.prepare(`
    SELECT ${ARTICLE_COLUMNS} FROM articles a
    WHERE a.story_id IN (SELECT story_id FROM articles WHERE at >= ?1)
  `).bind(since).all<ArticleRow>()
  return results.map(toFiled)
}

/** Which of these addresses are articles the store has. */
export async function storedUrls(db: D1Database, urls: readonly string[]): Promise<Set<string>> {
  const found = new Set<string>()
  for (const some of chunks(urls, ROWS)) {
    const { results } = await db.prepare('SELECT url FROM articles WHERE url IN (SELECT value FROM json_each(?1))')
      .bind(JSON.stringify(some)).all<{ url: string }>()
    for (const row of results) found.add(row.url)
  }
  return found
}

// `WHERE true` is SQLite's own advice: without it, `ON` after a SELECT's source reads as a join.
const SAVE_STORIES = `
  INSERT INTO stories (id, first_at, last_at, coverage, articles, sections, merged_into)
  SELECT value ->> 'id', value ->> 'firstAt', value ->> 'lastAt', value ->> 'coverage', value ->> 'articles', value ->> 'sections', NULL
  FROM json_each(?1) WHERE true
  ON CONFLICT (id) DO UPDATE SET first_at = excluded.first_at, last_at = excluded.last_at, coverage = excluded.coverage,
    articles = excluded.articles, sections = excluded.sections, merged_into = NULL`

const SAVE_ARTICLES = `
  INSERT INTO articles (url, source, headline, at, sections, story_id)
  SELECT value ->> 'url', value ->> 'source', value ->> 'headline', value ->> 'at', value ->> 'sections', value ->> 'storyId'
  FROM json_each(?1) WHERE true
  ON CONFLICT (url) DO UPDATE SET headline = excluded.headline, sections = excluded.sections, story_id = excluded.story_id`

const SAVE_FEEDS = `
  INSERT INTO feeds (url, read_at, ok_at, failures, etag, last_modified)
  SELECT value ->> 'url', value ->> 'readAt', value ->> 'okAt', value ->> 'failures', value ->> 'etag', value ->> 'lastModified'
  FROM json_each(?1) WHERE true
  ON CONFLICT (url) DO UPDATE SET read_at = excluded.read_at, ok_at = excluded.ok_at, failures = excluded.failures,
    etag = excluded.etag, last_modified = excluded.last_modified`

/**
 * Writes down one reading of the feeds: what was filed, and how each feed that was asked
 * answered. All of it or none of it (a batch is one transaction), so a feed is never marked as
 * read without its articles being kept.
 */
export async function saveReading(db: D1Database, plan: StoryPlan, feeds: ReadonlyMap<string, FeedState>): Promise<void> {
  const statements: D1PreparedStatement[] = []
  const stories = plan.stories.map(story => ({ ...story, sections: packSections(story.sections) }))
  for (const rows of chunks(stories, ROWS)) statements.push(db.prepare(SAVE_STORIES).bind(JSON.stringify(rows)))
  // A story that became part of another leads there, and so does every story that led to it.
  for (const { from, into } of plan.merged) {
    statements.push(db.prepare('UPDATE stories SET merged_into = ?2 WHERE id = ?1 OR merged_into = ?1').bind(from, into))
  }
  const articles = plan.articles.map(article => ({ ...article, sections: packSections(article.sections) }))
  for (const rows of chunks(articles, ROWS)) statements.push(db.prepare(SAVE_ARTICLES).bind(JSON.stringify(rows)))
  const states = [...feeds].map(([url, state]) => ({
    url, readAt: state.readAt, okAt: state.okAt, failures: state.failures, etag: state.validators.etag ?? null, lastModified: state.validators.lastModified ?? null
  }))
  if (states.length) statements.push(db.prepare(SAVE_FEEDS).bind(JSON.stringify(states)))
  if (statements.length) await db.batch(statements)
}

/**
 * Lets go of the stories that last moved before `before`, with their articles; of the feeds
 * that are no longer in the list; and of every article from a source that is no longer in it,
 * with the stories that leaves empty. How many stories went.
 *
 * A story that loses some of its articles this way keeps its stored counts until its next
 * article arrives. Nothing shown depends on them: a page works a story out from its articles.
 */
export async function forget(db: D1Database, before: number, feeds: readonly string[], sources: readonly string[]): Promise<number> {
  const results = await db.batch([
    db.prepare('DELETE FROM articles WHERE story_id IN (SELECT id FROM stories WHERE last_at < ?1)').bind(before),
    db.prepare('DELETE FROM stories WHERE last_at < ?1').bind(before),
    db.prepare('DELETE FROM feeds WHERE url NOT IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(feeds)),
    db.prepare('DELETE FROM articles WHERE source NOT IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(sources)),
    // A story that became part of another has no articles by design, and stays as its address.
    db.prepare('DELETE FROM stories WHERE merged_into IS NULL AND id NOT IN (SELECT story_id FROM articles)')
  ])
  return (results[1]?.meta.changes ?? 0) + (results[4]?.meta.changes ?? 0)
}

// ── Reading ────────────────────────────────────────────────────────────────────────────────

interface Listed {
  id: string
  /** Null for a story with nothing left to show (see `shownStory`). */
  story: Story | null
  /** As the store has them: what the lists are sorted and cut by. */
  lastAt: number
  coverage: number
}

/** The stories a `SELECT id FROM stories …` picks, each with its articles, in no order. */
async function storiesOf(db: D1Database, pick: string, binds: unknown[]): Promise<Listed[]> {
  const { results } = await db.prepare(`
    SELECT ${ARTICLE_COLUMNS}, s.last_at, s.coverage
    FROM articles a JOIN (${pick}) p ON p.id = a.story_id JOIN stories s ON s.id = a.story_id
  `).bind(...binds).all<ArticleRow & { last_at: number, coverage: number }>()

  const byStory = new Map<string, { rows: ArticleRow[], lastAt: number, coverage: number }>()
  for (const row of results) {
    const have = byStory.get(row.story_id)
    if (have) have.rows.push(row)
    else byStory.set(row.story_id, { rows: [row], lastAt: row.last_at, coverage: row.coverage })
  }
  return [...byStory].map(([id, { rows, lastAt, coverage }]) => ({ id, story: shownStory(id, rows), lastAt, coverage }))
}

/** Where a page of stories ends, as `?before=` takes it. */
const CURSOR = /^(\d{1,15})-([0-9a-z]{1,16})$/

export function isCursor(value: unknown): value is string {
  return typeof value === 'string' && CURSOR.test(value)
}

/** A page of stories, newest first: of one section or of all, from the top or from after
 *  `before` (a `more` from the page before). */
export async function latestStories(db: D1Database, options: { section?: SectionId, before?: string, limit: number }): Promise<{ stories: Story[], more: string | null }> {
  const where = ['merged_into IS NULL']
  const binds: unknown[] = []
  if (options.section) {
    binds.push(`%,${options.section},%`)
    where.push(`sections LIKE ?${binds.length}`)
  }
  const cursor = options.before ? CURSOR.exec(options.before) : null
  if (cursor) {
    binds.push(Number(cursor[1]), cursor[2])
    where.push(`(last_at, id) < (?${binds.length - 1}, ?${binds.length})`)
  }
  // One more than asked for, to know whether there is a next page.
  binds.push(options.limit + 1)
  const listed = await storiesOf(db, `SELECT id FROM stories WHERE ${where.join(' AND ')} ORDER BY last_at DESC, id DESC LIMIT ?${binds.length}`, binds)
  listed.sort((a, b) => b.lastAt - a.lastAt || (a.id < b.id ? 1 : -1))
  const page = listed.slice(0, options.limit)
  const last = page[page.length - 1]
  return {
    // The page ends where the store's page ends, whether or not its last story is shown.
    stories: page.flatMap(entry => entry.story ?? []),
    more: last && listed.length > options.limit ? `${last.lastAt}-${last.id}` : null
  }
}

/** The stories at least two newsrooms carry, among those that moved since `since`: the most
 *  covered first, and the newer of two covered alike. */
export async function coveredStories(db: D1Database, options: { section?: SectionId, since: number, limit: number }): Promise<Story[]> {
  const where = ['merged_into IS NULL', 'coverage >= 2', 'last_at >= ?1']
  const binds: unknown[] = [options.since]
  if (options.section) {
    binds.push(`%,${options.section},%`)
    where.push(`sections LIKE ?${binds.length}`)
  }
  binds.push(options.limit)
  const listed = await storiesOf(db, `SELECT id FROM stories WHERE ${where.join(' AND ')} ORDER BY coverage DESC, last_at DESC, id LIMIT ?${binds.length}`, binds)
  // Counted again from what is shown: the stored count may still hold a source that has left.
  return listed
    .flatMap(entry => entry.story ?? [])
    .filter(story => story.coverage >= 2)
    .sort((a, b) => b.coverage - a.coverage || b.at - a.at || (a.id < b.id ? -1 : 1))
}

/** The story with this id, or the one it became part of (its `id` then differs from the one
 *  asked for); null when there is none. */
export async function findStory(db: D1Database, id: string): Promise<Story | null> {
  let at = id
  // A merged story leads straight to where it went (saveReading keeps it so); the second look
  // is for a reading that lands between the two.
  for (let hop = 0; hop < 3; hop++) {
    const row = await db.prepare('SELECT merged_into FROM stories WHERE id = ?1').bind(at).first<{ merged_into: string | null }>()
    if (!row) return null
    if (!row.merged_into) break
    at = row.merged_into
  }
  const { results } = await db.prepare(`SELECT ${ARTICLE_COLUMNS} FROM articles a WHERE a.story_id = ?1`).bind(at).all<ArticleRow>()
  return shownStory(at, results)
}
