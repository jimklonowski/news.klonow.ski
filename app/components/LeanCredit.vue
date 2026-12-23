<template>
  <!-- Whose ratings these are, and that they are not this site's. The slot is how the sentence
       opens: what the ratings are used for where this stands. -->
  <p class="text-meta text-faint">
    <slot /> the rating of its news reporting in the
    <a
      href="https://www.allsides.com/media-bias/ratings"
      target="_blank"
      rel="noopener noreferrer"
      class="tap text-muted underline decoration-line underline-offset-2 transition-colors hover:text-accent"
    >AllSides Media Bias Ratings™<span class="sr-only"> (opens allsides.com in a new tab)</span></a>
    as of {{ LEANS_AS_OF }} (CC BY-NC 4.0). The ratings are theirs; this site rates nobody.
  </p>
</template>

<script setup lang="ts">
// The credit that goes wherever a rating is shown (StoryLean, and a page of LeanMeters): the
// ratings' licence asks for it, and the reader is owed knowing whose judgement it is.
</script>
