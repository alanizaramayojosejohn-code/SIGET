<script setup lang="ts">
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import { cn } from './utils'
import { useTheme, type ThemeMode } from './useTheme'

withDefaults(
  defineProps<{
    /** `switch` alterna claro/oscuro; `segmented` ofrece las tres opciones */
    variant?: 'switch' | 'segmented'
    size?: 'sm' | 'md'
  }>(),
  { variant: 'switch', size: 'md' },
)

const { mode, isDark, setMode, toggle } = useTheme()

const options: { value: ThemeMode; icon: IconName; label: string }[] = [
  { value: 'light', icon: 'sun', label: 'Claro' },
  { value: 'dark', icon: 'moon', label: 'Oscuro' },
  { value: 'system', icon: 'monitor', label: 'Sistema' },
]
</script>

<template>
  <div
    v-if="variant === 'segmented'"
    class="inline-flex items-center gap-0.5 rounded-xl border border-border bg-surface-2 p-1"
    role="radiogroup"
    aria-label="Tema de la interfaz"
  >
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="radio"
      :aria-checked="mode === opt.value"
      :title="opt.label"
      :class="
        cn(
          'inline-flex items-center justify-center rounded-lg transition-all duration-150',
          size === 'sm' ? 'size-7' : 'size-8',
          mode === opt.value
            ? 'bg-surface text-text shadow-xs ring-1 ring-border'
            : 'text-text-subtle hover:text-text',
        )
      "
      @click="setMode(opt.value)"
    >
      <UiIcon :name="opt.icon" :size="size === 'sm' ? 14 : 16" />
    </button>
  </div>

  <button
    v-else
    type="button"
    :aria-label="isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
    :title="isDark ? 'Tema claro' : 'Tema oscuro'"
    :class="
      cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg text-text-muted transition-colors hover:bg-surface-3 hover:text-text',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        size === 'sm' ? 'size-8' : 'size-9.5',
      )
    "
    @click="toggle"
  >
    <Transition
      enter-active-class="transition-all duration-300 ease-[var(--ease-premium)]"
      leave-active-class="transition-all duration-200 ease-in absolute"
      enter-from-class="-rotate-90 scale-0 opacity-0"
      leave-to-class="rotate-90 scale-0 opacity-0"
      mode="out-in"
    >
      <UiIcon
        :key="isDark ? 'moon' : 'sun'"
        :name="isDark ? 'moon' : 'sun'"
        :size="size === 'sm' ? 15 : 17"
      />
    </Transition>
  </button>
</template>
