<script setup lang="ts">
import { useSlots } from 'vue'
import UiIcon from './UiIcon.vue'
import { cn } from './utils'

withDefaults(
  defineProps<{
    label?: string
    /** Id del control asociado */
    for?: string
    hint?: string
    error?: string
    required?: boolean
    /** Texto alineado a la derecha de la etiqueta (p. ej. contador) */
    aside?: string
  }>(),
  {},
)

const slots = useSlots()
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div v-if="label || aside || slots.aside" class="flex items-baseline justify-between gap-3">
      <label
        v-if="label"
        :for="$props.for"
        class="text-[13px] font-medium text-text"
      >
        {{ label }}
        <span v-if="required" class="text-danger" aria-hidden="true">*</span>
      </label>
      <span v-if="aside || slots.aside" class="text-[11px] tabular-nums text-text-subtle">
        <slot name="aside">{{ aside }}</slot>
      </span>
    </div>

    <slot />

    <p
      v-if="error"
      :class="cn('flex items-start gap-1.5 text-[12px] font-medium text-danger')"
    >
      <UiIcon name="alert-circle" :size="13" class="mt-px" />
      <span>{{ error }}</span>
    </p>
    <p v-else-if="hint" class="text-[12px] leading-relaxed text-text-subtle">
      {{ hint }}
    </p>
  </div>
</template>
