<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number | string
    stroke?: number | string
  }>(),
  { size: 16, stroke: 2 },
)
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    class="shrink-0 animate-spin"
    role="status"
    aria-label="Cargando"
  >
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke="currentColor"
      :stroke-width="stroke"
      class="opacity-20"
    />
    <path
      d="M21 12a9 9 0 0 0-9-9"
      stroke="currentColor"
      :stroke-width="stroke"
      stroke-linecap="round"
    />
  </svg>
</template>
