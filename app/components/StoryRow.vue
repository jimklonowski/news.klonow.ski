<template>
  <li class="flex flex-col gap-1 border-b border-line-soft py-2.5">
    <span class="flex flex-wrap items-baseline gap-x-2 text-label tracking-[0.06em] text-muted uppercase">
      <span><time :datetime="new Date(story.at).toISOString()">{{ formatAge(story.at, now) }}</time> · {{ sourceName(lead.source) }}</span>
      <span
        v-if="isOfficial(lead.source)"
        class="border border-line-accent px-1 text-micro text-accent"
      >primary source</span>
      <NuxtLink
        v-for="id in sections"
        :key="id"
        :to="`/${id}`"
        class="tap text-faint transition-colors hover:text-accent"
      >{{ sectionLabel(id) }}</NuxtLink>
      <span
        v-if="story.coverage > 1"
        class="ml-auto font-medium text-accent"
      >{{ story.coverage }} newsrooms</span>
    </span>

    <!-- To the story's own page, where every report of it is linked. The headline is the
         feed's text, shown as text. -->
    <NuxtLink
      :to="`/story/${story.id}`"
      class="text-prose text-hi transition-colors hover:text-accent"
    >{{ lead.headline }}</NuxtLink>

    <!-- The same event as the others tell it: each newsroom's own headline, so the difference in
         how they put it is on the page. -->
    <ul
      v-if="others.length"
      class="mt-0.5 flex flex-col gap-1 border-l border-line pl-2.5"
    >
      <li
        v-for="article in others"
        :key="article.url"
        class="text-small leading-snug"
      >
        <span class="mr-1.5 text-label tracking-[0.06em] text-muted uppercase">{{ sourceName(article.source) }}</span>
        <span
          v-if="isOfficial(article.source)"
          class="mr-1.5 border border-line-accent px-1 text-micro tracking-[0.06em] text-accent uppercase"
        >primary source</span>
        <span class="text-dim">{{ article.headline }}</span>
      </li>
    </ul>
  </li>
</template>

<script setup lang="ts">
// One story in a list: its newest report, and under it every other report of the same event.
// The row leads to the story's page; nothing in it leaves the site.
import type { SectionId } from '#shared/utils/sections'
import type { Story } from '#shared/utils/stories'

const props = defineProps<{
  story: Story
  /** What ages are counted from, in epoch milliseconds. */
  now: number
  /** The section whose page this is: not repeated on every row. */
  section?: SectionId
}>()

const lead = computed(() => props.story.articles[0]!)
const others = computed(() => props.story.articles.slice(1))
const sections = computed(() => props.story.sections.filter(id => id !== props.section))
</script>
