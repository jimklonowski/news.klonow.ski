import { describe, expect, it } from 'vitest'
import { WINDOW_MS, cleanUrl, isOpinion, mergeArticles, toArticles } from '#shared/utils/articles'
import type { Article } from '#shared/utils/articles'
import type { FeedEntry } from '#shared/utils/feedXml'
import type { Feed } from '#shared/utils/sources'

const NOW = Date.UTC(2026, 11, 22, 12)
const HOUR = 60 * 60_000

const BBC_WORLD: Feed = { source: 'bbc', url: 'https://feeds.example/bbc-world', section: 'world' }
const NPR_TOP: Feed = { source: 'npr', url: 'https://feeds.example/npr-top' }

const entry = (over: Partial<FeedEntry> = {}): FeedEntry => ({
  title: 'Storm closes the port',
  link: 'https://example.com/storm',
  at: NOW - HOUR,
  id: 'abc',
  categories: [],
  ...over
})

describe('cleanUrl', () => {
  it('keeps an http(s) address and drops what says where a click came from', () => {
    expect(cleanUrl('https://www.dw.com/en/story/a-80273094?maca=en-rss-en-top-1022-xml-mrss')).toBe('https://www.dw.com/en/story/a-80273094')
    expect(cleanUrl(' https://example.com/a?utm_source=rss&utm_medium=feed&id=7&at_campaign=x#top ')).toBe('https://example.com/a?id=7')
    expect(cleanUrl('http://example.com/a')).toBe('http://example.com/a')
  })

  it('refuses an address a reader should not be sent to', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,<script>1</script>', 'file:///etc/passwd', '/relative', 'not a url', '', 'https://user:pass@example.com/']) {
      expect(cleanUrl(bad)).toBeNull()
    }
  })
})

describe('isOpinion', () => {
  it('goes by where an item is filed, what the feed labels it, and how its headline opens', () => {
    expect(isOpinion('https://example.com/opinion/2026/a', 'A plan', [])).toBe(true)
    expect(isOpinion('https://example.com/commentisfree/a', 'A plan', [])).toBe(true)
    expect(isOpinion('https://example.com/news/a', 'A plan', ['Politics', 'Opinion'])).toBe(true)
    expect(isOpinion('https://example.com/news/a', 'Opinion: A plan', [])).toBe(true)
    expect(isOpinion('https://example.com/news/a', 'Editorial | A plan', [])).toBe(true)
    expect(isOpinion('https://example.com/horoscopes/2026/12/22/a', 'Horoscope for Tuesday', [])).toBe(true)
  })

  it('keeps reporting, analysis, and a story that merely mentions opinion', () => {
    expect(isOpinion('https://example.com/news/a', 'A plan', ['Analysis', 'Report'])).toBe(false)
    expect(isOpinion('https://example.com/news/opinion-polls-tighten', 'Opinion polls tighten', ['Public opinion'])).toBe(false)
    expect(isOpinion('https://example.com/news/a', 'Column of smoke rises over the port', [])).toBe(false)
  })
})

