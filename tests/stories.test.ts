import { describe, expect, it } from 'vitest'
import type { Article } from '#shared/utils/articles'
import type { Story } from '#shared/utils/stories'
import { ageTone, coverageOf, gainedCoverage, headlineWords, rowReports, storyOf, timeline } from '#shared/utils/stories'
import { planStories } from '#shared/utils/storyPlan'

const NOW = Date.UTC(2026, 11, 22, 12)
const MINUTE = 60_000
const HOUR = 60 * MINUTE

let serial = 0
const article = (source: string, headline: string, over: Partial<Article> = {}): Article => ({
  url: `https://${source}.example/${++serial}`,
  source,
  headline,
  at: NOW - HOUR,
  sections: [],
  ...over
})

// Unrelated headlines, so that a word's weight is judged against a day's worth of news rather
// than against the two headlines under test alone.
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

/** Everything filed from nothing (which is how the site's first reading goes), as stories,
 *  newest first. */
function groupStories(articles: Article[]): Story[] {
  const plan = planStories([], articles)
  return plan.stories
    .map(record => storyOf(record.id, plan.articles.filter(a => a.storyId === record.id).map(({ storyId: _, ...a }) => a)))
    .sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
}

const group = (articles: Article[]) => groupStories([...FILLER, ...articles]).filter(s => !s.articles.some(a => a.source.startsWith('filler')))

describe('headlineWords', () => {
  it('keeps the words that tell a story apart, each once', () => {
    expect(headlineWords('The Fed\'s rate cuts: what the cuts mean for U.S. savers')).toEqual(['fed', 'rate', 'cut', 'mean', 'saver'])
    expect(headlineWords('Trump’s ‘made in China’ comments')).toEqual(['trump', 'china', 'comment'])
  })

  it('leaves alone a word that only looks plural', () => {
    expect(headlineWords('Gas crisis: press pass for the US bus')).toEqual(['gas', 'crisi', 'press', 'pass', 'bus'])
  })
})

