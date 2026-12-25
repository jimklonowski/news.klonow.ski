// Who the news comes from, and which of their feeds are read. Everything on the site is drawn
// from this list, so adding a publisher is an entry in SOURCES and one or more in FEEDS.
//
// What is taken from a feed: each item's headline, its link, its time, and its category labels
// (read to leave opinion out, never shown). No summary, no article text, no picture: a row is a
// headline that links to the publisher's own page.
//
// Before adding a feed: fetch it, check that it answers a plain request and carries dates, and
// read the publisher's terms for its feeds. Left out on purpose: AP and Reuters publish no public
// feed (their copy is licensed), and the Guardian's refuses requests from a server.
//
// The list is meant to hold newsrooms from across AllSides' five ratings (`lean`, below), so that
// a story's page can say who is reporting it and who is not. When adding one, look at what the
// list has least of.
//
// Five are here by the publisher's own leave, which their terms require: the Washington Times
// (linking to it needs written permission), MS NOW (no automated gathering or display elsewhere
// without it), Axios (no automated collecting, and nothing beyond a link without it), and The
// Hill and the Daily Caller (links allowed, automated access banned without it). Each gave it
// to the site's owner by email in December 2026, for a personal news site. It covers this use
// and no other: ask again before the site changes kind.
//
// Out of the list until its publisher says yes (its terms allow links but ban automated
// access). It was read as shown:
//   NewsNation    center      (every subject)  https://www.newsnationnow.com/feed/   not yet asked; Nexstar, as The Hill
//
// Left out for its terms: HuffPost (BuzzFeed), whose feed answers but whose terms put a price
// on automated access. A source taken out of this list is gone from the pages at once: the
// store does not show what it kept of one (server/utils/newsStore.ts).
import type { SectionId } from './sections'

/** `newsroom`: reporters. `official`: an institution's own announcements (a central bank's
 *  statement, an agency's release). That is a primary source for what the institution said, and
 *  not a report on it: the page marks it, and it never counts as coverage. */
export type SourceKind = 'newsroom' | 'official'

/** Where a newsroom's news reporting sits, left to right, as AllSides rates it (allsides.com,
 *  "AllSides Media Bias Ratings"). The five ratings are theirs, and so is each outlet's: this
 *  site rates nobody. Where AllSides rates an outlet's news and its opinion pages apart, this
 *  is the news rating, since opinion is left out here. */
export const LEANS = [
  { id: 'left', label: 'Left' },
  { id: 'lean-left', label: 'Lean left' },
  { id: 'center', label: 'Center' },
  { id: 'lean-right', label: 'Lean right' },
  { id: 'right', label: 'Right' }
] as const

export type Lean = (typeof LEANS)[number]['id']

/** When the ratings below were last copied from AllSides, as the page says it. Ratings move:
 *  check each against allsides.com/media-bias/ratings when this is changed, and at least yearly. */
export const LEANS_AS_OF = 'December 2026'

export interface Source {
  id: string
  /** As shown beside a headline: short. */
  name: string
  kind: SourceKind
  /** A newsroom's rating; none for one AllSides has not rated, and for every institution. */
  lean?: Lean
}

export interface Feed {
  /** The source's id. */
  source: string
  url: string
  /** The section its items belong to; none for a feed of every subject. */
  section?: SectionId
}

