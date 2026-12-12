<script setup lang="ts">
withDefaults(
  defineProps<{ direction?: 'up' | 'left' | 'right' | 'external' }>(),
  {
    direction: 'external',
  },
)
</script>

<template>
  <svg
    class="button-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-if="direction === 'external'" d="M7 17 17 7M8 7h9v9" />
    <path
      v-else-if="direction === 'right'"
      d="M4 12h15m-6.5-6.5L19 12l-6.5 6.5"
    />
    <path v-else-if="direction === 'left'" d="M20 12H5m6.5 6.5L5 12l6.5-6.5" />
    <path v-else d="M12 20V5m-6.5 6.5L12 5l6.5 6.5" />
  </svg>
</template>
