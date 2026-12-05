<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { accionLabel, entidadLabel, resumenCambios, type AuditoriaApi } from '@/lib/historial'
import { listarAuditoria } from '@/services/auditoria.service'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiModal,
  UiPageHeader,
  UiPagination,
  UiSelect,
  UiTable,
  formatDateTime,
  formatRelative,
  roleMeta,
  type BadgeTone,
  type SelectOption,
  type TableColumn,
} from '@/ui'

const router = useRouter()
const POR_PAGINA = 25

const accionTone: Record<AuditoriaApi['action'], BadgeTone> = {
  create: 'success',
  update: 'info',
  delete: 'danger',
}

// ── Filtros y carga paginada ─────────────────────────────────

const entidad = ref<string | number | null>('')
const accion = ref<string | number | null>('')
const pagina = ref(1)

const entidadOpciones: SelectOption[] = [
  { value: '', label: 'Todas las entidades' },
  ...Object.entries(entidadLabel).map(([value, label]) => ({ value, label })),
]
const accionOpciones: SelectOption[] = [
  { value: '', label: 'Todas las acciones' },
  ...(Object.keys(accionLabel) as AuditoriaApi['action'][]).map((value) => ({ value, label: accionLabel[value] })),
]

const filas = ref<AuditoriaApi[]>([])
const total = ref(0)
const cargando = ref(false)
const errorCarga = ref('')

async function cargar() {
  errorCarga.value = ''
  cargando.value = true
  try {
    const data = await listarAuditoria({
      pagina: pagina.value,
      limite: POR_PAGINA,
      ...(entidad.value ? { entidad: entidad.value } : {}),
      ...(accion.value ? { accion: accion.value } : {}),
    })
    filas.value = data.items
    total.value = data.total
  } catch (error) {
    errorCarga.value = apiErrorMessage(error, 'No pudimos cargar la auditoría.')
  } finally {
    cargando.value = false
  }
}

watch([entidad, accion], () => {
  if (pagina.value !== 1) pagina.value = 1
  else cargar()
})
watch(pagina, cargar, { immediate: true })

const hayFiltros = computed(() => Boolean(entidad.value || accion.value))
function limpiar() {
  entidad.value = ''
  accion.value = ''
}

const columnas: TableColumn[] = [
  { key: 'at', label: 'Fecha', width: '10rem' },
  { key: 'actor', label: 'Usuario', width: '15rem' },
  { key: 'entity', label: 'Entidad', width: '11rem' },
  { key: 'action', label: 'Acción', width: '7rem' },
  { key: 'changes', label: 'Cambios' },
]

// ── Detalle ──────────────────────────────────────────────────

const detalle = ref<AuditoriaApi | null>(null)
const detalleAbierto = computed({
  get: () => detalle.value !== null,
  set: (v) => {
    if (!v) detalle.value = null
  },
})

const valor = (v: unknown) => {
  if (v === null || v === undefined || v === '') return '—'
  return typeof v === 'object' ? JSON.stringify(v) : String(v)
}

function abrirExpediente(id: string) {
  detalle.value = null
  router.push({ name: 'tesis-detalle', params: { id } })
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Auditoría"
      description="Todo cambio en el sistema queda registrado: qué cambió, quién lo hizo y cuándo."
      icon="history"
    />

    <UiCard padding="sm">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <UiSelect v-model="entidad" :options="entidadOpciones" size="sm" icon="folder" />
          <UiSelect v-model="accion" :options="accionOpciones" size="sm" icon="filter" />
        </div>
        <UiButton v-if="hayFiltros" variant="ghost" size="sm" icon="x" class="shrink-0" @click="limpiar">Limpiar</UiButton>
      </div>
    </UiCard>

    <UiAlert v-if="errorCarga" tone="danger" icon="alert-triangle" title="Error de carga">
      {{ errorCarga }}
      <button type="button" class="ml-1 font-medium underline" @click="cargar">Reintentar</button>
    </UiAlert>

    <UiTable
      :columns="columnas"
      :rows="filas"
      :loading="cargando"
      fixed
      min-width="56rem"
      empty-icon="history"
      empty-title="Sin registros"
      empty-description="Ningún cambio coincide con los filtros."
      @row-click="(row: AuditoriaApi) => (detalle = row)"
    >
      <template #cell-at="{ row }">
        <span class="text-[12.5px] text-text" :title="formatDateTime(row.at)">{{ formatRelative(row.at) }}</span>
      </template>
      <template #cell-actor="{ row }">
        <div v-if="row.actor" class="flex min-w-0 items-center gap-2">
          <UiAvatar :name="row.actor.name" size="xs" />
          <span class="min-w-0">
            <span class="block truncate text-[12.5px] font-medium text-text">{{ row.actor.name }}</span>
            <span class="block text-[11px] text-text-subtle">{{ roleMeta[row.actor.role as keyof typeof roleMeta]?.label }}</span>
          </span>
        </div>
        <span v-else class="text-[12.5px] text-text-subtle">Sistema</span>
      </template>
      <template #cell-entity="{ row }">
        <span class="text-[12.5px] text-text">{{ entidadLabel[row.entity] ?? row.entity }}</span>
      </template>
      <template #cell-action="{ row }">
        <UiBadge size="sm" :tone="accionTone[row.action as AuditoriaApi['action']]">
          {{ accionLabel[row.action as AuditoriaApi['action']] }}
        </UiBadge>
      </template>
      <template #cell-changes="{ row }">
        <span class="line-clamp-2 text-[12px] text-text-muted">{{ resumenCambios(row.changes) || '—' }}</span>
      </template>
      <template #footer>
        <UiPagination v-model="pagina" :total="total" :per-page="POR_PAGINA" />
      </template>
    </UiTable>

    <UiModal
      v-model:open="detalleAbierto"
      :title="detalle ? `${entidadLabel[detalle.entity] ?? detalle.entity} · ${accionLabel[detalle.action]}` : ''"
      :description="detalle ? `${detalle.actor?.name ?? 'Sistema'} · ${formatDateTime(detalle.at)}` : ''"
      icon="history"
      size="lg"
    >
      <div v-if="detalle" class="overflow-x-auto">
        <table class="w-full text-left text-[12.5px]">
          <thead class="text-[11px] tracking-[0.06em] text-text-subtle uppercase">
            <tr>
              <th class="py-2 pr-3 font-semibold">Campo</th>
              <th class="py-2 pr-3 font-semibold">Antes</th>
              <th class="py-2 font-semibold">Después</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle">
            <tr v-for="(c, campo) in detalle.changes" :key="campo">
              <td class="py-2 pr-3 font-mono text-[11.5px] text-text">{{ campo }}</td>
              <td class="py-2 pr-3 break-all text-text-muted">{{ valor(c.from) }}</td>
              <td class="py-2 break-all text-text">{{ valor(c.to) }}</td>
            </tr>
          </tbody>
        </table>
        <p class="mt-3 font-mono text-[11px] text-text-subtle">ID de la entidad: {{ detalle.entityId }}</p>
      </div>
      <template #footer>
        <UiButton
          v-if="detalle?.thesisId"
          variant="secondary"
          icon="external-link"
          @click="abrirExpediente(detalle.thesisId)"
        >
          Abrir expediente
        </UiButton>
        <UiButton @click="detalleAbierto = false">Cerrar</UiButton>
      </template>
    </UiModal>
  </div>
</template>
