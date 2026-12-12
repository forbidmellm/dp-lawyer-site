<script setup lang="ts">
const isOpen = ref(false)
const toggle = ref<HTMLButtonElement | null>(null)
const links = [
  { label: 'Практика', href: '/#practice' },
  { label: 'Обо мне', href: '/#about' },
  { label: 'Публикации', href: '/#publications' },
  { label: 'Контакты', href: '/#contacts' },
]

function closeMenu(restoreFocus = false): void {
  isOpen.value = false
  if (restoreFocus) toggle.value?.focus()
}
</script>

<template>
  <header class="site-header" @keydown.esc="closeMenu(true)">
    <nav class="navigation" aria-label="Основная навигация">
      <NuxtLink class="navigation-brand" to="/" @click="closeMenu()">
        ПОДОПРИГОРА<span class="navigation-dot">.</span>
      </NuxtLink>
      <button
        ref="toggle"
        class="navigation-toggle"
        type="button"
        :aria-expanded="isOpen"
        aria-controls="navigation-links"
        :aria-label="isOpen ? 'Закрыть меню' : 'Открыть меню'"
        @click="isOpen = !isOpen"
      >
        <span />
        <span />
      </button>
      <div
        id="navigation-links"
        class="navigation-links"
        :class="{ 'is-open': isOpen }"
      >
        <NuxtLink
          v-for="link in links"
          :key="link.href"
          :to="link.href"
          @click="closeMenu()"
        >
          {{ link.label }}
        </NuxtLink>
      </div>
    </nav>
  </header>
</template>
