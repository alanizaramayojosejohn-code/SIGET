<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UiIcon from './UiIcon.vue'
import UiSpinner from './UiSpinner.vue'
import type { IconName } from './icons'
import { cn } from './utils'

type Variant = 'ghost' | 'secondary' | 'soft' | 'primary' | 'danger'
type Size = 'xs' | 'sm' | 'md' | 'lg'

const props = withDefaults(
  defineProps<{
    icon: IconName
    /** Obligatorio: nombre accesible del botón */
    label: string
    variant?: Variant
    size?: Size
    disabled?: boolean
    loading?: boolean
    rounded?: boolean
    to?: RouteLocationRaw
    href?: string
  }>(),
  { variant: 'ghost', size: 'md' },
)

const variants: Record<Variant, string> = {
  ghost: 'text-text-muted hover:bg-surface-3 hover:text-text',
  secondary:
    'border border-border bg-surface text-text-muted shadow-xs hover:bg-surface-2 hover:text-text',
  soft: 'bg-primary-soft text-primary-soft-fg hover:brightness-[0.97]',
  primary: 'bg-primary text-primary-fg shadow-sm hover:bg-primary-hover',
  danger: 'text-danger hover:bg-danger-soft',
}

const sizes: Record<Size, string> = {
  xs: 'size-6 rounded-md',
  sm: 'size-8 rounded-lg',
  md: 'size-9.5 rounded-lg',
  lg: 'size-11 rounded-xl',
}

const iconSizes: Record<Size, number> = { xs: 13, sm: 15, md: 17, lg: 19 }

const tag = computed(() => (props.to ? 'router-link' : props.href ? 'a' : 'button'))
const isDisabled = computed(() => props.disabled || props.loading)
</script>

<template>
  <component
    :is="tag"
    :to="to"
    :href="href"
    :type="tag === 'button' ? 'button' : undefined"
    :disabled="tag === 'button' ? isDisabled : undefined"
    :aria-disabled="isDisabled || undefined"
    :aria-label="label"
    :title="label"
    :class="
      cn(
        'inline-flex shrink-0 items-center justify-center transition-[background-color,color,box-shadow,transform] duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'disabled:pointer-events-none disabled:opacity-50 active:scale-95',
        sizes[size],
        variants[variant],
        rounded && 'rounded-full!',
      )
    "
  >
    <UiSpinner v-if="loading" :size="iconSizes[size]" />
    <UiIcon v-else :name="icon" :size="iconSizes[size]" />
  </component>
</template>
