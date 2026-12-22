import { describe, expect, it } from 'vitest'
import { SECTIONS, isSectionId, sectionLabel } from '#shared/utils/sections'
import { FEEDS, LEANS, SOURCES, isOfficial, leanBreakdown, leanLabel, sourceFor, sourceName } from '#shared/utils/sources'

// The list is data, and a slip in it (a feed for a source that is not there, an address twice)
// would only show as a quiet gap on the page.
describe('the source list', () => {
  it('names each source once', () => {
    const ids = SOURCES.map(s => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const source of SOURCES) expect(source.name.trim()).toBe(source.name)
  })

  it('reads each feed once, over https, for a source that is listed', () => {
    const urls = FEEDS.map(f => f.url)
    expect(new Set(urls).size).toBe(urls.length)
    for (const feed of FEEDS) {
      expect(new URL(feed.url).protocol, feed.url).toBe('https:')
      expect(sourceFor(feed.source), feed.url).toBeDefined()
      if (feed.section !== undefined) expect(isSectionId(feed.section), feed.url).toBe(true)
    }
  })

  it('has a feed for every source and for every section', () => {
    for (const source of SOURCES) expect(FEEDS.some(f => f.source === source.id), source.id).toBe(true)
    for (const section of SECTIONS) expect(FEEDS.some(f => f.section === section.id), section.id).toBe(true)
  })

  it('opens with the feeds of every subject, which an empty front page needs first', () => {
    const firstWithSection = FEEDS.findIndex(f => f.section)
    expect(firstWithSection).toBeGreaterThan(0)
    expect(FEEDS.slice(firstWithSection).every(f => f.section)).toBe(true)
  })

  it('tells a newsroom from an institution, and names a source that has left the list by its id', () => {
    expect(isOfficial('fed')).toBe(true)
    expect(isOfficial('bbc')).toBe(false)
    expect(isOfficial('gone')).toBe(false)
    expect(sourceName('bbc')).toBe('BBC')
    expect(sourceName('gone')).toBe('gone')
  })
})

describe('sections', () => {
  it('knows its own ids and labels', () => {
    expect(isSectionId('world')).toBe(true)
    for (const not of ['', 'World', 'front', undefined, 7, ['world']]) expect(isSectionId(not)).toBe(false)
    expect(sectionLabel('science')).toBe('Science & Health')
  })
})

describe('lean', () => {
  it('rates newsrooms only, with one of the five ratings', () => {
    const ids = LEANS.map(l => l.id) as string[]
    for (const source of SOURCES) {
      if (source.kind === 'official') expect(source.lean, source.id).toBeUndefined()
      else if (source.lean !== undefined) expect(ids, source.id).toContain(source.lean)
    }
    expect(leanLabel('lean-left')).toBe('Lean left')
  })

  it('has newsrooms of every rating: a list from one side could not say who is missing', () => {
    for (const { id } of LEANS) expect(SOURCES.filter(s => s.lean === id).length, id).toBeGreaterThanOrEqual(2)
  })

  it('counts a story\'s newsrooms by rating, each once, left to right, and sets aside the unrated', () => {
    const { rated, unrated } = leanBreakdown(['fox', 'bbc', 'npr', 'bbc', 'vox', 'france24', 'cbs', 'fed', 'gone'])
    expect(rated.map(row => [row.label, row.newsrooms])).toEqual([
      ['Left', ['Vox']],
      ['Lean left', ['NPR', 'CBS News']],
      ['Center', ['BBC']],
      ['Lean right', []],
      ['Right', ['Fox News']]
    ])
    // France 24 has no rating; the Fed is not a newsroom, and a source that left the list is nothing.
    expect(unrated).toEqual(['France 24'])
  })
})
