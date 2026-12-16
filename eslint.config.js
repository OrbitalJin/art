import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import noUseEffectHacks from './eslint-rules/no-useeffect-hacks.js'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      local: noUseEffectHacks,
    },
    rules: {
      // Effects are for external systems, not for reconciling React state with
      // React state. This bans the derived-state-in-effect shapes we keep
      // reaching for (see eslint-rules/no-useeffect-hacks.js).
      'local/no-useeffect-hacks': 'error',
      'react-hooks/no-deriving-state-in-effects': 'error',
    },
  },
  {
    // Tool renderers are data modules: each exports a `renderer` descriptor
    // next to the Summary/Detail components it references, so the fast-refresh
    // "only export components" rule does not apply.
    files: ['src/components/chat/messages/tools/renderers/**/*.tsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    // The settings layout exports the shared class tokens its tabs compose
    // with, next to the page/section components that use them.
    files: ['src/components/settings/tabs/settings-layout.tsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    // Contexts pair a provider with the hooks that read it; the rule is about
    // component modules, not context modules.
    files: ['src/contexts/**/*.tsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
])
