<script setup lang="ts" generic="T extends Record<string, any>">
import { computed } from 'vue'
import UiCheckbox from './UiCheckbox.vue'
import UiEmptyState from './UiEmptyState.vue'
import UiIcon from './UiIcon.vue'
import UiSkeleton from './UiSkeleton.vue'
import type { IconName } from './icons'
import type { TableColumn, TableSort } from './types'
import { cn } from './utils'

const props = withDefaults(
  defineProps<{
    columns: TableColumn[]
    rows: T[]
    rowKey?: string
    loading?: boolean
    skeletonRows?: number
    emptyTitle?: string
    emptyDescription?: string
    emptyIcon?: IconName
    selectable?: boolean
    compact?: boolean
    /** Fija la cabecera al hacer scroll vertical */
    stickyHeader?: boolean
    /** Respeta los anchos declarados en `columns` (table-layout: fixed) */
    fixed?: boolean
    /** Ancho mínimo de la tabla antes de activar el scroll horizontal */
    minWidth?: string
    /** Resalta la fila bajo el cursor */
    hoverable?: boolean
  }>(),
  {
    rowKey: 'id',
    skeletonRows: 5,
    emptyTitle: 'Sin resultados',
    emptyDescription: 'Ajusta los filtros o vuelve a intentarlo.',
    emptyIcon: 'inbox',
    hoverable: true,
  },
)

const emit = defineEmits<{ rowClick: [row: T] }>()

const sort = defineModel<TableSort | null>('sort', { default: null })
const selected = defineModel<(string | number)[]>('selected', { default: () => [] })

const keyOf = (row: T) => row[props.rowKey] as string | number

const allSelected = computed(
  () => props.rows.length > 0 && selected.value.length === props.rows.length,
)
const someSelected = computed(
  () => selected.value.length > 0 && selected.value.length < props.rows.length,
)

function toggleAll(checked: boolean | (string | number)[]) {
  selected.value = checked === true || (Array.isArray(checked) && checked.length)
    ? props.rows.map(keyOf)
    : []
}

function toggleSort(col: TableColumn) {
  if (!col.sortable) return
  const current = sort.value
  if (current?.key !== col.key) sort.value = { key: col.key, dir: 'asc' }
  else if (current.dir === 'asc') sort.value = { key: col.key, dir: 'desc' }
  else sort.value = null
}

const aligns = { left: 'text-left', center: 'text-center', right: 'text-right' }
const cellPad = computed(() => (props.compact ? 'px-3 py-2' : 'px-4 py-3'))
</script>

<template>
  <div class="card-premium overflow-hidden rounded-2xl">
    <div class="overflow-x-auto">
      <table
        :class="cn('w-full border-collapse text-sm', fixed && 'table-fixed')"
        :style="minWidth ? { minWidth } : undefined"
      >
        <thead
          :class="
            cn(
              'bg-surface-2 text-text-muted',
              stickyHeader && 'sticky top-0 z-10 backdrop-blur-sm',
            )
          "
        >
          <tr class="border-b border-border">
            <th v-if="selectable" :class="cn('w-10 pl-4', cellPad)">
              <UiCheckbox
                :model-value="allSelected"
                :indeterminate="someSelected"
                @update:model-value="toggleAll"
              />
            </th>

            <th
              v-for="col in columns"
              :key="col.key"
              scope="col"
              :style="col.width ? { width: col.width } : undefined"
              :class="
                cn(
                  'text-[11.5px] font-semibold tracking-wide uppercase',
                  cellPad,
                  aligns[col.align ?? 'left'],
                  col.hideOnMobile && 'hidden md:table-cell',
                  col.class,
                )
              "
            >
              <button
                v-if="col.sortable"
                type="button"
                :class="
                  cn(
                    'group inline-flex items-center gap-1.5 transition-colors hover:text-text',
                    sort?.key === col.key && 'text-text',
                  )
                "
                @click="toggleSort(col)"
              >
                {{ col.label }}
                <UiIcon
                  :name="
                    sort?.key === col.key
                      ? sort.dir === 'asc'
                        ? 'chevron-up'
                        : 'chevron-down'
                      : 'chevrons-up-down'
                  "
                  :size="13"
                  :class="
                    sort?.key === col.key
                      ? 'text-accent'
                      : 'text-text-subtle opacity-0 transition-opacity group-hover:opacity-100'
                  "
                />
              </button>
              <span v-else>{{ col.label }}</span>
            </th>

            <th v-if="$slots.actions" :class="cn('w-px', cellPad)">
              <span class="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>

        <tbody>
          <template v-if="loading">
            <tr
              v-for="i in skeletonRows"
              :key="`sk-${i}`"
              class="border-b border-border-subtle last:border-0"
            >
              <td v-if="selectable" :class="cellPad"><UiSkeleton width="18px" height="18px" /></td>
              <td
                v-for="col in columns"
                :key="col.key"
                :class="cn(cellPad, col.hideOnMobile && 'hidden md:table-cell')"
              >
                <UiSkeleton variant="text" />
              </td>
              <td v-if="$slots.actions" :class="cellPad">
                <UiSkeleton width="60px" height="20px" />
              </td>
            </tr>
          </template>

          <tr v-else-if="!rows.length">
            <td :colspan="columns.length + (selectable ? 1 : 0) + ($slots.actions ? 1 : 0)">
              <slot name="empty">
                <UiEmptyState
                  :icon="emptyIcon"
                  :title="emptyTitle"
                  :description="emptyDescription"
                />
              </slot>
            </td>
          </tr>

          <tr
            v-for="row in rows"
            v-else
            :key="keyOf(row)"
            :class="
              cn(
                'border-b border-border-subtle transition-[background-color,box-shadow] duration-200 last:border-0',
                // Fila activa: tinte de acento que se desvanece y filo a la izquierda.
                hoverable &&
                  'hover:bg-[linear-gradient(90deg,rgb(from_var(--accent)_r_g_b/0.07),transparent_70%)] hover:shadow-[inset_3px_0_0_var(--accent)]',
                selected.includes(keyOf(row)) && 'bg-accent-soft/40',
              )
            "
            @click="emit('rowClick', row)"
          >
            <td v-if="selectable" :class="cn('pl-4', cellPad)" @click.stop>
              <UiCheckbox v-model="selected" :value="keyOf(row)" />
            </td>

            <td
              v-for="col in columns"
              :key="col.key"
              :class="
                cn(
                  'text-text',
                  col.key === 'actions' && 'whitespace-nowrap',
                  cellPad,
                  aligns[col.align ?? 'left'],
                  col.hideOnMobile && 'hidden md:table-cell',
                  col.class,
                )
              "
            >
              <slot :name="`cell-${col.key}`" :row="row" :value="row[col.key]">
                {{ row[col.key] ?? '—' }}
              </slot>
            </td>

            <td v-if="$slots.actions" :class="cn('text-right', cellPad)" @click.stop>
              <slot name="actions" :row="row" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="$slots.footer" class="border-t border-border bg-surface-2 px-4 py-3">
      <slot name="footer" />
    </div>
  </div>
</template>
