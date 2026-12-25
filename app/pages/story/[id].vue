<template>
  <div class="flex flex-1 flex-col">
    <SuiteStatusLine>
      <NuxtLink
        to="/"
        class="tap font-medium text-body transition-colors hover:text-accent"
      >← Front page</NuxtLink>
      <template v-if="story">
        <span>reports <b class="font-medium text-body">{{ reports.length }}</b></span>
        <span>newsrooms <b class="font-medium text-accent">{{ story.coverage }}</b></span>
        <span>first <b class="font-medium text-body">{{ formatAge(firstAt, now) }}</b></span>
        <span>latest <b class="font-medium text-body">{{ formatAge(story.at, now) }}</b></span>
      </template>
    </SuiteStatusLine>

    <UContainer
      v-if="story"
      class="flex flex-1 flex-col gap-6 py-4 sm:py-5.5"
    >
      <header class="flex flex-col gap-2">
        <span class="flex flex-wrap items-baseline gap-x-2 text-label tracking-[0.06em] text-muted uppercase">
          <span>Story</span>
          <NuxtLink
            v-for="section in story.sections"
            :key="section"
            :to="`/${section}`"
            class="tap text-accent transition-colors hover:text-accent-hover"
          >{{ sectionLabel(section) }}</NuxtLink>
        </span>
        <!-- The newest report's headline stands for the story: no headline here is the site's own. -->
        <h1 class="max-w-[60ch] text-head leading-snug text-hi">
          {{ story.articles[0]!.headline }}
        </h1>
        <!-- One report is a moment, not a course of events. -->
        <StoryTimeline
          v-if="reports.length > 1"
          class="mt-1.5"
          :times="reports.map(a => a.at)"
          :now="now"
        />
      </header>

      <div class="grid items-start gap-x-7 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div class="flex min-w-0 flex-col gap-6">
          <section
            v-if="reports.length"
            class="flex min-w-0 flex-col gap-0.5"
            aria-label="Reports"
          >
            <TuiHeader
              as="h2"
              label="Reports"
              fill
            >
              newest first
            </TuiHeader>
            <ol>
              <StoryArticle
                v-for="article in reports"
                :key="article.url"
                :article="article"
                :now="now"
                :same-as="sameAs(article)"
              />
            </ol>
          </section>

          <section
            v-if="statements.length"
            class="flex min-w-0 flex-col gap-0.5"
            aria-label="Primary sources"
          >
            <TuiHeader
              as="h2"
              label="Primary sources"
              fill
            />
            <ol>
              <StoryArticle
                v-for="article in statements"
                :key="article.url"
                :article="article"
                :now="now"
              />
            </ol>
            <p class="pt-2 text-meta text-faint">
              An institution's own announcement: what it said, in its words. Not counted as coverage.
            </p>
          </section>
        </div>

        <div
          v-if="newsrooms.length"
          class="flex min-w-0 flex-col gap-6"
        >
          <StoryLean :sources="reports.map(a => a.source)" />

          <section
            class="flex min-w-0 flex-col gap-0.5"
            aria-label="Who reported it"
          >
            <TuiHeader
              as="h2"
              label="Who reported it"
              fill
            >
              first to last
            </TuiHeader>
            <ol>
              <li
                v-for="room in newsrooms"
                :key="room.source"
                class="flex items-baseline gap-x-3 border-b border-line-soft py-2"
              >
                <span class="w-[4ch] shrink-0 text-label tracking-[0.06em] text-muted uppercase"><StoryAge
                  :at="room.at"
                  :now="now"
                /></span>
                <span class="min-w-0 text-small text-body"><OutletMark
                  :source="room.source"
                  class="mr-1.5 text-muted"
                />{{ sourceName(room.source) }}<span
                  v-if="room.reports > 1"
                  class="whitespace-nowrap text-faint"
                > · {{ room.reports }} reports</span></span>
                <!-- Its place on the same scale as everywhere else; the ratings by name are
                     in the panel above. -->
                <LeanMeter
                  class="ml-auto self-center"
                  :sources="[room.source]"
                  compact
                />
              </li>
            </ol>
            <!-- The whole count, said where it is used. -->
            <p class="pt-2 text-meta text-faint">
              {{ counted }} Times are the publishers' own.
            </p>
          </section>
        </div>
      </div>
    </UContainer>
  </div>
</template>

<script setup lang="ts">
// One story: every report of the event, each linking out to its publisher, and beside them
// where the newsrooms reporting it sit, left to right (StoryLean), and who reported it when.
// Under the headline, when the reports came (StoryTimeline). This is where the lists lead, and
// the only place a reader leaves the site from.
import type { Article } from '#shared/utils/articles'
import type { StoryResponse } from '#shared/utils/stories'
import { STORY_ID, headlineKey } from '#shared/utils/stories'

definePageMeta({
  validate: route => STORY_ID.test(String(route.params.id))
})

const id = String(useRoute().params.id)
// Before the await below: the clock hooks into the component's life.
const { now, setFrom } = useClock()

const { data, error, refresh } = await useFetch<StoryResponse>(`/api/stories/${id}`, { key: `story:${id}` })
if (error.value || !data.value) {
  throw createError({ statusCode: error.value?.statusCode ?? 500, statusMessage: error.value?.statusMessage ?? 'The story did not load', fatal: true })
}
// The story became part of another: its address leads there.
if (data.value.story.id !== id) {
  await navigateTo(`/story/${data.value.story.id}`, { redirectCode: 301, replace: true })
}
setFrom(data.value.now)

const story = computed(() => data.value?.story)
const reports = computed(() => (story.value?.articles ?? []).filter(a => !isOfficial(a.source)))
const statements = computed(() => (story.value?.articles ?? []).filter(a => isOfficial(a.source)))
/** When the first newsroom had it; for a story of statements alone, the first of those. */
const firstAt = computed(() => Math.min(...(reports.value.length ? reports.value : statements.value).map(a => a.at)))

/** Each newsroom once, by its first report: who had the story when. */
const newsrooms = computed(() => {
  const rooms = new Map<string, { source: string, at: number, reports: number }>()
  for (const article of reports.value) {
    const room = rooms.get(article.source)
    if (room) {
      room.at = Math.min(room.at, article.at)
      room.reports++
    }
    else {
      rooms.set(article.source, { source: article.source, at: article.at, reports: 1 })
    }
  }
  return [...rooms.values()]
    .sort((a, b) => a.at - b.at || a.source.localeCompare(b.source))
})

/** The other newsrooms that ran this report's headline word for word: the same wire copy. */
function sameAs(article: Article): string[] {
  const key = headlineKey(article.headline)
  return [...new Set(reports.value
    .filter(other => other.source !== article.source && headlineKey(other.headline) === key)
    .map(other => sourceName(other.source)))]
}

const counted = computed(() => {
  const rooms = newsrooms.value.length
  const coverage = story.value?.coverage ?? 0
  return rooms > coverage
    ? `Counted as ${coverage}: newsrooms that ran the same headline ran the same wire copy, and count once.`
    : 'Each newsroom counts once, however many reports it filed.'
})

const visibility = useDocumentVisibility()
useIntervalFn(async () => {
  if (visibility.value !== 'visible') return
  await refresh()
  now.value = Date.now()
}, 5 * 60_000)

useSeoMeta({
  title: () => story.value?.articles[0]?.headline ?? 'Story',
  description: () => `${story.value?.coverage ?? 0} newsrooms, ${reports.value.length} reports: every report of this story, linked to its publisher.`
})
</script>
