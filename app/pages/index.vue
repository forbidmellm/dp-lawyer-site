<script setup lang="ts">
import type { z } from 'zod'
import type { settingsSchema } from '~~/shared/schemas/settings'
import ContactForm from '~/components/forms/ContactForm.vue'
import ArrowDownIcon from '~/components/ui/ArrowDownIcon.vue'
import ArrowIcon from '~/components/ui/ArrowIcon.vue'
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
            >Обсудить ситуацию <ArrowDownIcon
          /></a>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <span>ПРАВО / ПОЗИЦИЯ / ЗАЩИТА</span>
      </div>
      <div class="hero-foot">
        <span>ЮРИДИЧЕСКАЯ ПРАКТИКА</span>
      </div>
    </section>

    <section
      id="practice"
      class="section page-width"
      aria-labelledby="practice-title"
    >
      <div class="section-heading">
        <p class="eyebrow">НАПРАВЛЕНИЯ</p>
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
          v-for="practice in practices"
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
          />
          <span class="practice-arrow"><ArrowIcon /></span>
          <div class="practice-card-copy">
            <h3>{{ practice.title }}</h3>
            <p v-if="practice.summary">{{ practice.summary }}</p>
          </div>
        </NuxtLink>
      </div>
    </section>

    <section
      id="about"
      class="section page-width about"
      aria-labelledby="about-title"
    >
      <div
        class="about-visual"
        :class="{ 'about-visual-placeholder': !settings?.photoId }"
      >
        <img
          v-if="settings?.photoId"
          :src="`/api/media/${settings.photoId}`"
          :alt="settings.fullName || 'Фотография юриста'"
        /><span v-else aria-hidden="true"
          >ПОДОПРИГОРА<br />ДМИТРИЙ<br />АНДРЕЕВИЧ</span
        >
      </div>
      <div class="about-copy">
        <p class="eyebrow">ОБО МНЕ</p>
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
        <p class="eyebrow">СУДЕБНАЯ ПРАКТИКА</p>
        <div class="dark-heading">
          <h2 id="cases-title">
            За каждым делом —<br /><span class="dark-heading-muted"
              >человек и его история.</span
            >
          </h2>
          <p v-if="!cases?.length">
            Материалы судебной практики пока не опубликованы.
          </p>
          <div v-else class="case-preview-list">
            <NuxtLink
              v-for="item in cases"
              :key="item.slug"
              :to="`/cases/${item.slug}`"
              class="case-preview"
            >
              <span>{{ item.title }}</span><ArrowIcon />
            </NuxtLink>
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
        <p class="eyebrow">ПУБЛИКАЦИИ</p>
        <h2 id="publications-title">
          Мысли о праве<span class="accent">.</span>
        </h2>
        <p v-if="!publications?.length">Публикации пока не добавлены.</p>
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
        <div class="contact-layout">
          <h2 id="contacts-title">Обсудим вашу ситуацию.</h2>
          <div class="contact-details">
            <p
              v-if="
                !settings?.phone &&
                !settings?.telegram &&
                !settings?.vk &&
                !settings?.max &&
                !settings?.instagram
              "
            >
              Контактные данные будут доступны после их настройки.
            </p>
            <div v-else class="contact-links">
              <a
                v-if="settings?.phone"
                class="contact-link"
                :href="`tel:${settings.phone.replace(/[^+0-9]/g, '')}`"
                ><svg
                  class="contact-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.69 2.8a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.28-1.28a2 2 0 0 1 2.11-.45c.9.33 1.84.56 2.8.69A2 2 0 0 1 22 16.92z"
                  /></svg
                >{{ settings.phone }}</a
              ><a
                v-if="settings?.telegram"
                class="contact-link"
                :href="settings.telegram"
                rel="noopener noreferrer"
                ><img
                  class="contact-icon"
                  src="/icons/telegram.svg"
                  alt=""
                  aria-hidden="true" />Telegram <ArrowIcon /></a
              ><a
                v-if="settings?.vk"
                class="contact-link"
                :href="settings.vk"
                rel="noopener noreferrer"
                ><img
                  class="contact-icon"
                  src="/icons/vk.svg"
                  alt=""
                  aria-hidden="true" />VK <ArrowIcon /></a
              ><a
                v-if="settings?.max"
                class="contact-link"
                :href="settings.max"
                rel="noopener noreferrer"
                ><img
                  class="contact-icon"
                  src="/icons/max.svg"
                  alt=""
                  aria-hidden="true" />MAX <ArrowIcon /></a
              ><a
                v-if="settings?.instagram"
                class="contact-link"
                :href="settings.instagram"
                aria-describedby="instagram-disclosure"
                rel="noopener noreferrer"
                ><img
                  class="contact-icon"
                  src="/icons/instagram.svg"
                  alt=""
                  aria-hidden="true" /><span
                  >Instagram<sup aria-hidden="true">*</sup></span
                >
                <ArrowIcon
              /></a>
            </div>
            <span class="contact-label">ПОДОПРИГОРА / ЮРИСТ</span>
          </div>
          <ContactForm class="contact-inquiry" />
        </div>
        <footer>
          <span>ПОДОПРИГОРА ДМИТРИЙ АНДРЕЕВИЧ</span
          ><a href="#main-content">НАВЕРХ <ArrowIcon direction="up" /></a>
        </footer>
        <p
          v-if="settings?.instagram"
          id="instagram-disclosure"
          class="instagram-disclosure"
        >
          * Instagram — продукт компании Meta Platforms Inc., признанной
          экстремистской организацией, деятельность которой запрещена на
          территории Российской Федерации.
        </p>
      </div>
    </section>
  </main>
</template>
