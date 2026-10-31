<script setup lang="ts">
import { computed } from 'vue'
import UiIconButton from './UiIconButton.vue'
import { cn } from './utils'

const props = withDefaults(
  defineProps<{
    total: number
    perPage?: number
    /** Páginas numeradas visibles alrededor de la actual */
    siblings?: number
    /** Oculta el resumen «Mostrando X–Y de Z» */
    hideSummary?: boolean
  }>(),
  { perPage: 10, siblings: 1 },
)

const page = defineModel<number>({ default: 1 })

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.perPage)))
const from = computed(() => (props.total === 0 ? 0 : (page.value - 1) * props.perPage + 1))
const to = computed(() => Math.min(page.value * props.perPage, props.total))

const pages = computed<(number | '…')[]>(() => {
  const last = totalPages.value
  const s = props.siblings
  if (last <= 5 + s * 2) return Array.from({ length: last }, (_, i) => i + 1)

  const left = Math.max(2, page.value - s)
  const right = Math.min(last - 1, page.value + s)
  const out: (number | '…')[] = [1]

  if (left > 2) out.push('…')
  for (let i = left; i <= right; i++) out.push(i)
  if (right < last - 1) out.push('…')
  out.push(last)

  return out
})

function go(n: number) {
  page.value = Math.min(Math.max(1, n), totalPages.value)
}
</script>

<template>
  <div class="flex flex-col items-center justify-between gap-3 sm:flex-row">
    <p v-if="!hideSummary" class="text-[12.5px] text-text-muted">
      Mostrando
      <span class="font-semibold tabular-nums text-text">{{ from }}–{{ to }}</span>
      de
      <span class="font-semibold tabular-nums text-text">{{ total }}</span>
      registros
    </p>

    <nav class="flex items-center gap-1" aria-label="Paginación">
      <UiIconButton
        icon="chevron-left"
        label="Página anterior"
        size="sm"
        variant="secondary"
        :disabled="page <= 1"
        @click="go(page - 1)"
      />

      <button
        v-for="(p, i) in pages"
        :key="`${p}-${i}`"
        type="button"
        :disabled="p === '…'"
        :aria-current="p === page ? 'page' : undefined"
        :class="
          cn(
            'inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[13px] font-medium tabular-nums transition-colors',
            p === '…'
              ? 'cursor-default text-text-subtle'
              : p === page
                ? 'bg-primary text-primary-fg shadow-sm'
                : 'text-text-muted hover:bg-surface-3 hover:text-text',
          )
        "
        @click="typeof p === 'number' && go(p)"
      >
        {{ p }}
      </button>

      <UiIconButton
        icon="chevron-right"
        label="Página siguiente"
        size="sm"
        variant="secondary"
        :disabled="page >= totalPages"
        @click="go(page + 1)"
      />
    </nav>
  </div>
</template>