export const SOURCES: readonly Source[] = [
  { id: 'abc', name: 'ABC News', kind: 'newsroom', lean: 'lean-left' },
  { id: 'aljazeera', name: 'Al Jazeera', kind: 'newsroom', lean: 'lean-left' },
  { id: 'ars', name: 'Ars Technica', kind: 'newsroom', lean: 'center' },
  { id: 'axios', name: 'Axios', kind: 'newsroom', lean: 'lean-left' },
  { id: 'bbc', name: 'BBC', kind: 'newsroom', lean: 'center' },
  { id: 'blockclub', name: 'Block Club Chicago', kind: 'newsroom', lean: 'left' },
  { id: 'capitolnews', name: 'Capitol News Illinois', kind: 'newsroom' },
  { id: 'cbc', name: 'CBC', kind: 'newsroom', lean: 'lean-left' },
  { id: 'cbs', name: 'CBS News', kind: 'newsroom', lean: 'lean-left' },
  { id: 'csmonitor', name: 'CS Monitor', kind: 'newsroom', lean: 'center' },
  { id: 'dailycaller', name: 'Daily Caller', kind: 'newsroom', lean: 'lean-right' },
  { id: 'dw', name: 'DW', kind: 'newsroom', lean: 'center' },
  { id: 'espn', name: 'ESPN', kind: 'newsroom', lean: 'lean-left' },
  { id: 'examiner', name: 'Washington Examiner', kind: 'newsroom', lean: 'lean-right' },
  { id: 'fox', name: 'Fox News', kind: 'newsroom', lean: 'right' },
  { id: 'france24', name: 'France 24', kind: 'newsroom' },
  { id: 'hill', name: 'The Hill', kind: 'newsroom', lean: 'center' },
  { id: 'msnow', name: 'MS NOW', kind: 'newsroom', lean: 'left' },
  { id: 'nbc', name: 'NBC News', kind: 'newsroom', lean: 'lean-left' },
  { id: 'newsmax', name: 'Newsmax', kind: 'newsroom', lean: 'lean-right' },
  { id: 'npr', name: 'NPR', kind: 'newsroom', lean: 'lean-left' },
  { id: 'nypost', name: 'New York Post', kind: 'newsroom', lean: 'right' },
  { id: 'nyt', name: 'New York Times', kind: 'newsroom', lean: 'lean-left' },
  { id: 'pbs', name: 'PBS News', kind: 'newsroom', lean: 'lean-left' },
  { id: 'politico', name: 'Politico', kind: 'newsroom', lean: 'lean-left' },
  { id: 'sciencenews', name: 'Science News', kind: 'newsroom' },
  { id: 'stat', name: 'STAT', kind: 'newsroom', lean: 'center' },
  { id: 'suntimes', name: 'Chicago Sun-Times', kind: 'newsroom', lean: 'lean-left' },
  { id: 'techcrunch', name: 'TechCrunch', kind: 'newsroom', lean: 'center' },
  { id: 'verge', name: 'The Verge', kind: 'newsroom', lean: 'lean-left' },
  { id: 'vox', name: 'Vox', kind: 'newsroom', lean: 'left' },
  { id: 'wapo', name: 'Washington Post', kind: 'newsroom', lean: 'lean-left' },
  { id: 'washtimes', name: 'Washington Times', kind: 'newsroom', lean: 'lean-right' },
  { id: 'wsj', name: 'Wall Street Journal', kind: 'newsroom', lean: 'center' },
  { id: 'wttw', name: 'WTTW', kind: 'newsroom', lean: 'center' },

  { id: 'doj', name: 'Justice Dept.', kind: 'official' },
  { id: 'ecb', name: 'ECB', kind: 'official' },
  { id: 'fed', name: 'Federal Reserve', kind: 'official' },
  { id: 'nasa', name: 'NASA', kind: 'official' },
  { id: 'nih', name: 'NIH', kind: 'official' },
  { id: 'noaa', name: 'NOAA', kind: 'official' },
  { id: 'sec', name: 'SEC', kind: 'official' },
  { id: 'un', name: 'UN News', kind: 'official' }
]

