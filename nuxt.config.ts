import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  runtimeConfig: { public: { siteUrl: '' } },
  modules: ['@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [
      {
        name: 'vite-css-options-compatibility',
        config(config) {
          if (config.css) Reflect.deleteProperty(config.css, 'devSourcemap')
        },
      },
      tailwindcss(),
    ],
    build: { sourcemap: false },
  },
  typescript: {
    strict: true,
    tsConfig: {
      compilerOptions: {
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        noImplicitReturns: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        noFallthroughCasesInSwitch: true,
      },
    },
  },
  sourcemap: { client: false, server: false },
  devtools: { enabled: false },
})
