<template>
  <time
    :datetime="new Date(at).toISOString()"
    :class="{ 'font-medium text-accent': tone === 'fresh', 'text-faint': tone === 'old' }"
  >{{ formatAge(at, now) }}</time>
</template>

<script setup lang="ts">
// An age (`14m`), in the accent while it is fresh and faint once it is past a day (`ageTone`):
// down a list, what has just moved is what the eye finds.
const props = defineProps<{
  /** The time, in epoch milliseconds. */
  at: number
  /** What ages are counted from, in epoch milliseconds. */
  now: number
}>()

const tone = computed(() => ageTone(props.at, props.now))
</script>
