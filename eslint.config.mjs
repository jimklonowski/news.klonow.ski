// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

// The rules and the stylistic choices come from the base layer's nuxt.config.ts (`eslint`).
export default withNuxt(
  {
    // Written by `wrangler types`: Cloudflare's own types and this Worker's bindings. Not ours
    // to lint.
    ignores: ['worker-configuration.d.ts']
  },
  {
    // That file declares the global `Env` and has no exports, so there is nothing to import:
    // server/utils/db.ts pulls it in with `/// <reference path>`, which the rule refuses by
    // default.
    rules: {
      '@typescript-eslint/triple-slash-reference': ['error', { lib: 'always', path: 'always', types: 'prefer-import' }]
    }
  }
)