describe('toArticles', () => {
  it('makes an article of an item: its source, its section, its address tidied', () => {
    expect(toArticles([entry({ link: 'https://example.com/storm?utm_source=rss' })], BBC_WORLD, NOW)).toEqual([{
      url: 'https://example.com/storm',
      source: 'bbc',
      headline: 'Storm closes the port',
      at: NOW - HOUR,
      sections: ['world']
    }])
    expect(toArticles([entry()], NPR_TOP, NOW)[0]!.sections).toEqual([])
  })

  it('makes one short line of a headline', () => {
    const headline = (title: string) => toArticles([entry({ title })], BBC_WORLD, NOW)[0]?.headline
    expect(headline('  Storm\n closes \tthe port ')).toBe('Storm closes the port')
    expect(headline('🔴 Council picks an interim chief')).toBe('Council picks an interim chief')
    // A zero-width space and a right-to-left override: invisible, and gone.
    expect(headline(`Storm closes${String.fromCodePoint(0x200B)} the port${String.fromCodePoint(0x202E)}`)).toBe('Storm closes the port')
    const long = headline(`Storm ${'x'.repeat(400)}`)!
    expect(long).toHaveLength(240)
    expect(long.endsWith('…')).toBe(true)
    // Markup is never interpreted: what is left of it is text.
    expect(headline('5 < 6 > 2 & "quotes"')).toBe('5 < 6 > 2 & "quotes"')
    expect(headline(' 🔴 ')).toBeUndefined()
  })

  it('takes the publisher\'s name off the end of a headline', () => {
    const headline = (title: string) => toArticles([entry({ title })], BBC_WORLD, NOW)[0]?.headline
    expect(headline('Storm closes the port - BBC News')).toBe('Storm closes the port')
    expect(headline('Storm closes the port | BBC')).toBe('Storm closes the port')
    expect(headline('BBC - a history')).toBe('BBC - a history')
    expect(headline('Storm closes the port - Reuters')).toBe('Storm closes the port - Reuters')
  })

  it('drops what cannot be shown, what is opinion, and what is older than the window', () => {
    const entries = [
      entry({ link: 'javascript:alert(1)' }),
      entry({ title: '   ', link: 'https://example.com/blank' }),
      entry({ link: 'https://example.com/opinion/a' }),
      entry({ link: 'https://example.com/old', at: NOW - WINDOW_MS - 1 }),
      entry({ link: 'https://example.com/edge', at: NOW - WINDOW_MS })
    ]
    expect(toArticles(entries, BBC_WORLD, NOW).map(a => a.url)).toEqual(['https://example.com/edge'])
  })

  it('lists an address once, and the newest first', () => {
    const articles = toArticles([
      entry({ link: 'https://example.com/a', at: NOW - 3 * HOUR }),
      entry({ link: 'https://example.com/b', at: NOW - HOUR }),
      entry({ link: 'https://example.com/a?utm_source=x', at: NOW - 2 * HOUR })
    ], BBC_WORLD, NOW)
    expect(articles.map(a => a.url)).toEqual(['https://example.com/b', 'https://example.com/a'])
    expect(articles[1]!.at).toBe(NOW - 3 * HOUR)
  })

  it('dates an undated item from when it was first seen, and a post-dated one as now', () => {
    const undated = entry({ at: null })
    const [first] = toArticles([undated], BBC_WORLD, NOW)
    expect(first!.at).toBe(NOW)
    const known = new Map([[first!.url, first!]])
    expect(toArticles([undated], BBC_WORLD, NOW + HOUR, known)[0]!.at).toBe(NOW)
    expect(toArticles([entry({ at: NOW + HOUR })], BBC_WORLD, NOW)[0]!.at).toBe(NOW)
  })
})

describe('mergeArticles', () => {
  const article = (over: Partial<Article> = {}): Article => ({ url: 'https://example.com/a', source: 'bbc', headline: 'Storm closes the port', at: NOW - HOUR, sections: ['world'], ...over })

  it('lists an article once and gives it every section it arrived in', () => {
    const merged = mergeArticles([[article()], [article({ sections: ['us'] })], [article({ sections: [] })]])
    expect(merged).toEqual([article({ sections: ['world', 'us'] })])
  })

  it('takes a publisher\'s two pages under one headline for one article, but not two publishers\'', () => {
    const merged = mergeArticles([[
      article({ url: 'https://example.com/story', at: NOW - 2 * HOUR }),
      article({ url: 'https://example.com/video', at: NOW - HOUR, sections: ['us'] }),
      article({ url: 'https://other.example/story', source: 'dw' })
    ]])
    expect(merged.map(a => [a.source, a.url])).toEqual([['bbc', 'https://example.com/video'], ['dw', 'https://other.example/story']])
    expect(merged[0]!.sections).toEqual(['us', 'world'])
  })

  it('puts the newest first and does not change what it was given', () => {
    const old = article({ url: 'https://example.com/old', headline: 'Old', at: NOW - 5 * HOUR })
    const fresh = article({ url: 'https://example.com/new', headline: 'New', at: NOW })
    const lists = [[old], [fresh], [{ ...old, sections: ['us' as const] }]]
    expect(mergeArticles(lists).map(a => a.headline)).toEqual(['New', 'Old'])
    expect(old.sections).toEqual(['world'])
  })
})
