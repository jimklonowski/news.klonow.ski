<template>
  <span
    v-if="gained >= GAINED_MIN"
    class="font-medium whitespace-nowrap text-ember"
    :title="`${gained} newsrooms began reporting this in the last hour`"
  >+{{ gained }} in 1h<span class="sr-only">: {{ gained }} newsrooms began reporting this in the last hour</span></span>
</template>

<script setup lang="ts">
// A story several newsrooms took up in the last hour (`gainedCoverage`), said in the one warm
// color of a list. It is a count of the publishers' own times: nothing a reader does is in it.
import type { Story } from '#shared/utils/stories'
import { GAINED_MIN } from '#shared/utils/stories'

const props = defineProps<{
  story: Story
  /** What ages are counted from, in epoch milliseconds. */
  now: number
}>()

const gained = computed(() => gainedCoverage(props.story.articles, props.now))
</script>
