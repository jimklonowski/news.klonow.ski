// Filing: which story each article belongs to, worked out as the articles arrive.
//
// The feeds are read every few minutes, and each reading brings a few new articles to a site
// that already has thousands filed. `planStories` takes what is filed and what just arrived, and
// says what to write down. Three rules:
//
//   - A new article joins the story of any article it is like (shared/utils/stories.ts), or
//     starts one.
//   - A new article that is like articles of two stories joins the two into one: the one that
//     began first keeps its id, and the other's id leads to it from then on.
//   - A story is never taken apart, and two filed articles are never joined on their own
//     account. How much a word weighs shifts as headlines come and go, and a story that came
//     apart and together with it would have no address worth keeping.
//
// Pure: server/utils/ingest.ts reads the feeds and server/utils/newsStore.ts does the writing.
import type { Article } from './articles'
import type { SectionId } from './sections'
import { SECTION_IDS } from './sections'
import { alikePairs, coverageOf, joiner, newStoryId } from './stories'

/** An article and the story it is filed under. */
export interface FiledArticle extends Article {
  storyId: string
}

/** A story as the store keeps it beside its articles: what the lists are sorted and cut by. */
export interface StoryRecord {
  id: string
  /** Its oldest article's time, and its newest's. */
  firstAt: number
  lastAt: number
  /** See `Story.coverage`. */
  coverage: number
  /** How many articles. */
  articles: number
  sections: SectionId[]
}

export interface StoryPlan {
  /** The articles to write: the new ones, and the filed ones something changed for. */
  articles: FiledArticle[]
  /** The stories to write: every one that has such an article. */
  stories: StoryRecord[]
  /** The stories that are now part of another. */
  merged: { from: string, into: string }[]
}

interface Working {
  article: Article
  /** Null until filed. */
  storyId: string | null
  /** Whether it needs writing. */
  changed: boolean
}

const headlineOf = (article: Article) => `${article.source}\n${article.headline.toLowerCase()}`

/** `into` with the sections of `from` it lacks, in the sections' own order; whether any were added. */
function addSections(into: Article, from: Article): boolean {
  if (from.sections.every(id => into.sections.includes(id))) return false
  into.sections = SECTION_IDS.filter(id => into.sections.includes(id) || from.sections.includes(id))
  return true
}

/**
 * What to write after a reading of the feeds.
 *
 * `filed` is every article of every story that is still open (one with an article young enough
 * to be joined), `arrived` the articles just read, in any order and with repeats. An arrived
 * article that is already filed changes nothing but the filed one's headline (desks rewrite
 * them) and sections (it has turned up in another feed); its time and its story stay. One under
 * a headline its publisher already has an article under is that article again at another
 * address (the story and its video), and is not filed twice.
 */
export function planStories(filed: readonly FiledArticle[], arrived: readonly Article[]): StoryPlan {
  const byUrl = new Map<string, Working>()
  const byHeadline = new Map<string, Working>()
  for (const { storyId, ...article } of filed) {
    const working: Working = { article: { ...article, sections: [...article.sections] }, storyId, changed: false }
    byUrl.set(article.url, working)
    byHeadline.set(headlineOf(article), working)
  }

  // Newest first, so that of two new pages under one headline the newer is the one kept.
  for (const article of [...arrived].sort((a, b) => b.at - a.at || a.url.localeCompare(b.url))) {
    const have = byUrl.get(article.url)
    if (have) {
      if (addSections(have.article, article)) have.changed = true
      if (have.article.headline !== article.headline) {
        have.article.headline = article.headline
        have.changed = true
        if (!byHeadline.has(headlineOf(article))) byHeadline.set(headlineOf(article), have)
      }
      continue
    }
    const same = byHeadline.get(headlineOf(article))
    if (same) {
      if (addSections(same.article, article)) same.changed = true
      continue
    }
    const working: Working = { article: { ...article, sections: SECTION_IDS.filter(id => article.sections.includes(id)) }, storyId: null, changed: true }
    byUrl.set(article.url, working)
    byHeadline.set(headlineOf(article), working)
  }

  const all = [...byUrl.values()]
  const workingOf = new Map(all.map(working => [working.article, working]))
  const { join, sets } = joiner(all)

  // What is filed together stays together.
  const firstOf = new Map<string, Working>()
  for (const working of all) {
    if (!working.storyId) continue
    const first = firstOf.get(working.storyId)
    if (first) join(working, first)
    else firstOf.set(working.storyId, working)
  }
  // And a new article brings together everything it is like.
  for (const [a, b] of alikePairs(all.map(working => working.article))) {
    const [one, other] = [workingOf.get(a)!, workingOf.get(b)!]
    if (!one.storyId || !other.storyId) join(one, other)
  }

  const plan: StoryPlan = { articles: [], stories: [], merged: [] }
  for (const members of sets()) {
    if (!members.some(working => working.changed)) continue
    const articles = members.map(working => working.article)

    // The stories these were filed under, the one that began first at the head.
    const began = new Map<string, number>()
    for (const { storyId, article } of members) {
      if (storyId) began.set(storyId, Math.min(began.get(storyId) ?? Infinity, article.at))
    }
    const ids = [...began.keys()].sort((a, b) => began.get(a)! - began.get(b)! || a.localeCompare(b))
    const id = ids[0] ?? newStoryId(articles)
    for (const from of ids.slice(1)) plan.merged.push({ from, into: id })

    for (const working of members) {
      if (working.storyId !== id) working.changed = true
      if (working.changed) plan.articles.push({ ...working.article, storyId: id })
    }
    const times = articles.map(article => article.at)
    plan.stories.push({
      id,
      firstAt: Math.min(...times),
      lastAt: Math.max(...times),
      coverage: coverageOf(articles),
      articles: articles.length,
      sections: SECTION_IDS.filter(section => articles.some(article => article.sections.includes(section)))
    })
  }
  return plan
}
