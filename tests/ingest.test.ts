import { describe, expect, it, vi } from 'vitest'
import type { Feed } from '#shared/utils/sources'
import { readFeed } from '~~/server/utils/feedReader'
import { KEEP_MS, REFRESH_MS, dueFeeds, feedCounts, ingest, nextState, oldestRead, purge } from '~~/server/utils/ingest'
import type { FeedState } from '~~/server/utils/newsStore'
import { coveredStories, findStory, isCursor, latestStories, readFeedStates } from '~~/server/utils/newsStore'
import { testDb } from './_d1'

const NOW = Date.UTC(2026, 11, 22, 12)
const MINUTE = 60_000
const HOUR = 60 * MINUTE

const TOP: Feed = { source: 'npr', url: 'https://feeds.example/top' }
const WORLD: Feed = { source: 'bbc', url: 'https://feeds.example/world', section: 'world' }
const TECH: Feed = { source: 'ars', url: 'https://feeds.example/tech', section: 'tech' }
const FEEDS = [TOP, WORLD, TECH]

type Item = [title: string, path: string, at: number]
const rss = (items: Item[]) => `<rss version="2.0"><channel>${items.map(([title, path, at]) =>
  `<item><title>${title}</title><link>https://example.com/${path}</link><pubDate>${new Date(at).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`

const xml = (body: string, headers: Record<string, string> = {}) => new Response(body, { status: 200, headers: { 'content-type': 'application/rss+xml', ...headers } })

type Answer = () => Response | Promise<Response>
/** A fetcher that answers each feed address from `answers`, and records what it was asked. */
function fetcherFor(answers: Record<string, Answer>) {
  return vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const answer = answers[String(input)]
    if (!answer) throw new Error(`unexpected request: ${String(input)}`)
    return answer()
  })
}

const state = (over: Partial<FeedState> = {}): FeedState => ({ readAt: NOW, okAt: NOW, failures: 0, validators: {}, ...over })

// Unrelated headlines, so that a word's weight is judged against a day's worth of news.
const FILLER: Item[] = [
  'Central bank holds rates as inflation cools',
  'Wildfire forces thousands to evacuate coastal towns',
  'Parliament votes down the budget amendment',
  'Striker signs record transfer to Madrid club',
  'New telescope images reveal distant galaxy cluster',
  'Teachers union reaches tentative contract deal',
  'Flooding shuts the main rail line north of the city',
  'Chipmaker reports quarterly profit above forecasts',
  'Court blocks the merger of two grocery chains',
  'Vaccine trial shows promise against malaria',
  'Mayor proposes congestion charge for downtown',
  'Airline cancels hundreds of flights over pilot shortage'
].map((title, i) => [title, `filler-${i}`, NOW - 30 * HOUR])

describe('readFeed', () => {
  it('says who is asking, reads the items, and keeps the validators it is given', async () => {
    const fetcher = fetcherFor({ [WORLD.url]: () => xml(rss([['Storm closes the port', 'storm', NOW]]), { 'etag': '"v1"', 'last-modified': 'Tue, 22 Dec 2026 11:00:00 GMT' }) })
    const reading = await readFeed(WORLD.url, {}, fetcher)
    expect(reading).toMatchObject({ status: 'read', validators: { etag: '"v1"', lastModified: 'Tue, 22 Dec 2026 11:00:00 GMT' } })
    expect(reading.status === 'read' && reading.entries.map(e => e.title)).toEqual(['Storm closes the port'])
    const headers = new Headers(fetcher.mock.calls[0]![1]?.headers)
    expect(headers.get('user-agent')).toContain('news.klonow.ski')
    expect(headers.has('if-none-match')).toBe(false)
  })

  it('sends the validators back, and takes a 304 for "unchanged"', async () => {
    const fetcher = fetcherFor({ [WORLD.url]: () => new Response(null, { status: 304 }) })
    expect(await readFeed(WORLD.url, { etag: '"v1"', lastModified: 'Tue, 22 Dec 2026 11:00:00 GMT' }, fetcher)).toEqual({ status: 'unchanged' })
    const headers = new Headers(fetcher.mock.calls[0]![1]?.headers)
    expect(headers.get('if-none-match')).toBe('"v1"')
    expect(headers.get('if-modified-since')).toBe('Tue, 22 Dec 2026 11:00:00 GMT')
  })

  it('tells no answer from an empty feed', async () => {
    const read = (answer: Answer) => readFeed(WORLD.url, {}, fetcherFor({ [WORLD.url]: answer }))
    expect(await read(() => xml(rss([])))).toMatchObject({ status: 'read', entries: [] })
    expect(await read(() => new Response('gone', { status: 500 }))).toEqual({ status: 'failed' })
    expect(await read(() => new Response('<html><body>Access denied</body></html>'))).toEqual({ status: 'failed' })
    expect(await read(() => xml('<rss>', { 'content-length': '900000000' }))).toEqual({ status: 'failed' })
    expect(await read(() => {
      throw new Error('network')
    })).toEqual({ status: 'failed' })
  })
})