export const FEEDS: readonly Feed[] = [
  // Every subject: the front page only.
  { source: 'npr', url: 'https://feeds.npr.org/1001/rss.xml' },
  { source: 'pbs', url: 'https://www.pbs.org/newshour/feeds/rss/headlines' },
  { source: 'cbs', url: 'https://www.cbsnews.com/latest/rss/main' },
  { source: 'abc', url: 'https://abcnews.com/abcnews/topstories' },
  { source: 'nbc', url: 'https://feeds.nbcnews.com/nbcnews/public/news' },
  { source: 'nyt', url: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml' },
  { source: 'fox', url: 'https://moxie.foxnews.com/google-publisher/latest.xml' },
  { source: 'nypost', url: 'https://nypost.com/news/feed/' },
  { source: 'axios', url: 'https://api.axios.com/feed/' },
  { source: 'examiner', url: 'https://www.washingtonexaminer.com/section/news/feed/' },
  { source: 'msnow', url: 'https://www.ms.now/rss' },
  { source: 'vox', url: 'https://www.vox.com/rss/index.xml' },
  { source: 'newsmax', url: 'https://www.newsmax.com/rss/Newsfront/16/' },
  { source: 'dailycaller', url: 'https://dailycaller.com/feed/' },

  { source: 'bbc', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', section: 'world' },
  { source: 'dw', url: 'https://rss.dw.com/xml/rss-en-top', section: 'world' },
  { source: 'france24', url: 'https://www.france24.com/en/rss', section: 'world' },
  { source: 'aljazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', section: 'world' },
  { source: 'npr', url: 'https://feeds.npr.org/1004/rss.xml', section: 'world' },
  { source: 'pbs', url: 'https://www.pbs.org/newshour/feeds/rss/world', section: 'world' },
  { source: 'cbs', url: 'https://www.cbsnews.com/latest/rss/world', section: 'world' },
  { source: 'abc', url: 'https://abcnews.com/abcnews/internationalheadlines', section: 'world' },
  { source: 'cbc', url: 'https://www.cbc.ca/webfeed/rss/rss-world', section: 'world' },
  { source: 'un', url: 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', section: 'world' },
  { source: 'nbc', url: 'https://feeds.nbcnews.com/nbcnews/public/world', section: 'world' },
  { source: 'nyt', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', section: 'world' },
  { source: 'wapo', url: 'https://feeds.washingtonpost.com/rss/world', section: 'world' },
  { source: 'wsj', url: 'https://feeds.content.dowjones.io/public/rss/RSSWorldNews', section: 'world' },
  { source: 'csmonitor', url: 'https://rss.csmonitor.com/feeds/world', section: 'world' },
  { source: 'fox', url: 'https://moxie.foxnews.com/google-publisher/world.xml', section: 'world' },
  { source: 'nypost', url: 'https://nypost.com/world-news/feed/', section: 'world' },
  { source: 'washtimes', url: 'https://www.washingtontimes.com/rss/headlines/news/world/', section: 'world' },

  { source: 'bbc', url: 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml', section: 'us' },
  { source: 'npr', url: 'https://feeds.npr.org/1003/rss.xml', section: 'us' },
  { source: 'pbs', url: 'https://www.pbs.org/newshour/feeds/rss/nation', section: 'us' },
  { source: 'cbs', url: 'https://www.cbsnews.com/latest/rss/us', section: 'us' },
  { source: 'abc', url: 'https://abcnews.com/abcnews/usheadlines', section: 'us' },
  { source: 'nbc', url: 'https://feeds.nbcnews.com/nbcnews/public/us-news', section: 'us' },
  { source: 'nyt', url: 'https://rss.nytimes.com/services/xml/rss/nyt/US.xml', section: 'us' },
  { source: 'wapo', url: 'https://feeds.washingtonpost.com/rss/national', section: 'us' },
  { source: 'wsj', url: 'https://feeds.content.dowjones.io/public/rss/RSSUSnews', section: 'us' },
  { source: 'csmonitor', url: 'https://rss.csmonitor.com/feeds/usa', section: 'us' },
  { source: 'fox', url: 'https://moxie.foxnews.com/google-publisher/us.xml', section: 'us' },
  { source: 'nypost', url: 'https://nypost.com/us-news/feed/', section: 'us' },
  { source: 'washtimes', url: 'https://www.washingtontimes.com/rss/headlines/news/national/', section: 'us' },

  { source: 'npr', url: 'https://feeds.npr.org/1014/rss.xml', section: 'politics' },
  { source: 'pbs', url: 'https://www.pbs.org/newshour/feeds/rss/politics', section: 'politics' },
  { source: 'cbs', url: 'https://www.cbsnews.com/latest/rss/politics', section: 'politics' },
  { source: 'abc', url: 'https://abcnews.com/abcnews/politicsheadlines', section: 'politics' },
  { source: 'doj', url: 'https://www.justice.gov/news/rss?m=1', section: 'politics' },
  { source: 'nbc', url: 'https://feeds.nbcnews.com/nbcnews/public/politics', section: 'politics' },
  { source: 'nyt', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml', section: 'politics' },
  { source: 'wapo', url: 'https://feeds.washingtonpost.com/rss/politics', section: 'politics' },
  { source: 'politico', url: 'https://rss.politico.com/politics-news.xml', section: 'politics' },
  { source: 'politico', url: 'https://rss.politico.com/congress.xml', section: 'politics' },
  { source: 'hill', url: 'https://thehill.com/news/feed/', section: 'politics' },
  { source: 'fox', url: 'https://moxie.foxnews.com/google-publisher/politics.xml', section: 'politics' },
  { source: 'nypost', url: 'https://nypost.com/politics/feed/', section: 'politics' },
  { source: 'washtimes', url: 'https://www.washingtontimes.com/rss/headlines/news/politics/', section: 'politics' },

  { source: 'bbc', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', section: 'business' },
  { source: 'npr', url: 'https://feeds.npr.org/1006/rss.xml', section: 'business' },
  { source: 'pbs', url: 'https://www.pbs.org/newshour/feeds/rss/economy', section: 'business' },
  { source: 'cbs', url: 'https://www.cbsnews.com/latest/rss/moneywatch', section: 'business' },
  { source: 'dw', url: 'https://rss.dw.com/rdf/rss-en-bus', section: 'business' },
  { source: 'fed', url: 'https://www.federalreserve.gov/feeds/press_all.xml', section: 'business' },
  { source: 'sec', url: 'https://www.sec.gov/news/pressreleases.rss', section: 'business' },
  { source: 'ecb', url: 'https://www.ecb.europa.eu/rss/press.html', section: 'business' },
  { source: 'nbc', url: 'https://feeds.nbcnews.com/nbcnews/public/business', section: 'business' },
  { source: 'nyt', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml', section: 'business' },
  { source: 'wsj', url: 'https://feeds.content.dowjones.io/public/rss/WSJcomUSBusiness', section: 'business' },
  { source: 'fox', url: 'https://moxie.foxbusiness.com/google-publisher/latest.xml', section: 'business' },
  { source: 'nypost', url: 'https://nypost.com/business/feed/', section: 'business' },

  { source: 'bbc', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', section: 'tech' },
  { source: 'npr', url: 'https://feeds.npr.org/1019/rss.xml', section: 'tech' },
  { source: 'ars', url: 'https://feeds.arstechnica.com/arstechnica/index', section: 'tech' },
  { source: 'techcrunch', url: 'https://techcrunch.com/feed/', section: 'tech' },
  { source: 'verge', url: 'https://www.theverge.com/rss/index.xml', section: 'tech' },
  { source: 'nbc', url: 'https://feeds.nbcnews.com/nbcnews/public/tech', section: 'tech' },
  { source: 'fox', url: 'https://moxie.foxnews.com/google-publisher/tech.xml', section: 'tech' },

  { source: 'bbc', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', section: 'science' },
  { source: 'bbc', url: 'https://feeds.bbci.co.uk/news/health/rss.xml', section: 'science' },
  { source: 'npr', url: 'https://feeds.npr.org/1007/rss.xml', section: 'science' },
  { source: 'npr', url: 'https://feeds.npr.org/1128/rss.xml', section: 'science' },
  { source: 'pbs', url: 'https://www.pbs.org/newshour/feeds/rss/science', section: 'science' },
  { source: 'pbs', url: 'https://www.pbs.org/newshour/feeds/rss/health', section: 'science' },
  { source: 'sciencenews', url: 'https://www.sciencenews.org/feed', section: 'science' },
  { source: 'stat', url: 'https://www.statnews.com/feed/', section: 'science' },
  { source: 'nih', url: 'https://www.nih.gov/news-releases/feed.xml', section: 'science' },
  { source: 'noaa', url: 'https://www.noaa.gov/rss.xml', section: 'science' },
  { source: 'nasa', url: 'https://www.nasa.gov/news-release/feed/', section: 'science' },
  { source: 'nbc', url: 'https://feeds.nbcnews.com/nbcnews/public/health', section: 'science' },
  { source: 'fox', url: 'https://moxie.foxnews.com/google-publisher/health.xml', section: 'science' },

  { source: 'bbc', url: 'https://feeds.bbci.co.uk/sport/rss.xml', section: 'sports' },
  { source: 'espn', url: 'https://www.espn.com/espn/rss/news', section: 'sports' },

  { source: 'suntimes', url: 'https://chicago.suntimes.com/rss/index.xml', section: 'chicago' },
  { source: 'blockclub', url: 'https://blockclubchicago.org/feed/', section: 'chicago' },
  { source: 'wttw', url: 'https://news.wttw.com/rss.xml', section: 'chicago' },
  { source: 'capitolnews', url: 'https://capitolnewsillinois.com/feed/', section: 'chicago' }
]

const BY_ID = new Map(SOURCES.map(s => [s.id, s]))

export function sourceFor(id: string): Source | undefined {
  return BY_ID.get(id)
}

/** The name to show for a source id; the id itself for one that has left the list. */
export function sourceName(id: string): string {
  return BY_ID.get(id)?.name ?? id
}

export function isOfficial(id: string): boolean {
  return BY_ID.get(id)?.kind === 'official'
}

/** The sources whose mark is drawn beside their name in a list: one SVG each in
 *  `app/assets/outlets`, named by the source's id (that folder's README says where each drawing
 *  is from). A source with none keeps an empty place, so the names stay in a column. A test
 *  holds this list equal to the folder. */
const MARKS: ReadonlySet<string> = new Set([
  'abc', 'aljazeera', 'ars', 'axios', 'bbc', 'cbc', 'cbs', 'dw', 'espn', 'fox', 'france24', 'hill',
  'msnow', 'nbc', 'npr', 'nypost', 'nyt', 'pbs', 'techcrunch', 'verge', 'vox', 'wapo', 'washtimes',
  'wsj', 'wttw',
  'ecb', 'nasa', 'un'
])

export function hasMark(id: string): boolean {
  return MARKS.has(id)
}

/** Every source id with a mark, for the test that reads the folder. */
export function markedSources(): string[] {
  return [...MARKS]
}

export function leanLabel(lean: Lean): string {
  return LEANS.find(l => l.id === lean)!.label
}

export interface LeanCount {
  lean: Lean
  label: string
  /** The newsrooms with this rating, by name, in the order they were given. */
  newsrooms: string[]
}

/** The newsrooms among these source ids, each once, by AllSides rating from left to right; and
 *  the ones with no rating. Institutions are not newsrooms and are in neither. */
export function leanBreakdown(sourceIds: readonly string[]): { rated: LeanCount[], unrated: string[] } {
  const newsrooms = [...new Set(sourceIds)].flatMap(id => BY_ID.get(id) ?? []).filter(s => s.kind === 'newsroom')
  return {
    rated: LEANS.map(({ id, label }) => ({ lean: id, label, newsrooms: newsrooms.filter(s => s.lean === id).map(s => s.name) })),
    unrated: newsrooms.filter(s => !s.lean).map(s => s.name)
  }
}
