<script setup lang="ts">
import { useSlots } from 'vue'
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import { cn } from './utils'

const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    icon?: IconName
    /** Relleno interno del cuerpo */
    padding?: 'none' | 'sm' | 'md' | 'lg'
    /** Eleva la tarjeta con sombra mayor */
    elevated?: boolean
    /** Realce al pasar el cursor (para tarjetas enlazadas) */
    interactive?: boolean
    /** Quita el borde inferior de la cabecera */
    flushHeader?: boolean
  }>(),
  { padding: 'md' },
)

const slots = useSlots()
const hasHeader = () =>
  Boolean(props.title || props.description || slots.header || slots.actions)

const paddings = {
  none: '',
  sm: 'p-3',
  md: 'p-5',
  lg: 'p-6 sm:p-7',
}
</script>

<template>
  <div
    v-spotlight
    :class="
      cn(
        'group/card card-premium spotlight flex flex-col rounded-2xl',
        elevated && 'shadow-lg',
        interactive && 'hover:-translate-y-1 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]',
      )
    "
  >
    <header
      v-if="hasHeader()"
      :class="
        cn(
          'flex items-start gap-3 px-5 pt-5',
          flushHeader ? 'pb-2' : 'border-b border-border-subtle pb-4',
        )
      "
    >
      <div
        v-if="icon"
        class="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary-soft to-accent-soft text-primary-soft-fg ring-1 ring-inset ring-primary/8 transition-transform duration-300 ease-[var(--ease-premium)] group-hover/card:scale-105"
      >
        <UiIcon :name="icon" :size="17" />
      </div>

      <div class="min-w-0 flex-1">
        <slot name="header">
          <h3 v-if="title" class="truncate text-[15px] font-semibold text-text">
            {{ title }}
          </h3>
          <p v-if="description" class="mt-0.5 text-[13px] leading-relaxed text-text-muted">
            {{ description }}
          </p>
        </slot>
      </div>

      <div v-if="slots.actions" class="flex shrink-0 items-center gap-1.5">
        <slot name="actions" />
      </div>
    </header>

    <div :class="cn('min-w-0 flex-1', paddings[padding], hasHeader() && padding !== 'none' && 'pt-4')">
      <slot />
    </div>

    <footer
      v-if="slots.footer"
      class="flex items-center gap-3 border-t border-border-subtle px-5 py-3.5"
    >
      <slot name="footer" />
    </footer>
  </div>
</template>
