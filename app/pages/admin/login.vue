<script setup lang="ts">
const route = useRoute()
const username = ref('')
const password = ref('')
const errorMessage = ref('')
const pending = ref(false)
async function submit(): Promise<void> {
  errorMessage.value = ''
  pending.value = true
  try {
    const result = await $fetch('/api/auth/login', {
      method: 'POST',
      body: { username: username.value, password: password.value },
    })
    password.value = ''
    await navigateTo(
      result.mustChangePassword ? '/admin/change-password' : '/admin',
    )
  } catch {
    password.value = ''
    errorMessage.value =
      'Не удалось войти. Проверьте данные и попробуйте позже.'
  } finally {
    pending.value = false
  }
}
useSeoMeta({ title: 'Вход — управление сайтом', robots: 'noindex, nofollow' })
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <div class="admin-panel glass-card">
      <p class="eyebrow">УПРАВЛЕНИЕ САЙТОМ</p>
      <h1>Вход</h1>
      <p v-if="route.query.passwordChanged === '1'" role="status">
        Пароль изменён. Войдите заново.
      </p>
      <form class="admin-form" @submit.prevent="submit">
        <label
          >Имя пользователя<input
            v-model="username"
            name="username"
            autocomplete="username"
            required
            maxlength="64"
        /></label>
        <label
          >Пароль<input
            v-model="password"
            name="password"
            type="password"
            autocomplete="current-password"
            required
            maxlength="72"
        /></label>
        <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
        <button class="button" type="submit" :disabled="pending">
          {{ pending ? 'Вход…' : 'Войти' }}
        </button>
      </form>
    </div>
  </main>
</template>
