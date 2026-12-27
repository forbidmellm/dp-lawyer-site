<script setup lang="ts">
import { passwordPolicyError } from '../../../shared/password-policy'
const currentPassword = ref('')
const password = ref('')
const confirmation = ref('')
const errorMessage = ref('')
const pending = ref(false)
async function submit(): Promise<void> {
  errorMessage.value = ''
  const policyError = passwordPolicyError(password.value)
  if (policyError) {
    errorMessage.value = policyError
    return
  }
  if (password.value !== confirmation.value) {
    errorMessage.value = 'Новые пароли не совпадают.'
    return
  }
  if (password.value === currentPassword.value) {
    errorMessage.value = 'Новый пароль совпадает с текущим.'
    return
  }
  pending.value = true
  try {
    await $fetch('/api/auth/change-password', {
      method: 'POST',
      body: {
        currentPassword: currentPassword.value,
        password: password.value,
      },
    })
    await navigateTo('/admin/login?passwordChanged=1')
  } catch {
    errorMessage.value =
      'Не удалось изменить пароль. Проверьте текущий пароль и длину нового.'
  } finally {
    currentPassword.value = ''
    password.value = ''
    confirmation.value = ''
    pending.value = false
  }
}
async function logout(): Promise<void> {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await navigateTo('/admin/login')
}
useSeoMeta({ title: 'Смена пароля', robots: 'noindex, nofollow' })
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <div class="admin-panel glass-card">
      <h1>Смена пароля</h1>
      <p>После смены пароля войдите заново.</p>
      <form class="admin-form" @submit.prevent="submit">
        <label
          >Текущий пароль<input
            v-model="currentPassword"
            type="password"
            autocomplete="current-password"
            required
        /></label>
        <label
          >Новый пароль<input
            v-model="password"
            type="password"
            autocomplete="new-password"
            required
        /></label>
        <label
          >Повторите новый пароль<input
            v-model="confirmation"
            type="password"
            autocomplete="new-password"
            required
        /></label>
        <p>Не менее 12 символов и не более 72 байт UTF-8.</p>
        <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
        <button class="button" type="submit" :disabled="pending">
          Сохранить
        </button>
      </form>
      <button class="button" type="button" @click="logout">Выйти</button>
    </div>
  </main>
</template>