describe('dueFeeds', () => {
  it('starts with the feeds never read, in the list\'s order', () => {
    expect(dueFeeds(new Map(), FEEDS, NOW)).toEqual(FEEDS)
  })

  it('then takes the longest overdue first, and leaves a fresh reading alone', () => {
    const states = new Map([
      [TOP.url, state({ readAt: NOW - 20 * MINUTE })],
      [WORLD.url, state({ readAt: NOW - 2 * MINUTE })]
    ])
    expect(dueFeeds(states, FEEDS, NOW)).toEqual([TECH, TOP])
  })

  it('takes a feed read one run short of the interval ago: the runs do not start on the dot', () => {
    const states = new Map(FEEDS.map(feed => [feed.url, state({ readAt: NOW - REFRESH_MS + 20_000 })]))
    expect(dueFeeds(states, FEEDS, NOW)).toEqual(FEEDS)
  })

  it('asks a feed that keeps failing less often, up to a limit', () => {
    const failing = (failures: number, minutesAgo: number) => dueFeeds(new Map([[TOP.url, state({ readAt: NOW - minutesAgo * MINUTE, failures })]]), [TOP], NOW)
    expect(failing(1, 15)).toEqual([])
    expect(failing(1, 20)).toEqual([TOP])
    expect(failing(9, 55)).toEqual([])
    expect(failing(9, 60)).toEqual([TOP])
  })
})

describe('nextState', () => {
  it('keeps the validators of a reading, and of a feed that has not changed', () => {
    expect(nextState(undefined, { status: 'read', entries: [], validators: { etag: '"a"' } }, NOW)).toEqual(state({ validators: { etag: '"a"' } }))
    expect(nextState(state({ readAt: 1, okAt: 1, failures: 2, validators: { etag: '"a"' } }), { status: 'unchanged' }, NOW)).toEqual(state({ validators: { etag: '"a"' } }))
  })

  it('counts a failure, drops the validators, and remembers when the feed last answered', () => {
    expect(nextState(state({ readAt: 5, okAt: 5, validators: { etag: '"a"' } }), { status: 'failed' }, NOW)).toEqual({ readAt: NOW, okAt: 5, failures: 1, validators: {} })
    expect(nextState(undefined, { status: 'failed' }, NOW)).toEqual({ readAt: NOW, okAt: null, failures: 1, validators: {} })
    // "Unchanged" from a feed never read is no answer at all.
    expect(nextState(undefined, { status: 'unchanged' }, NOW)).toMatchObject({ okAt: null, failures: 1 })
  })
})

