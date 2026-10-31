<script setup lang="ts">
import { computed, useSlots } from 'vue'
import UiIcon from './UiIcon.vue'
import UiIconButton from './UiIconButton.vue'
import type { IconName } from './icons'
import { cn } from './utils'

type Tone = 'info' | 'success' | 'warning' | 'danger' | 'neutral'

const props = withDefaults(
  defineProps<{
    tone?: Tone
    title?: string
    icon?: IconName
    /** Muestra el botón de cierre y emite `close` */
    dismissible?: boolean
    /** Variante sólida con acento lateral */
    bordered?: boolean
  }>(),
  { tone: 'info', bordered: true },
)

defineEmits<{ close: [] }>()
const slots = useSlots()

const tones: Record<Tone, { box: string; icon: string; accent: string; default: IconName }> = {
  info: {
    box: 'bg-info-soft text-info-soft-fg',
    icon: 'text-info',
    accent: 'bg-info',
    default: 'info',
  },
  success: {
    box: 'bg-success-soft text-success-soft-fg',
    icon: 'text-success',
    accent: 'bg-success',
    default: 'check-circle',
  },
  warning: {
    box: 'bg-warning-soft text-warning-soft-fg',
    icon: 'text-warning',
    accent: 'bg-warning',
    default: 'alert-triangle',
  },
  danger: {
    box: 'bg-danger-soft text-danger-soft-fg',
    icon: 'text-danger',
    accent: 'bg-danger',
    default: 'alert-circle',
  },
  neutral: {
    box: 'bg-surface-2 text-text',
    icon: 'text-text-muted',
    accent: 'bg-border-strong',
    default: 'info',
  },
}

const tone = computed(() => tones[props.tone])
</script>

<template>
  <div
    role="alert"
    :class="cn('relative flex gap-3 overflow-hidden rounded-xl px-4 py-3.5', tone.box)"
  >
    <span v-if="bordered" :class="cn('absolute inset-y-0 left-0 w-1', tone.accent)" />

    <UiIcon
      :name="icon ?? tone.default"
      :size="18"
      :class="cn('mt-px shrink-0', tone.icon, bordered && 'ml-1')"
    />

    <div class="min-w-0 flex-1">
      <p v-if="title" class="text-[13.5px] font-semibold">{{ title }}</p>
      <div
        v-if="slots.default"
        :class="cn('text-[13px] leading-relaxed opacity-90', title && 'mt-1')"
      >
        <slot />
      </div>
      <div v-if="slots.actions" class="mt-3 flex flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </div>

    <UiIconButton
      v-if="dismissible"
      icon="x"
      label="Cerrar aviso"
      size="xs"
      class="-mt-0.5 -mr-1 shrink-0 hover:bg-black/5 dark:hover:bg-white/10"
      @click="$emit('close')"
    />
  </div>
</template>
