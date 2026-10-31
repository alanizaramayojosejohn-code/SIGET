<script setup lang="ts">
import UiIcon from './UiIcon.vue'
import UiIconButton from './UiIconButton.vue'
import type { IconName } from './icons'
import { cn } from './utils'
import { useToast, type ToastTone } from './useToast'

withDefaults(
  defineProps<{
    position?: 'top-right' | 'bottom-right' | 'top-center'
  }>(),
  { position: 'bottom-right' },
)

const { toasts, dismiss } = useToast()

const tones: Record<ToastTone, { icon: IconName; color: string; bar: string }> = {
  info: { icon: 'info', color: 'text-info', bar: 'bg-info' },
  success: { icon: 'check-circle', color: 'text-success', bar: 'bg-success' },
  warning: { icon: 'alert-triangle', color: 'text-warning', bar: 'bg-warning' },
  danger: { icon: 'alert-circle', color: 'text-danger', bar: 'bg-danger' },
  neutral: { icon: 'bell', color: 'text-text-muted', bar: 'bg-border-strong' },
}

const positions = {
  'top-right': 'top-4 right-4 items-end',
  'bottom-right': 'bottom-4 right-4 items-end',
  'top-center': 'top-4 left-1/2 -translate-x-1/2 items-center',
}
</script>

<template>
  <Teleport to="body">
    <div
      :class="
        cn(
          'pointer-events-none fixed z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2.5',
          positions[position],
        )
      "
    >
      <TransitionGroup
        enter-active-class="transition-all duration-300 ease-[var(--ease-premium)]"
        leave-active-class="transition-all duration-200 ease-in absolute"
        enter-from-class="translate-y-2 opacity-0 scale-95"
        leave-to-class="translate-x-4 opacity-0"
        move-class="transition-transform duration-200"
      >
        <div
          v-for="toast in toasts"
          :key="toast.id"
          role="status"
          class="pointer-events-auto relative flex w-full gap-3 overflow-hidden rounded-xl border border-border bg-surface p-3.5 shadow-lg"
        >
          <span :class="cn('absolute inset-y-0 left-0 w-1', tones[toast.tone].bar)" />

          <UiIcon
            :name="toast.icon ?? tones[toast.tone].icon"
            :size="18"
            :class="cn('mt-px ml-1 shrink-0', tones[toast.tone].color)"
          />

          <div class="min-w-0 flex-1">
            <p class="text-[13.5px] font-semibold text-text">{{ toast.title }}</p>
            <p
              v-if="toast.description"
              class="mt-0.5 text-[12.5px] leading-relaxed text-text-muted"
            >
              {{ toast.description }}
            </p>
            <button
              v-if="toast.action"
              type="button"
              class="mt-2 text-[12.5px] font-semibold text-accent underline-offset-2 hover:underline"
              @click="toast.action.onClick(); dismiss(toast.id)"
            >
              {{ toast.action.label }}
            </button>
          </div>

          <UiIconButton
            icon="x"
            label="Descartar"
            size="xs"
            class="-mt-0.5 -mr-1 shrink-0"
            @click="dismiss(toast.id)"
          />
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
