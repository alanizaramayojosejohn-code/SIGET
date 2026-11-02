<script setup lang="ts">
import { cn } from './utils'

withDefaults(
  defineProps<{
    /** `full` muestra escudos + nombre; `mark` solo los escudos */
    variant?: 'full' | 'mark'
    size?: 'sm' | 'md' | 'lg'
    /** Fuerza texto claro (cabeceras sobre fondo de marca) */
    inverted?: boolean
  }>(),
  { variant: 'full', size: 'md' },
)

const marks = { sm: 'size-6.5', md: 'size-8', lg: 'size-11' }
const titles = { sm: 'text-sm', md: 'text-base', lg: 'text-xl' }
const subs = { sm: 'text-[9.5px]', md: 'text-[10.5px]', lg: 'text-xs' }
</script>

<template>
  <span class="inline-flex items-center gap-2.5">
    <span
      :class="
        cn(
          'inline-flex shrink-0 items-center',
          variant === 'mark' ? 'flex-col -space-y-1.5' : 'gap-1',
        )
      "
    >
      <span
        :class="
          cn(
            'grid place-items-center overflow-hidden rounded-lg bg-white p-1 shadow-xs ring-2 ring-navy-600 dark:bg-white/92',
            variant === 'mark' && 'relative z-10',
            marks[size],
          )
        "
      >
        <img
          src="/LOGO_SIS.webp"
          alt="Escuela Profesional de Ingeniería de Sistemas"
          class="h-full w-full object-contain"
        />
      </span>
      <span
        :class="
          cn(
            'grid place-items-center overflow-hidden rounded-lg bg-white p-1 shadow-xs ring-2 ring-crimson-600 dark:bg-white/92',
            marks[size],
          )
        "
      >
        <img
          src="/LOGO_INF.webp"
          alt="Escuela Profesional de Ingeniería Informática"
          class="h-full w-full object-contain"
        />
      </span>
    </span>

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
