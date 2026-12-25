// news.klonow.ski. Everything shared with the rest of the suite (Nuxt UI, ESLint and VueUse,
// the terminal theme, fonts, the Cloudflare preset, the dev server's host and TLS, lint style)
// comes from the base layer, the @klonowski/base package (github.com/jimklonowski/base.klonow.ski);
// this file holds only what is the news app's own.
import { SCHEDULED_TASKS } from './server/schedule'

export default defineNuxtConfig({
  extends: ['@klonowski/base'],

  devtools: { enabled: true },

  app: {
    head: {
      // The front page, three ways: the .ico for whatever asks for /favicon.ico, the SVG for
      // browsers that take one, the PNG for a phone's home screen.
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ]
    }
  },

  // Tailwind, Nuxt UI, then the layer's theme (see the file).
  css: ['~/assets/css/main.css'],

  // Kept equal to wrangler.jsonc compatibility_date.
  compatibilityDate: '2026-10-01',

  // The Cloudflare preset is the layer's. The feeds are read by a task on a schedule
  // (server/tasks/news/ingest.ts); the crons must match wrangler.jsonc, see server/schedule.ts.
  nitro: {
    experimental: { tasks: true },
    scheduledTasks: SCHEDULED_TASKS
  },

  // The publishers' marks (OutletMark.vue): one SVG per source, in this app's own files. A
  // mark's name is made from a source's id as the page is drawn, which the scanner cannot
  // read, so the whole folder goes into the client bundle. The layer's rule holds: nothing is
  // fetched from api.iconify.design.
  icon: {
    customCollections: [{ prefix: 'outlet', dir: './app/assets/outlets' }],
    clientBundle: { includeCustomCollections: true }
  }
})
