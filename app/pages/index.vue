<script setup lang="ts">
import type { z } from 'zod'
import type { settingsSchema } from '~~/shared/schemas/settings'
import ContactForm from '~/components/forms/ContactForm.vue'
type Settings = z.infer<typeof settingsSchema>
type Preview = {
  slug: string
  title: string
  summary: string
  image?: string | null
}
const { data: practices, error: practiceError } = await useFetch<Preview[]>(
  '/api/practice',
  { query: { limit: 6 } },
)
const { data: cases, error: casesError } = await useFetch<Preview[]>(
  '/api/cases',
  { query: { limit: 3 } },
)
const { data: publications, error: publicationsError } = await useFetch<
  Preview[]
>('/api/publications', { query: { limit: 3 } })
const { data: settings, error: settingsError } =
  await useFetch<Settings>('/api/settings')
if (
  practiceError.value ||
  casesError.value ||
  publicationsError.value ||
  settingsError.value
)
  throw createError({
    status: 500,
    statusText: 'Не удалось загрузить материалы',
  })
useSeoMeta({
  title: settings.value?.seoTitle || 'Подопригора Дмитрий Андреевич — юрист',
  ogTitle: settings.value?.seoTitle || 'Подопригора Дмитрий Андреевич — юрист',
  ogDescription:
    settings.value?.seoDescription ||
    'Юридическая практика. Защита интересов. Решение сложных правовых вопросов.',
  description:
    settings.value?.seoDescription ||
    'Юридическая практика. Защита интересов. Решение сложных правовых вопросов.',
})
</script>

