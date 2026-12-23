<template>
  <SuiteStatusLine>
    <!-- The reader's own date: the server's is not theirs, so this part waits for the browser. -->
    <ClientOnly>
      <time>{{ today }}</time>
      <template #fallback>
        <span aria-hidden="true">··· ····-··-··</span>
      </template>
    </ClientOnly>
    <template v-if="data">
      <span>feeds <b class="font-medium text-body">{{ data.feeds.read }}/{{ data.feeds.total }}</b></span>
      <span v-if="data.oldestRead">read within <b class="font-medium text-accent">{{ formatAge(data.oldestRead, now) }}</b></span>
      <span
        v-if="data.feeds.failing"
        class="font-medium text-warn"
      >{{ data.feeds.failing }} not answering</span>
    </template>
    <span
      v-if="error"
      class="font-medium text-warn"
    >not updating</span>
  </SuiteStatusLine>

  <UContainer class="flex flex-1 flex-col gap-6 py-4 sm:py-5.5">
    <h1 class="sr-only">
      {{ title }}
    </h1>

    <!-- Only when there is nothing to show at all; a later failed refresh leaves the page as it
         is and is said in the status line. -->
    <TuiDataState
      v-if="error && !data"
      :error="error"
      @retry="retry"
    />

    <!-- The stories, and beside them the most covered: a column of its own from `lg` up, and
         above the stories (cut to its first five) on anything narrower. -->
    <div
      v-else-if="data"
      class="grid items-start gap-x-7 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]"
    >
      <section
        class="flex min-w-0 flex-col gap-0.5"
        aria-label="Latest"
      >
        <TuiHeader
          as="h2"
          label="Latest"
          fill
        >
          newest first
        </TuiHeader>
        <ol v-if="stories.length">
          <StoryRow
            v-for="story in stories"
            :key="story.id"
            :story="story"
            :now="now"
            :section="section"
          />
        </ol>
        <p
          v-else
          class="py-2.5 text-small text-muted"
          role="status"
        >
          {{ data.feeds.read ? 'nothing here yet' : 'the feeds have not been read yet' }}
        </p>
        <div
          v-if="next"
          class="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1"
        >
          <button
            type="button"
            class="tui-btn"
            :disabled="loadingMore"
            @click="more"
          >
            {{ loadingMore ? 'reading…' : 'older' }}
          </button>
          <span
            v-if="moreFailed"
            class="text-meta text-warn"
            role="status"
          >that did not load; try again</span>
        </div>
        <!-- Said once on the page: beside the most covered when there are any, since that is
             read first at every width, and here when there are none. -->
        <LeanCredit
          v-if="stories.length && !data.covered.length"
          class="pt-2"
        >
          {{ MARKS }}
        </LeanCredit>
      </section>

      <section
        v-if="data.covered.length"
        class="flex min-w-0 flex-col gap-0.5 max-lg:order-first"
        aria-label="Most covered"
      >
        <TuiHeader
          as="h2"
          label="Most covered"
          fill
        >
          24h
        </TuiHeader>
        <ol class="max-lg:[&>li:nth-child(n+6)]:hidden">
          <li
            v-for="story in data.covered"
            :key="story.id"
            class="flex flex-col gap-1 border-b border-line-soft py-2.5"
          >
            <span class="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-label tracking-[0.06em] text-muted uppercase">
              <span class="tui-chip tui-chip-fill">{{ story.coverage }} newsrooms</span>
              <time :datetime="new Date(story.at).toISOString()">{{ formatAge(story.at, now) }}</time>
              <LeanMeter
                class="ml-auto"
                :sources="story.articles.map(a => a.source)"
              />
            </span>
            <NuxtLink
              :to="`/story/${story.id}`"
              class="text-hi transition-colors hover:text-accent"
            >{{ story.articles[0]!.headline }}</NuxtLink>
            <span class="text-label tracking-[0.06em] text-faint uppercase">{{ newsrooms(story) }}</span>
          </li>
        </ol>
        <!-- The whole ranking, said where it is used. -->
        <p class="pt-2 text-meta text-faint">
          Ranked by how many newsrooms report a story, then by time. Two that run the same headline count once.
        </p>
        <LeanCredit class="pt-1">
          {{ MARKS }}
        </LeanCredit>
      </section>
    </div>
  </UContainer>
</template>

<script setup lang="ts">
// A page of news: the front page, or one section's. The status line says how fresh it is; then
// the stories newest first, and the ones the most newsrooms carry, each with where its newsrooms
// sit from left to right (LeanMeter). Every headline here leads to its story's own page
// (/story/<id>); the publishers' pages are linked from there.
import type { SectionId } from '#shared/utils/sections'
import type { Story } from '#shared/utils/stories'

const props = defineProps<{
  /** None: the front page. */
  section?: SectionId
}>()

const title = computed(() => (props.section ? sectionLabel(props.section) : 'Front page'))

const { data, error, stories, now, next, more, loadingMore, moreFailed, retry, ready } = useStories(props.section)
await ready

/** What a LeanMeter's marks are, as the credit for the ratings opens. */
const MARKS = 'Each mark on a scale is a newsroom reporting the story, placed from left (L) to right (R) by'

/** Who carries a story: `BBC · DW · NPR`. */
function newsrooms(story: Story): string {
  return [...new Set(story.articles.filter(a => !isOfficial(a.source)).map(a => sourceName(a.source)))].join(' · ')
}

/** `Tue 2026-12-22`, in the reader's time zone. */
const today = computed(() => {
  const d = new Date(now.value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
})
</script>
