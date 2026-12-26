<script setup lang="ts">
import ArrowIcon from '~/components/ui/ArrowIcon.vue'
type Legal = { version: string }
const { data: legalResponse } = await useFetch<{ document: Legal | null }>(
  '/api/legal',
)
const preview =
  useRuntimeConfig().public.siteUrl.startsWith('http://') && !import.meta.dev
const legal = computed(() => legalResponse.value?.document ?? null)
const form = reactive({
  name: '',
  contact: '',
  message: '',
  consent: false,
  website: '',
})
const pending = ref(false)
const result = ref('')
const resultKind = ref<'success' | 'error'>('success')
async function submit(): Promise<void> {
  if (!legal.value) return
  pending.value = true
  result.value = ''
  try {
    await $fetch('/api/inquiries', {
      method: 'POST',
      body: { ...form, version: legal.value.version },
    })
    resultKind.value = 'success'
    Object.assign(form, {
      name: '',
      contact: '',
      message: '',
      consent: false,
      website: '',
    })
    result.value = 'Обращение отправлено.'
  } catch {
    resultKind.value = 'error'
    result.value =
      'Не удалось отправить обращение. Проверьте поля и попробуйте позже.'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="contact-form-wrap">
    <p v-if="preview">
      Форма обращения будет доступна после подключения HTTPS.
    </p>
    <p v-else-if="!legal">
      Форма обращения будет доступна после публикации документов об обработке
      данных.
    </p>
    <form v-else class="contact-form" @submit.prevent="submit">
      <label
        >Имя<input
          v-model="form.name"
          required
          maxlength="120"
          autocomplete="name"
      /></label>
      <label
        >Контакт для ответа<input
          v-model="form.contact"
          required
          minlength="3"
          maxlength="200"
          autocomplete="email"
      /></label>
      <label
        >Ваш вопрос<textarea
          v-model="form.message"
          required
          minlength="5"
          maxlength="5000"
        />
      </label>
      <div class="honeypot" aria-hidden="true">
        <label
          >Сайт<input v-model="form.website" tabindex="-1" autocomplete="off"
        /></label>
      </div>
      <label class="consent-check"
        ><input
          v-model="form.consent"
          class="consent-input"
          type="checkbox"
          required /><span class="consent-copy"
          ><span>Даю</span>
          <NuxtLink class="consent-document-link" to="/consent" target="_blank"
            >согласие на обработку персональных данных
            <ArrowIcon /></NuxtLink></span
      ></label>
      <NuxtLink class="consent-document-link" to="/privacy" target="_blank"
        >Политика обработки персональных данных <ArrowIcon
      /></NuxtLink>
      <div v-if="result" class="form-result" role="status" aria-live="polite">
        <svg
          v-if="resultKind === 'success'"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="m5 12 4 4L19 6"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <p>{{ result }}</p>
      </div>
      <button class="button contact-submit" type="submit" :disabled="pending">
        {{ pending ? 'Отправка…' : 'Задать вопрос' }}
      </button>
    </form>
  </div>
</template>