<template>
  <main id="main-content">
    <section class="hero page-width" aria-labelledby="hero-title">
      <div class="hero-content">
        <p class="eyebrow">
          ПОДОПРИГОРА ДМИТРИЙ АНДРЕЕВИЧ <span> / </span> ЮРИСТ
        </p>
        <h1 id="hero-title">
          <template v-if="settings?.slogan">{{
            settings.slogan
          }}</template><template v-else
            >СТАНЬ<br /><span class="hero-title-muted"
              >НЕУЯЗВИМЕЕ.</span
            ></template
          >
        </h1>
        <div class="hero-bottom">
          <p>
            Юридическая практика. Защита интересов.<br />Решение сложных
            правовых вопросов.
          </p>
          <a class="button" href="#contacts"
            >Обсудить ситуацию <span aria-hidden="true">↗</span></a
          >
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <span>ПРАВО / ПОЗИЦИЯ / ЗАЩИТА</span>
      </div>
      <div class="hero-foot">
        <span>ЮРИДИЧЕСКАЯ ПРАКТИКА</span><span>РОССИЯ ↓</span>
      </div>
    </section>

    <section
      id="practice"
      class="section page-width"
      aria-labelledby="practice-title"
    >
      <div class="section-heading">
        <p class="eyebrow">01 / НАПРАВЛЕНИЯ</p>
        <h2 id="practice-title">Практика<span class="accent">.</span></h2>
        <p>
          Правовые вопросы требуют внимательного подхода к деталям и
          обстоятельствам.
        </p>
      </div>
      <p v-if="!practices?.length">
        Направления практики пока не опубликованы.
      </p>
      <div v-else class="practice-grid">
        <NuxtLink
          v-for="(practice, index) in practices"
          :key="practice.slug"
          :to="`/practice/${practice.slug}`"
          class="practice-card glass-card"
        >
          <img
            v-if="practice.image"
            class="practice-image"
            :src="practice.image"
            :alt="practice.title"
            loading="lazy"
          /><span class="card-number">0{{ index + 1 }}</span>
          <h3>{{ practice.title }}</h3>
        </NuxtLink>
      </div>
    </section>

    <section
      id="about"
      class="section page-width about"
      aria-labelledby="about-title"
    >
      <div class="about-visual">
        <img
          v-if="settings?.photoId"
          :src="`/api/media/${settings.photoId}`"
          :alt="settings.fullName || 'Фотография юриста'"
        /><span v-else aria-hidden="true"
          >ПОДОПРИГОРА<br />ДМИТРИЙ<br />АНДРЕЕВИЧ</span
        >
      </div>
      <div class="about-copy">
        <p class="eyebrow">02 / ОБО МНЕ</p>
        <h2 id="about-title">
          Личная позиция.<br /><span class="muted">Правовая защита.</span>
        </h2>
        <p class="about-name about-text">
          {{ settings?.fullName || 'Подопригора Дмитрий Андреевич' }}
        </p>
        <p class="about-text">
          Юрист. Юридическая практика и защита интересов доверителей.
        </p>
        <p v-if="settings?.biography" class="about-text">
          {{ settings.biography }}
        </p>
        <p v-else class="note about-text">
          Подробная информация будет добавлена после её подтверждения.
        </p>
      </div>
    </section>

    <section
      id="cases"
      class="section dark-section"
      aria-labelledby="cases-title"
    >
      <div class="page-width">
        <p class="eyebrow">03 / СУДЕБНАЯ ПРАКТИКА</p>
        <div class="dark-heading">
          <h2 id="cases-title">
            За каждым делом —<br /><span class="dark-heading-muted"
              >человек и его история.</span
            >
          </h2>
          <p v-if="!cases?.length">
            Материалы судебной практики пока не опубликованы.
          </p>
          <div v-else>
            <p v-for="item in cases" :key="item.slug">
              <NuxtLink :to="`/cases/${item.slug}`"
                >{{ item.title }} ↗</NuxtLink
              >
            </p>
            <NuxtLink to="/cases">Все дела →</NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <section
      id="publications"
      class="section page-width publications"
      aria-labelledby="publications-title"
    >
      <div class="section-heading">
        <p class="eyebrow">04 / ПУБЛИКАЦИИ</p>
        <h2 id="publications-title">
          Мысли о праве<span class="accent">.</span>
        </h2>
        <p v-if="!publications?.length">Публикации пока не добавлены.</p>
        <NuxtLink v-else to="/publications">Все публикации →</NuxtLink>
      </div>
      <div v-if="publications?.length" class="content-list">
        <NuxtLink
          v-for="item in publications"
          :key="item.slug"
          :to="`/publications/${item.slug}`"
          class="content-list-item glass-card"
          ><img
            v-if="item.image"
            :src="item.image"
            :alt="item.title"
            loading="lazy"
          />
          <h3>{{ item.title }}</h3>
          <p>{{ item.summary }}</p></NuxtLink
        >
      </div>
      <div v-else class="publication-empty">
        <span>ЗАКОНОДАТЕЛЬСТВО</span><span>ПРАКТИКА</span
        ><span>КОММЕНТАРИИ</span>
      </div>
    </section>

    <section
      id="contacts"
      class="section contact-section"
      aria-labelledby="contacts-title"
    >
      <div class="page-width">
        <p class="eyebrow">05 / КОНТАКТЫ</p>
        <div class="contact-layout">
          <h2 id="contacts-title">
            Обсудим<br />вашу ситуацию<span class="accent">.</span>
          </h2>
          <div>
            <p v-if="!settings?.phone && !settings?.telegram && !settings?.vk">
              Контактные данные и форма обращения будут доступны после их
              настройки.
            </p>
            <div v-else class="contact-links">
              <a
                v-if="settings?.phone"
                :href="`tel:${settings.phone.replace(/[^+0-9]/g, '')}`"
                >{{ settings.phone }}</a><a
                v-if="settings?.telegram"
                :href="settings.telegram"
                rel="noopener noreferrer"
                >Telegram ↗</a
              ><a
                v-if="settings?.vk"
                :href="settings.vk"
                rel="noopener noreferrer"
                >VK ↗</a
              >
            </div>
            <ContactForm /><span class="contact-label"
              >ПОДОПРИГОРА / ЮРИСТ</span
            >
          </div>
        </div>
        <footer>
          <span>ПОДОПРИГОРА ДМИТРИЙ АНДРЕЕВИЧ</span
          ><a href="#main-content">НАВЕРХ ↑</a>
        </footer>
      </div>
    </section>
  </main>
</template>
