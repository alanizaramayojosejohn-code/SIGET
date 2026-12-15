<script setup lang="ts">
import { cn } from './utils'

withDefaults(
  defineProps<{
    /** `full` muestra logo + nombre; `mark` solo el logo */
    variant?: 'full' | 'mark'
    size?: 'sm' | 'md' | 'lg'
    /** Fuerza texto claro (cabeceras sobre fondo de marca) */
    inverted?: boolean
  }>(),
  { variant: 'full', size: 'md' },
)

const marks = { sm: 'size-8', md: 'size-10', lg: 'size-12' }
const titles = { sm: 'text-sm', md: 'text-base', lg: 'text-xl' }
const subs = { sm: 'text-[9.5px]', md: 'text-[10.5px]', lg: 'text-xs' }
</script>

<template>
  <span class="inline-flex items-center gap-2.5">
    <img
      src="/logo.webp"
      alt="Ingeniería de Sistemas e Ingeniería Informática"
      :class="cn('shrink-0 rounded-full object-contain', marks[size])"
    />

    <span v-if="variant === 'full'" class="flex min-w-0 flex-col leading-none">
      <span
        :class="
          cn(
            'font-display font-extrabold tracking-tight',
            titles[size],
            inverted ? 'text-white' : 'text-text',
          )
        "
      >
        SIGET
      </span>
      <span
        :class="
          cn(
            'mt-1 truncate font-medium tracking-wide uppercase',
            subs[size],
            inverted ? 'text-white/70' : 'text-text-subtle',
          )
        "
      >
        Gestión de Tesis
      </span>
    </span>
  </span>
</template>
