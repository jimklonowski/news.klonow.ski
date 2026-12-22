import { describe, expect, it } from 'vitest'
import type { Article } from '#shared/utils/articles'
import type { FiledArticle } from '#shared/utils/storyPlan'
import { planStories } from '#shared/utils/storyPlan'

const NOW = Date.UTC(2026, 11, 22, 12)
const HOUR = 60 * 60_000

let serial = 0
const article = (source: string, headline: string, over: Partial<Article> = {}): Article => ({
  url: `https://${source}.example/${++serial}`,
  source,
  headline,
  at: NOW - HOUR,
  sections: [],
  ...over
})

// Unrelated headlines, so that a word's weight is judged against a day's worth of news.
const FILLER = [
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
].map((headline, i) => article(`filler${i}`, headline, { at: NOW - 30 * HOUR }))

/** The store, as far as filing goes: what has been filed so far. */
function desk() {
  let filed: FiledArticle[] = []
  const redirects = new Map<string, string>()
  return {
    /** Files a reading, and says what was written. */
    read(arrived: Article[]) {
      const plan = planStories(filed, arrived)
      const written = new Map(plan.articles.map(a => [a.url, a]))
      filed = [...filed.filter(a => !written.has(a.url)), ...written.values()]
      for (const { from, into } of plan.merged) redirects.set(from, into)
      return plan
    },
    storyOf: (a: Article) => filed.find(f => f.url === a.url)?.storyId,
    get filed() {
      return filed
    },
    redirects
  }
}

const SHAFT_BBC = 'Archaeologists in Egypt unearth burial shaft linked to Ramses II'
const SHAFT_ABC = 'Archaeologists in Egypt discover a burial shaft linked to son of King Ramses II'

describe('planStories', () => {
  it('files what arrives, and writes nothing when the same arrives again', () => {
    const d = desk()
    const bbc = article('bbc', SHAFT_BBC)
    const first = d.read([...FILLER, bbc])
    expect(first.articles).toHaveLength(FILLER.length + 1)
    expect(first.stories).toHaveLength(FILLER.length + 1)
    expect(first.merged).toEqual([])
    expect(d.read([...FILLER, bbc])).toEqual({ articles: [], stories: [], merged: [] })
  })

  it('adds a later report to the story it is about, under the id the story had', () => {
    const d = desk()
    const bbc = article('bbc', SHAFT_BBC, { at: NOW - 5 * HOUR, sections: ['world'] })
    d.read([...FILLER, bbc])
    const id = d.storyOf(bbc)

    const abc = article('abc', SHAFT_ABC, { sections: ['science'] })
    const plan = d.read([bbc, abc])
    expect(plan.articles.map(a => a.url)).toEqual([abc.url])
    expect(plan.stories).toEqual([{ id, firstAt: NOW - 5 * HOUR, lastAt: NOW - HOUR, coverage: 2, articles: 2, sections: ['world', 'science'] }])
    expect(d.storyOf(abc)).toBe(id)
  })

  it('joins two stories when a report arrives that is like both, under the id of the one that began first', () => {
    const d = desk()
    const a = article('bbc', 'Tanker runs aground off Gibraltar after engine failure', { at: NOW - 6 * HOUR })
    const b = article('npr', 'Salvage crews battle oil spill in the strait as beaches close', { at: NOW - 4 * HOUR })
    d.read([...FILLER, a, b])
    const [first, second] = [d.storyOf(a)!, d.storyOf(b)!]
    expect(first).not.toBe(second)

    const bridge = article('cbs', 'Tanker runs aground off Gibraltar; salvage crews battle oil spill in the strait')
    const plan = d.read([bridge])
    expect(plan.merged).toEqual([{ from: second, into: first }])
    expect(plan.stories.map(s => [s.id, s.articles, s.coverage])).toEqual([[first, 3, 3]])
    // The bridge and the article that moved are written; the one already there is not.
    expect(plan.articles.map(x => [x.url, x.storyId]).sort()).toEqual([[b.url, first], [bridge.url, first]].sort())
  })

  it('never joins two filed stories on their own account, and never takes one apart', () => {
    const d = desk()
    const a = article('bbc', 'Tanker runs aground off Gibraltar after engine failure', { at: NOW - 6 * HOUR })
    const b = article('npr', 'Salvage crews battle oil spill in the strait as beaches close', { at: NOW - 4 * HOUR })
    const bridge = article('cbs', 'Tanker runs aground off Gibraltar; salvage crews battle oil spill in the strait')
    d.read([...FILLER, a, b, bridge])
    const id = d.storyOf(a)
    expect([d.storyOf(b), d.storyOf(bridge)]).toEqual([id, id])

    // Filed as two stories by hand, the same three would be one if filed afresh. They stay two.
    const apart: FiledArticle[] = [{ ...a, storyId: 'one' }, { ...bridge, storyId: 'two' }]
    expect(planStories(apart, [])).toEqual({ articles: [], stories: [], merged: [] })
    // And two unlike articles filed as one story stay one when something else arrives.
    const together: FiledArticle[] = [
      { ...a, storyId: 'one' },
      { ...FILLER[0]!, storyId: 'one' },
      ...FILLER.slice(1).map((filler, i) => ({ ...filler, storyId: `filler${i}` }))
    ]
    const plan = planStories(together, [article('abc', 'Tanker runs aground off Gibraltar, coast guard says')])
    expect(plan.stories.map(s => [s.id, s.articles])).toEqual([['one', 3]])
  })

  it('takes a desk\'s new headline and a new section for a filed article, and leaves its time and story', () => {
    const d = desk()
    const bbc = article('bbc', SHAFT_BBC, { at: NOW - 5 * HOUR, sections: ['world'] })
    d.read([...FILLER, bbc])
    const id = d.storyOf(bbc)

    const plan = d.read([{ ...bbc, headline: 'Burial shaft of Ramses II\'s son found, Egypt says', at: NOW, sections: ['science'] }])
    expect(plan.articles).toEqual([{ ...bbc, headline: 'Burial shaft of Ramses II\'s son found, Egypt says', sections: ['world', 'science'], storyId: id }])
    expect(plan.stories).toMatchObject([{ id, firstAt: NOW - 5 * HOUR, lastAt: NOW - 5 * HOUR, sections: ['world', 'science'] }])
  })

  it('files a publisher\'s second page under one headline once', () => {
    const d = desk()
    const story = article('cbs', 'Storm closes the port of Rotterdam', { sections: ['world'] })
    const video = article('cbs', 'Storm closes the port of Rotterdam', { at: NOW - 2 * HOUR, sections: ['business'] })
    const plan = d.read([...FILLER, story, video])
    expect(plan.articles.filter(a => a.source === 'cbs')).toMatchObject([{ url: story.url, sections: ['world', 'business'] }])
    // And again on the next reading: the second address is still not an article.
    expect(d.read([video]).articles).toEqual([])
  })

  it('gives the same filing whatever order a reading\'s articles come in', () => {
    const batch = [
      ...FILLER,
      article('bbc', 'Tanker runs aground off Gibraltar after engine failure', { at: NOW - 6 * HOUR }),
      article('npr', 'Salvage crews battle oil spill in the strait as beaches close', { at: NOW - 4 * HOUR }),
      article('cbs', 'Tanker runs aground off Gibraltar; salvage crews battle oil spill in the strait')
    ]
    const filing = (articles: Article[]) => planStories([], articles).articles.map(a => `${a.url} ${a.storyId}`).sort()
    expect(filing([...batch].reverse())).toEqual(filing(batch))
  })
})