describe('filing from nothing', () => {
  it('makes one story of several newsrooms\' reports of one event', () => {
    const stories = group([
      article('bbc', 'Man who shot dead 10 black people at Buffalo supermarket convicted of hate crimes'),
      article('cbc', 'Man who killed 10 people in Buffalo supermarket because they were Black convicted of hate crimes'),
      article('pbs', 'Man who killed 10 Black people at Buffalo market is convicted of hate crimes, could get death sentence'),
      article('cbs', 'Buffalo mass shooter convicted of hate crimes, could get death sentence')
    ])
    expect(stories).toHaveLength(1)
    expect(stories[0]!.coverage).toBe(4)
  })

  it('joins two headlines too unlike to join by themselves through a third that is like both, in any order', () => {
    const short = 'Gadi Eisenkot to meet with Trump in Florida'
    const long = 'Israel\'s Eisenkot heads to Florida to rebuild U.S. support at high-stakes meeting with Trump'
    const bridge = 'Trump to meet Israel\'s Eisenkot in Florida: What to expect'
    expect(group([article('france24', short), article('pbs', long)])).toHaveLength(2)
    for (const order of [[short, long, bridge], [bridge, short, long], [long, bridge, short]]) {
      const stories = group(order.map((headline, i) => article(`s${i}`, headline, { at: NOW - (3 - i) * HOUR })))
      expect(stories).toHaveLength(1)
      expect(stories[0]!.articles).toHaveLength(3)
    }
  })

  it('keeps apart stories that share only a subject', () => {
    const stories = group([
      article('espn', 'Are refs trying to help certain Premier League teams win? What the data says'),
      article('espn', 'January transfer needs for all 20 Premier League teams'),
      article('bbc', 'Who has made Troy\'s Premier League team of the week?'),
      article('npr', 'Trump signs order on federal childcare program'),
      article('cbs', 'Trump signs defense bill after weeks of delay')
    ])
    expect(stories).toHaveLength(5)
  })

  it('does not join the same words days apart', () => {
    const headline = 'Rail traffic resumes on Kerch Bridge after Ukrainian attack'
    const stories = group([
      article('pbs', headline, { at: NOW - 60 * HOUR }),
      article('abc', `${headline}, Russia says`, { at: NOW - HOUR })
    ])
    expect(stories).toHaveLength(2)
  })

  it('leads with the newest report, lists the rest newest first, and puts a statement last', () => {
    const [story] = group([
      article('fed', 'Federal Reserve issues FOMC statement: interest rates unchanged', { at: NOW - 10 * MINUTE }),
      article('bbc', 'Federal Reserve leaves interest rates unchanged after FOMC meeting', { at: NOW - 3 * HOUR }),
      article('npr', 'Federal Reserve holds interest rates unchanged, FOMC statement says', { at: NOW - HOUR }),
      article('cbs', 'FOMC statement: Federal Reserve keeps interest rates unchanged', { at: NOW - 2 * HOUR })
    ])
    expect(story!.articles.map(a => a.source)).toEqual(['npr', 'cbs', 'bbc', 'fed'])
    // The story last moved when the statement came out, and the statement is not coverage.
    expect(story!.at).toBe(NOW - 10 * MINUTE)
    expect(story!.coverage).toBe(3)
  })

  it('gives a story every section its articles are in, in the sections\' order', () => {
    const [story] = group([
      article('bbc', 'Congress passes AI chip export restrictions after Nvidia hearings', { sections: ['tech'] }),
      article('dw', 'US Congress approves restrictions on AI chip exports', { sections: ['business', 'world'] })
    ])
    expect(story!.sections).toEqual(['world', 'business', 'tech'])
  })

  it('lists stories newest first and keeps a story\'s id while its first article stands', () => {
    const first = article('bbc', 'Archaeologists in Egypt unearth burial shaft linked to Ramses II', { at: NOW - 5 * HOUR })
    const second = article('abc', 'Archaeologists in Egypt discover a burial shaft linked to son of King Ramses II', { at: NOW - HOUR })
    const other = article('npr', 'Senate confirms more than 100 nominees', { at: NOW - 2 * HOUR })
    const before = group([first, other])
    const after = group([first, second, other])
    expect(after.map(s => s.articles[0]!.source)).toEqual(['abc', 'npr'])
    expect(after[0]!.id).toBe(before.find(s => s.articles[0]!.source === 'bbc')!.id)
  })

  it('makes nothing of nothing', () => {
    expect(groupStories([])).toEqual([])
  })
})

describe('coverageOf', () => {
  it('counts newsrooms, not articles', () => {
    expect(coverageOf([article('bbc', 'A'), article('bbc', 'B'), article('npr', 'C')])).toBe(2)
  })

  it('counts two newsrooms running the same headline once: that is one wire report', () => {
    expect(coverageOf([
      article('pbs', 'Senate confirms more than 100 Trump nominees'),
      article('abc', 'Senate confirms more than 100 Trump nominees.'),
      article('npr', 'Senate clears a backlog of nominees')
    ])).toBe(2)
  })

  it('does not count an institution\'s own statement', () => {
    expect(coverageOf([article('fed', 'FOMC statement'), article('sec', 'SEC statement')])).toBe(0)
  })
})