describe('ingest', () => {
  const SHAFT_BBC: Item = ['Archaeologists in Egypt unearth burial shaft linked to Ramses II', 'bbc-shaft', NOW - 5 * HOUR]
  const SHAFT_NPR: Item = ['Archaeologists in Egypt discover a burial shaft linked to son of King Ramses II', 'npr-shaft', NOW - HOUR]

  it('reads the feeds that are due, files their articles as stories, and remembers the feeds', async () => {
    const db = testDb()
    const fetcher = fetcherFor({
      [TOP.url]: () => xml(rss([...FILLER, SHAFT_NPR]), { etag: '"t1"' }),
      [WORLD.url]: () => xml(rss([SHAFT_BBC])),
      [TECH.url]: () => new Response('down', { status: 503 })
    })
    const report = await ingest(db, NOW, FEEDS, fetcher)
    expect(report).toEqual({ asked: 3, read: 2, unchanged: 0, failed: 1, articles: FILLER.length + 2, stories: FILLER.length + 1, merged: 0 })

    const { stories, more } = await latestStories(db, { limit: 50 })
    expect(more).toBeNull()
    expect(stories).toHaveLength(FILLER.length + 1)
    expect(stories[0]).toMatchObject({ at: NOW - HOUR, coverage: 2, sections: ['world'] })
    expect(stories[0]!.articles.map(a => [a.source, a.url])).toEqual([['npr', 'https://example.com/npr-shaft'], ['bbc', 'https://example.com/bbc-shaft']])

    const states = await readFeedStates(db)
    expect(states.get(TOP.url)).toEqual(state({ validators: { etag: '"t1"' } }))
    expect(states.get(TECH.url)).toEqual({ readAt: NOW, okAt: null, failures: 1, validators: {} })
    expect(feedCounts(states, FEEDS)).toEqual({ total: 3, read: 2, failing: 1 })
    expect(oldestRead(states, FEEDS)).toBe(NOW)
    expect(oldestRead(new Map(), FEEDS)).toBeNull()
  })

  it('asks nothing of a feed read a moment ago, and writes nothing new for one that says the same again', async () => {
    const db = testDb()
    const fetcher = fetcherFor({
      [TOP.url]: () => xml(rss([...FILLER, SHAFT_NPR])),
      [WORLD.url]: () => xml(rss([SHAFT_BBC])),
      [TECH.url]: () => xml(rss([]))
    })
    await ingest(db, NOW, FEEDS, fetcher)
    expect(await ingest(db, NOW + 5 * MINUTE, FEEDS, fetcher)).toMatchObject({ asked: 0, articles: 0, stories: 0 })
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(await ingest(db, NOW + 10 * MINUTE, FEEDS, fetcher)).toMatchObject({ asked: 3, read: 3, articles: 0, stories: 0 })
  })

  it('adds a later report to its story, whose address stays', async () => {
    const db = testDb()
    await ingest(db, NOW, FEEDS, fetcherFor({
      [TOP.url]: () => xml(rss(FILLER)),
      [WORLD.url]: () => xml(rss([SHAFT_BBC])),
      [TECH.url]: () => xml(rss([]))
    }))
    const before = (await latestStories(db, { section: 'world', limit: 50 })).stories
    expect(before.map(s => s.coverage)).toEqual([1])

    const report = await ingest(db, NOW + 10 * MINUTE, FEEDS, fetcherFor({
      [TOP.url]: () => xml(rss([...FILLER, SHAFT_NPR])),
      [WORLD.url]: () => new Response(null, { status: 304 }),
      [TECH.url]: () => xml(rss([]))
    }))
    expect(report).toMatchObject({ read: 2, unchanged: 1, articles: 1, stories: 1, merged: 0 })
    const story = await findStory(db, before[0]!.id)
    expect(story).toMatchObject({ id: before[0]!.id, coverage: 2, at: NOW - HOUR })
    expect(story!.articles.map(a => a.source)).toEqual(['npr', 'bbc'])
  })

  it('joins two stories through a later report, and keeps the address of the one that went', async () => {
    const db = testDb()
    const aground: Item = ['Tanker runs aground off Gibraltar after engine failure', 'aground', NOW - 6 * HOUR]
    const spill: Item = ['Salvage crews battle oil spill in the strait as beaches close', 'spill', NOW - 4 * HOUR]
    await ingest(db, NOW, FEEDS, fetcherFor({
      [TOP.url]: () => xml(rss([...FILLER, spill])),
      [WORLD.url]: () => xml(rss([aground])),
      [TECH.url]: () => xml(rss([]))
    }))
    const [second, first] = (await latestStories(db, { limit: 2 })).stories
    expect([first!.articles[0]!.source, second!.articles[0]!.source]).toEqual(['bbc', 'npr'])

    const report = await ingest(db, NOW + 10 * MINUTE, FEEDS, fetcherFor({
      [TOP.url]: () => new Response(null, { status: 304 }),
      [WORLD.url]: () => new Response(null, { status: 304 }),
      [TECH.url]: () => xml(rss([['Tanker runs aground off Gibraltar; salvage crews battle oil spill in the strait', 'both', NOW]]))
    }))
    expect(report).toMatchObject({ articles: 2, stories: 1, merged: 1 })
    const joined = await findStory(db, second!.id)
    expect(joined).toMatchObject({ id: first!.id, coverage: 3, sections: ['world', 'tech'] })
    expect((await latestStories(db, { limit: 50 })).stories.filter(s => s.id === second!.id)).toEqual([])
    expect(await findStory(db, 'nosuch')).toBeNull()
  })

  it('leaves an article where it is when a feed carries it again under a new date, its story long closed', async () => {
    const db = testDb()
    const WEEK = 7 * 24 * HOUR
    await ingest(db, NOW - WEEK, [WORLD], fetcherFor({ [WORLD.url]: () => xml(rss([['Storm closes the port of Rotterdam', 'storm', NOW - WEEK - HOUR]])) }))
    const report = await ingest(db, NOW, [WORLD], fetcherFor({ [WORLD.url]: () => xml(rss([['Storm closes the port of Rotterdam', 'storm', NOW - HOUR]])) }))
    expect(report).toMatchObject({ read: 1, articles: 0, stories: 0 })
    expect((await latestStories(db, { limit: 50 })).stories.map(s => s.at)).toEqual([NOW - WEEK - HOUR])
  })
})

