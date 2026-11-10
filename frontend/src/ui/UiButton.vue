<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UiIcon from './UiIcon.vue'
import UiSpinner from './UiSpinner.vue'
import type { IconName } from './icons'
import type { ButtonSize, ButtonVariant } from './types'
import { cn } from './utils'

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant
    size?: ButtonSize
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    loading?: boolean
    block?: boolean
    /** Icono a la izquierda del texto */
    icon?: IconName
    /** Icono a la derecha del texto */
    iconRight?: IconName
    to?: RouteLocationRaw
    href?: string
  }>(),
  {
    variant: 'primary',
    size: 'md',
    type: 'button',
  },
)

const variants: Record<ButtonVariant, string> = {
  primary:
    'shine bg-gradient-to-b from-primary-hover to-primary text-primary-fg shadow-sm ring-1 ring-inset ring-white/10 hover:-translate-y-px hover:shadow-[var(--shadow-glow)] active:translate-y-0 active:from-primary active:to-primary-active',
  secondary:
    'bg-surface text-text border border-border shadow-xs hover:-translate-y-px hover:bg-surface-2 hover:border-border-strong hover:shadow-sm active:translate-y-0 active:bg-surface-3',
  outline:
    'border border-border-strong text-text hover:bg-surface-2 hover:border-primary/40 active:bg-surface-3',
  ghost: 'text-text-muted hover:bg-surface-3 hover:text-text active:bg-surface-3',
  soft: 'bg-primary-soft text-primary-soft-fg hover:brightness-[0.97] active:brightness-95',
  danger:
    'shine bg-danger text-danger-fg shadow-sm ring-1 ring-inset ring-white/10 hover:-translate-y-px hover:bg-danger-hover hover:shadow-md active:translate-y-0',
  'danger-soft':
    'bg-danger-soft text-danger-soft-fg hover:brightness-[0.97] active:brightness-95',
  success: 'shine bg-success text-success-fg shadow-sm hover:-translate-y-px hover:brightness-110 active:translate-y-0',
  link: 'text-accent underline-offset-4 hover:underline px-0! h-auto! py-0!',
}

const sizes: Record<ButtonSize, string> = {
  xs: 'h-7 gap-1.5 px-2.5 text-xs rounded-md',
  sm: 'h-9 gap-1.5 px-3 text-[13px] rounded-lg',
  md: 'h-10 gap-2 px-4 text-sm rounded-lg',
  lg: 'h-12 gap-2.5 px-6 text-[15px] rounded-xl',
}

const iconSizes: Record<ButtonSize, number> = { xs: 13, sm: 15, md: 16, lg: 18 }

const tag = computed(() => (props.to ? 'router-link' : props.href ? 'a' : 'button'))
const isDisabled = computed(() => props.disabled || props.loading)

const classes = computed(() =>
  cn(
    'relative inline-flex select-none items-center justify-center whitespace-nowrap font-medium',
    'transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-[var(--ease-premium)]',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    'active:scale-[0.97] active:duration-75',
    sizes[props.size],
    variants[props.variant],
    props.block && 'w-full',
  ),
)
</script>

<template>
  <component
    :is="tag"
    :to="to"
    :href="href"
    :type="tag === 'button' ? type : undefined"
    :disabled="tag === 'button' ? isDisabled : undefined"
    :aria-disabled="isDisabled || undefined"
    :aria-busy="loading || undefined"
    :class="classes"
  >
    <UiSpinner v-if="loading" :size="iconSizes[size]" />
    <UiIcon v-else-if="icon" :name="icon" :size="iconSizes[size]" />

    <slot />

    <UiIcon v-if="iconRight && !loading" :name="iconRight" :size="iconSizes[size]" />
  </component>
</template>
