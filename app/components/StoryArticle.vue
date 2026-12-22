<template>
  <li class="flex flex-col gap-1 border-b border-line-soft py-2.5">
    <span class="flex flex-wrap items-baseline gap-x-2 text-label tracking-[0.06em] text-muted uppercase">
      <span class="font-medium text-body">{{ sourceName(article.source) }}</span>
      <time :datetime="new Date(article.at).toISOString()">{{ formatAge(article.at, now) }}</time>
      <span
        v-if="isOfficial(article.source)"
        class="border border-line-accent px-1 text-micro text-accent"
      >primary source</span>
      <span
        v-if="sameAs?.length"
        class="text-faint"
      >same headline as {{ sameAs.join(', ') }}</span>
    </span>

    <!-- Out to the publisher, in a new tab, without saying where the reader came from. The
         headline is the feed's text, shown as text. -->
    <a
      :href="article.url"
      target="_blank"
      rel="noopener noreferrer"
      class="text-prose text-hi transition-colors hover:text-accent"
    >{{ article.headline }}<span
      aria-hidden="true"
      class="text-faint"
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