describe('the lists', () => {
  /** A database with one reading in it: `count` unrelated world stories a minute apart, and a
   *  tech story two newsrooms carry. */
  async function filled(count: number) {
    const db = testDb()
    const words = ['harbour', 'glacier', 'orchard', 'viaduct', 'lantern', 'quarry', 'meadow', 'foundry', 'estuary', 'granary', 'turbine', 'chapel']
    const world: Item[] = Array.from({ length: count }, (_, i) => [`${words[i % words.length]} ${words[(i * 5 + 3) % words.length]} report number ${i} zz${i}a zz${i}b zz${i}c`, `w${i}`, NOW - i * MINUTE])
    await ingest(db, NOW, FEEDS, fetcherFor({
      [TOP.url]: () => xml(rss([['Chipmaker unveils processor built on two-nanometre process', 'npr-chip', NOW - 2 * HOUR]])),
      [WORLD.url]: () => xml(rss(world)),
      [TECH.url]: () => xml(rss([['Chipmaker unveils first processor built on a two-nanometre process', 'ars-chip', NOW - 3 * HOUR]]))
    }))
    return db
  }

  it('pages through the stories newest first, each once, to the end', async () => {
    const db = await filled(7)
    const seen: string[] = []
    let before: string | undefined
    let pages = 0
    do {
      const page = await latestStories(db, { before, limit: 3 })
      seen.push(...page.stories.map(s => s.articles[0]!.url))
      before = page.more ?? undefined
      if (before) expect(isCursor(before)).toBe(true)
      pages++
    } while (before && pages < 10)
    expect(pages).toBe(3)
    expect(seen).toEqual([...Array.from({ length: 7 }, (_, i) => `https://example.com/w${i}`), 'https://example.com/npr-chip'])
  })

  it('lists one section\'s stories, and the most covered of the last day', async () => {
    const db = await filled(4)
    expect((await latestStories(db, { section: 'tech', limit: 50 })).stories.map(s => s.articles.map(a => a.source))).toEqual([['npr', 'ars']])
    expect((await latestStories(db, { section: 'world', limit: 50 })).stories).toHaveLength(4)
    expect((await coveredStories(db, { since: NOW - 24 * HOUR, limit: 10 })).map(s => s.coverage)).toEqual([2])
    expect(await coveredStories(db, { section: 'world', since: NOW - 24 * HOUR, limit: 10 })).toEqual([])
    expect(await coveredStories(db, { since: NOW - HOUR, limit: 10 })).toEqual([])
  })

  it('knows a cursor from anything else', () => {
    expect(isCursor('1798113600000-1x2y3z')).toBe(true)
    for (const not of ['', '1798113600000', '-abc', '12-AB', '12-a b', '1 OR 1=1', undefined, 12, ['1-a']]) expect(isCursor(not), String(not)).toBe(false)
  })
})

