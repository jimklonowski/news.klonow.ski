<template>
  <!-- A place of one size whether or not the source has a mark, so the names after it stand in
       a column. As tall as a line of the text it is set in, with the mark in the middle: beside
       a line it is level with it, and in a row of its own it sits on the first line. Sized in
       `em` of the type ramp, so it grows with the reader's text size. -->
  <span
    class="inline-flex h-lh shrink-0 items-center align-top"
    aria-hidden="true"
  >
    <!-- Wider than it is tall: a mark that is a word (BBC, NPR, WSJ) gets the width, a round
         or square one the height, and each keeps its own shape in the middle. -->
    <span class="flex h-[1.2em] w-[1.6em] text-prose leading-none">
      <UIcon
        v-if="hasMark(source)"
        :name="`outlet:${source}`"
        class="size-full mask-contain mask-center"
      />
    </span>
  </span>
</template>

<script setup lang="ts">
// A publisher's mark before its name, in a list and on a story's page (app/assets/outlets, one
// SVG per source id; the owner's decision, 2026-12-24). It is drawn in the color of the text
// around it, never the publisher's own: color here says what a row is read for, and a mark is
// not that. The name stays beside it and is what a screen reader is given, so the mark is
// hidden from one.
defineProps<{
  /** The source's id. */
  source: string
}>()
</script>