describe('rowReports', () => {
  const row = (...sources: string[]) => rowReports({ articles: sources.map((s, i) => article(s, `${s} ${i}`)) })
  const names = (articles: Article[]) => articles.map(a => a.source)

  it('names each source once, by its newest headline, and not the lead\'s again', () => {
    const { shown, moreSources, cut } = row('a', 'b', 'a', 'b', 'c')
    expect(shown.map(a => a.headline)).toEqual(['b 1', 'c 4'])
    expect({ moreSources, cut }).toEqual({ moreSources: 0, cut: true })
  })

  it('stops at five sources and counts the rest', () => {
    const { shown, moreSources, cut } = row('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h')
    expect(names(shown)).toEqual(['b', 'c', 'd', 'e', 'f'])
    expect({ moreSources, cut }).toEqual({ moreSources: 2, cut: true })
  })

  it('shows a last one rather than a line saying there is one more', () => {
    expect(names(row('a', 'b', 'c', 'd', 'e', 'f', 'g').shown)).toEqual(['b', 'c', 'd', 'e', 'f', 'g'])
    expect(row('a', 'b', 'a')).toMatchObject({ moreSources: 0, cut: false, shown: [{ source: 'b' }, { source: 'a' }] })
  })

  it('has a line but no names for one source that wrote many times', () => {
    expect(row('a', 'a', 'a')).toEqual({ shown: [], moreSources: 0, cut: true })
    expect(row('a')).toEqual({ shown: [], moreSources: 0, cut: false })
  })
})

describe('ageTone', () => {
  it('marks the first quarter of an hour and what is past a day, and nothing between', () => {
    expect(ageTone(NOW, NOW)).toBe('fresh')
    expect(ageTone(NOW - 14 * MINUTE, NOW)).toBe('fresh')
    expect(ageTone(NOW - 15 * MINUTE, NOW)).toBeUndefined()
    expect(ageTone(NOW - 23 * HOUR, NOW)).toBeUndefined()
    expect(ageTone(NOW - 24 * HOUR, NOW)).toBe('old')
    // As formatAge has it: a publisher's clock a little ahead reads as "now".
    expect(ageTone(NOW + MINUTE, NOW)).toBe('fresh')
  })
})

describe('gainedCoverage', () => {
  it('counts the newsrooms that took a story up in the last hour', () => {
    const articles = [
      article('bbc', 'Dam fails', { at: NOW - 5 * HOUR }),
      article('npr', 'Dam gives way', { at: NOW - 2 * HOUR }),
      article('cbs', 'Dam collapse floods valley', { at: NOW - 40 * MINUTE }),
      article('abc', 'Valley flooded as dam fails', { at: NOW - 10 * MINUTE })
    ]
    expect(gainedCoverage(articles, NOW)).toBe(2)
    expect(gainedCoverage(articles, NOW + 2 * HOUR)).toBe(0)
  })

  it('does not count a newsroom\'s second report, the same wire copy, or a statement', () => {
    expect(gainedCoverage([
      article('bbc', 'Dam fails', { at: NOW - 5 * HOUR }),
      article('npr', 'Dam gives way', { at: NOW - 2 * HOUR }),
      // The BBC again; NPR's headline word for word; an institution.
      article('bbc', 'What we know about the dam', { at: NOW - 10 * MINUTE }),
      article('cbs', 'Dam gives way', { at: NOW - 10 * MINUTE }),
      article('fed', 'Statement on the dam', { at: NOW - 10 * MINUTE })
    ], NOW)).toBe(0)
  })

  it('counts every newsroom of a story that began within the hour', () => {
    expect(gainedCoverage([
      article('bbc', 'Dam fails', { at: NOW - 30 * MINUTE }),
      article('npr', 'Dam gives way', { at: NOW - 20 * MINUTE }),
      article('cbs', 'Dam collapse floods valley', { at: NOW - 10 * MINUTE })
    ], NOW)).toBe(3)
  })
})

describe('timeline', () => {
  it('counts the times in each span, the earliest first', () => {
    const from = NOW - 4 * HOUR
    expect(timeline([from, from + 30 * MINUTE, from + 90 * MINUTE, NOW - MINUTE], from, NOW, 4)).toEqual([2, 1, 0, 1])
  })

  it('puts the last moment, and anything outside the range, in the nearest span', () => {
    const from = NOW - 4 * HOUR
    expect(timeline([NOW, NOW + HOUR, from - HOUR], from, NOW, 4)).toEqual([1, 0, 0, 2])
  })

  it('has one span to fill when the range is no time at all', () => {
    expect(timeline([NOW, NOW], NOW, NOW, 3)).toEqual([0, 0, 2])
  })
})
