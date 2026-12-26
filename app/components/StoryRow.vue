<template>
  <!-- The whole row leads to the story (the headline's link is stretched over it), and says so
       under a pointer: the hover face reaches into the page's gutter, so the text keeps its
       edge. `isolate` keeps that face behind this row's text and nothing else's. -->
  <li class="relative isolate flex flex-col gap-1 border-b border-line-soft py-2.5 before:absolute before:inset-y-0 before:-inset-x-3 before:-z-10 before:transition-colors hover:before:bg-row-hover">
    <!-- A story more than one newsroom reports: a rule in the gutter, so that down a page of
         single reports these are what the eye lands on. -->
    <span
      v-if="wide"
      class="absolute inset-y-2.5 -left-3 w-0.5 bg-accent"
      aria-hidden="true"
    />
    <span class="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-label tracking-[0.06em] text-muted uppercase">
      <!-- The mark first, so down a list the marks are one column and the ages another. -->
      <span><OutletMark
        :source="lead.source"
        class="mr-1.5"
      /><StoryAge
        :at="story.at"
        :now="now"
      /> · {{ sourceName(lead.source) }}</span>
      <span
        v-if="isOfficial(lead.source)"
        class="tui-chip text-micro"
      >primary source</span>
      <!-- Above the headline's stretched link, like the scale below: each is its own target. -->
      <NuxtLink
        v-for="id in sections"
        :key="id"
        :to="`/${id}`"
        class="tap relative z-10 text-accent transition-colors hover:text-accent-hover"
      >{{ sectionLabel(id) }}</NuxtLink>
      <!-- How widely it is reported, and by whom from left to right. Together, so that on a
           narrow screen they wrap as one. -->
      <span class="ml-auto flex flex-wrap items-baseline justify-end gap-x-2.5 gap-y-1">
        <StoryGained
          :story="story"
          :now="now"
        />
        <span
          v-if="wide"
          class="tui-chip tui-chip-fill"
        >{{ story.coverage }} newsrooms</span>
        <LeanMeter
          class="relative z-10"
          :sources="sources"
        />
      </span>
    </span>

    <!-- To the story's own page, where every report of it is linked. The headline is the
         feed's text, shown as text. One the reader has opened goes quiet: that is the browser's
         own memory of its links, and nothing of it reaches this site. -->
    <NuxtLink
      :to="`/story/${story.id}`"
      class="text-prose transition-colors after:absolute after:inset-0 visited:text-muted hover:text-accent"
      :class="wide ? 'font-medium text-hi' : 'text-body'"
    >{{ lead.headline }}</NuxtLink>

    <!-- The same event as the others tell it: each source's newest headline, so the difference
         in how they put it is on the page. A few of them: a story reported for days would
         otherwise fill it. -->
    <ul
      v-if="under.shown.length || under.cut"
      class="mt-0.5 flex flex-col gap-1 border-l border-line-accent pl-2.5"
    >
      <li
        v-for="article in under.shown"
        :key="article.url"
        class="flex gap-x-1.5 text-small leading-snug"
      >
        <!-- The mark in a column of its own: a headline that wraps comes back to the name's
             edge, not under the mark. -->
        <OutletMark
          :source="article.source"
          class="text-muted"
        />
        <span class="min-w-0">
          <span class="mr-1.5 text-label tracking-[0.06em] text-muted uppercase">{{ sourceName(article.source) }}</span>
          <span
            v-if="isOfficial(article.source)"
            class="tui-chip mr-1.5 text-micro tracking-[0.06em] uppercase"
          >primary source</span>
          <span class="text-dim">{{ article.headline }}</span>
        </span>
      </li>
      <!-- Words, not a control: the row's own link already leads to the rest. -->
      <li
        v-if="under.cut"
        class="text-label tracking-[0.06em] text-muted uppercase"
      >
        <template v-if="under.moreSources">
          + {{ under.moreSources }} more sources ·
        </template>
        {{ story.articles.length }} headlines in all
      </li>
    </ul>
  </li>
</template>

<script setup lang="ts">
// One story in a list: its newest report, and under it a few other sources' (rowReports).
// Beside its line of facts, where the newsrooms reporting it sit, left to right (LeanMeter).
// The row leads to the story's page; nothing in it leaves the site.
//
// The accent is kept for what a row is read for: an age that is fresh, a section, and a story
// that more than one newsroom reports (its rule, its count, its headline at full strength). A
// single report is set a step quieter.
import type { SectionId } from '#shared/utils/sections'
import type { Story } from '#shared/utils/stories'
import { rowReports } from '#shared/utils/stories'

const props = defineProps<{
  story: Story
  /** What ages are counted from, in epoch milliseconds. */
  now: number
  /** The section whose page this is: not repeated on every row. */
  section?: SectionId
}>()

const lead = computed(() => props.story.articles[0]!)
const under = computed(() => rowReports(props.story))
const sources = computed(() => props.story.articles.map(a => a.source))
const sections = computed(() => props.story.sections.filter(id => id !== props.section))
/** Reported by more than one newsroom. */
const wide = computed(() => props.story.coverage > 1)
</script>
