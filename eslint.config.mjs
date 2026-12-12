import withNuxt from './.nuxt/eslint.config.mjs'
import tseslint from 'typescript-eslint'
import importPlugin from 'eslint-plugin-import-x'
import vueParser from 'vue-eslint-parser'

const typedRules = {
  ...tseslint.configs.strictTypeChecked
    .map((config) => config.rules)
    .reduce((all, rules) => ({ ...all, ...rules }), {}),
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-unused-vars': 'error',
  '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
  '@typescript-eslint/ban-ts-comment': [
    'error',
    { 'ts-ignore': true, 'ts-nocheck': true },
  ],
  '@typescript-eslint/no-unsafe-type-assertion': 'error',
  'import-x/no-duplicates': 'error',
}

export default withNuxt(
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: 'error',
    },
  },
  {
    files: ['**/*.ts', '**/*.vue'],
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['drizzle.config.ts'] },
        extraFileExtensions: ['.vue'],
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      'import-x': importPlugin,
    },
    rules: typedRules,
  },
  {
    files: ['**/*.vue'],
    rules: { 'vue/html-self-closing': ['error', { html: { void: 'always' } }] },
    languageOptions: {
      parser: vueParser,
      parserOptions: { parser: tseslint.parser },
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    plugins: { 'import-x': importPlugin },
    rules: { 'no-unused-vars': 'error', 'import-x/no-duplicates': 'error' },
  },
)
