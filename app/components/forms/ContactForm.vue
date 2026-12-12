<script setup lang="ts">
type Legal = { version: string }
const { data: legalResponse } = await useFetch<{ document: Legal | null }>(
  '/api/legal',
)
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
async function submit(): Promise<void> {
  if (!legal.value) return
  pending.value = true
  result.value = ''
  try {
    await $fetch('/api/inquiries', {
      method: 'POST',
      body: { ...form, version: legal.value.version },
    })
    Object.assign(form, {
      name: '',
      contact: '',
      message: '',
      consent: false,
      website: '',
    })
    result.value = 'Обращение отправлено.'
  } catch {
    result.value =
      'Не удалось отправить обращение. Проверьте поля и попробуйте позже.'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="contact-form-wrap">
    <p v-if="!legal">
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
          required
        /><span
          >Даю отдельное
          <NuxtLink to="/consent"
            >согласие на обработку персональных данных</NuxtLink
          >.
          <NuxtLink class="consent-link" to="/privacy"
            >Политика обработки данных</NuxtLink
          >.</span
        ></label
      >
      <p v-if="result" role="status">{{ result }}</p>
      <button class="button contact-submit" type="submit" :disabled="pending">
        {{ pending ? 'Отправка…' : 'Задать вопрос' }}
      </button>
    </form>
  </div>
</template>
