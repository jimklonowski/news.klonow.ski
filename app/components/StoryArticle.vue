<template>
  <!-- The whole row is the link out (the headline's, stretched over it), with the same hover
       face as a row of a list. -->
  <li class="group relative isolate flex flex-col gap-1 border-b border-line-soft py-2.5 before:absolute before:inset-y-0 before:-inset-x-3 before:-z-10 before:transition-colors hover:before:bg-row-hover">
    <span class="flex flex-wrap items-baseline gap-x-2 text-label tracking-[0.06em] text-muted uppercase">
      <!-- The mark with the name, as in a list: down the reports the marks are one column. -->
      <span class="font-medium text-body"><OutletMark
        :source="article.source"
        class="mr-1.5 text-muted"
      />{{ sourceName(article.source) }}</span>
      <StoryAge
        :at="article.at"
        :now="now"
      />
      <span
        v-if="isOfficial(article.source)"
        class="tui-chip text-micro"
      >primary source</span>
      <span
        v-if="sameAs?.length"
        class="text-faint"
      >same headline as {{ sameAs.join(', ') }}</span>
    </span>

    <!-- Out to the publisher, in a new tab, without saying where the reader came from. The
         headline is the feed's text, shown as text. A report the reader has opened goes quiet:
         the browser's own memory of its links, nothing this site is told. -->
    <a
      :href="article.url"
      target="_blank"
      rel="noopener noreferrer"
      class="text-prose text-hi transition-colors after:absolute after:inset-0 visited:text-muted hover:text-accent"
    >{{ article.headline }}<span
      aria-hidden="true"
      class="text-faint transition-colors group-hover:text-accent"
    > ↗</span><span class="sr-only"> (opens {{ sourceName(article.source) }} in a new tab)</span></a>
  </li>
</template>

<script setup lang="ts">
// One report on a story's page: who published it, when, and its headline, which is the link to
// the publisher's own page.
import type { Article } from '#shared/utils/articles'

defineProps<{
  article: Article
  /** What ages are counted from, in epoch milliseconds. */
  now: number
  /** The other newsrooms that ran the same headline, by name. */
  sameAs?: string[]
}>()
</script>
