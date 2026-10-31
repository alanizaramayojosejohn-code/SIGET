<script setup lang="ts">
import { cn } from './utils'

withDefaults(
  defineProps<{
    /** `full` muestra escudo + nombre; `mark` solo el escudo */
    variant?: 'full' | 'mark'
    size?: 'sm' | 'md' | 'lg'
    /** Fuerza texto claro (cabeceras sobre fondo de marca) */
    inverted?: boolean
  }>(),
  { variant: 'full', size: 'md' },
)

const marks = { sm: 'size-8', md: 'size-10', lg: 'size-14' }
const titles = { sm: 'text-sm', md: 'text-base', lg: 'text-xl' }
const subs = { sm: 'text-[9.5px]', md: 'text-[10.5px]', lg: 'text-xs' }
</script>

<template>
  <span class="inline-flex items-center gap-2.5">
    <span
      :class="
        cn(
          'grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1 shadow-xs ring-1 ring-border dark:bg-white/92',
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