describe('purge', () => {
  it('lets go of the stories that have not moved in a month, and of feeds no longer listed', async () => {
    const db = testDb()
    await ingest(db, NOW, FEEDS, fetcherFor({
      [TOP.url]: () => xml(rss([['Storm closes the port of Rotterdam', 'storm', NOW - HOUR]])),
      [WORLD.url]: () => xml(rss([])),
      [TECH.url]: () => xml(rss([]))
    }))
    const later = NOW + KEEP_MS - 2 * HOUR
    await ingest(db, later, [TOP], fetcherFor({ [TOP.url]: () => xml(rss([['Teachers union reaches tentative contract deal', 'deal', later - HOUR]])) }))

    expect(await purge(db, later, [TOP], ['npr', 'bbc', 'ars'])).toEqual({ stories: 0 })
    expect([...(await readFeedStates(db)).keys()]).toEqual([TOP.url])
    expect(await purge(db, NOW + KEEP_MS, [TOP], ['npr', 'bbc', 'ars'])).toEqual({ stories: 1 })
    expect((await latestStories(db, { limit: 50 })).stories.map(s => s.articles[0]!.url)).toEqual(['https://example.com/deal'])
  })

  it('stops showing a source that has left the list at once, and lets go of what was kept of it', async () => {
    const db = testDb()
    // `gone` is in no list: as a publisher taken out after its articles were filed.
    const GONE: Feed = { source: 'gone', url: 'https://feeds.example/gone', section: 'world' }
    await ingest(db, NOW, [TOP, WORLD, GONE], fetcherFor({
      [TOP.url]: () => xml(rss([...FILLER, ['Archaeologists in Egypt discover a burial shaft linked to son of King Ramses II', 'npr-shaft', NOW - HOUR]])),
      [WORLD.url]: () => xml(rss([['Archaeologists in Egypt unearth burial shaft linked to Ramses II', 'bbc-shaft', NOW - 5 * HOUR]])),
      [GONE.url]: () => xml(rss([
        ['Archaeologists in Egypt unearth a new burial shaft linked to King Ramses II', 'gone-shaft', NOW - 2 * HOUR],
        ['Harbour pilots walk out over night shifts in Antwerp', 'gone-alone', NOW - 3 * HOUR]
      ]))
    }))

    // Three reported the shaft; two are shown, and the story only `gone` had is not there at all.
    const { stories } = await latestStories(db, { limit: 50 })
    expect(stories).toHaveLength(FILLER.length + 1)
    expect(stories.flatMap(s => s.articles).some(a => a.source === 'gone')).toBe(false)
    const [shaft] = await coveredStories(db, { since: NOW - 24 * HOUR, limit: 10 })
    expect(shaft).toMatchObject({ coverage: 2 })
    expect(shaft!.articles.map(a => a.source)).toEqual(['npr', 'bbc'])
    expect((await findStory(db, shaft!.id))!.articles).toHaveLength(2)

    // The housekeeping then removes its rows, and the story that is left with none.
    expect(await purge(db, NOW, [TOP, WORLD], ['npr', 'bbc'])).toEqual({ stories: 1 })
    const all = await db.prepare('SELECT source, COUNT(*) AS n FROM articles GROUP BY source ORDER BY source').all<{ source: string, n: number }>()
    expect(all.results.map(row => row.source)).toEqual(['bbc', 'npr'])
    expect((await latestStories(db, { limit: 50 })).stories).toHaveLength(FILLER.length + 1)
  })
})
