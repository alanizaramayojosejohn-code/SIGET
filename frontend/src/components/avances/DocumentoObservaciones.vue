<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { estadoObservacionMeta, type ObservacionDocumentoApi } from '@/models/documento.model'
import { UiAvatar, UiBadge, UiButton, UiEmptyState, UiIcon, UiTabs, formatDateTime, formatRelative } from '@/ui'

/**
 * Lista de observaciones de una versión: resumen, filtros por estado, orden y tarjetas tipo hilo.
 * Las acciones (responder, resolver…) las aporta quien lo usa mediante el slot `acciones`.
 */
const props = defineProps<{
  observaciones: ObservacionDocumentoApi[]
  vacio?: string
  /** Observación enfocada (la que se ve resaltada en el documento). */
  activa?: string | null
}>()

const emit = defineEmits<{ activar: [string] }>()

const lista = ref<HTMLElement | null>(null)

/** Si se activa desde el documento, la tarjeta se muestra aunque el filtro la esconda. */
watch(
  () => props.activa,
  async (id) => {
    if (!id) return
    const o = props.observaciones.find((x) => x.id === id)
    if (!o) return
    const oculta =
      (filtro.value === 'pendientes' && !esPendiente(o)) ||
      (filtro.value === 'cerradas' && esPendiente(o)) ||
      (filtro.value === 'bloqueantes' && !o.bloqueante)
    if (oculta) filtro.value = 'todas'
    await nextTick()
    lista.value?.querySelector(`[data-obs-id="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  },
)

/** Tiene ubicación en el documento: al hacer clic se lleva el visor hasta ahí. */
const ubicada = (o: ObservacionDocumentoApi) => (o.anclaje?.pagina ?? o.pagina) != null || !!o.anclaje?.cita

defineSlots<{
  acciones?: (props: { observacion: ObservacionDocumentoApi }) => unknown
}>()

type Filtro = 'todas' | 'pendientes' | 'cerradas' | 'bloqueantes'
type Orden = 'pagina' | 'recientes'

const filtro = ref<Filtro>('todas')
const orden = ref<Orden>('pagina')

const esPendiente = (o: ObservacionDocumentoApi) => o.estado === 'abierta' || o.estado === 'atendida'

const pendientes = computed(() => props.observaciones.filter(esPendiente))
const bloqueantesPendientes = computed(() => pendientes.value.filter((o) => o.bloqueante))

const pestanas = computed(() => [
  { value: 'todas', label: 'Todas', count: props.observaciones.length },
  { value: 'pendientes', label: 'Pendientes', count: pendientes.value.length },
  { value: 'cerradas', label: 'Cerradas', count: props.observaciones.length - pendientes.value.length },
  { value: 'bloqueantes', label: 'Bloqueantes', count: props.observaciones.filter((o) => o.bloqueante).length },
])

const visibles = computed(() => {
  const lista = props.observaciones.filter((o) => {
    if (filtro.value === 'pendientes') return esPendiente(o)
    if (filtro.value === 'cerradas') return !esPendiente(o)
    if (filtro.value === 'bloqueantes') return o.bloqueante
    return true
  })
  const porFecha = (a: ObservacionDocumentoApi, b: ObservacionDocumentoApi) =>
    new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime()
  // Por página: las que no tienen página (generales) van al final.
  const porPagina = (a: ObservacionDocumentoApi, b: ObservacionDocumentoApi) =>
    (a.pagina ?? Number.MAX_SAFE_INTEGER) - (b.pagina ?? Number.MAX_SAFE_INTEGER) || porFecha(a, b)
  return [...lista].sort(orden.value === 'pagina' ? porPagina : porFecha)
})

function alternarOrden() {
  orden.value = orden.value === 'pagina' ? 'recientes' : 'pagina'
}

const cerrada = (o: ObservacionDocumentoApi) => o.estado === 'resuelta' || o.estado === 'descartada'
</script>

<template>
  <div v-if="observaciones.length" class="flex flex-col gap-3">
    <!-- Resumen -->
    <div
      v-if="bloqueantesPendientes.length"
      class="flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] font-medium text-danger"
      role="status"
    >
      <UiIcon name="alert-triangle" :size="14" />
      {{ bloqueantesPendientes.length }} bloqueante{{ bloqueantesPendientes.length === 1 ? '' : 's' }} pendiente{{ bloqueantesPendientes.length === 1 ? '' : 's' }}
    </div>
    <p v-else-if="!pendientes.length" class="flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-[12.5px] font-medium text-success">
      <UiIcon name="check-circle" :size="14" />
      Todas las observaciones están cerradas.
    </p>

    <!-- Filtros y orden -->
    <div class="flex items-center gap-2">
      <UiTabs v-model="filtro" :items="pestanas" variant="pills" size="sm" class="min-w-0 flex-1" />
      <UiButton
        variant="ghost"
        size="sm"
        icon="arrow-down-up"
        :title="orden === 'pagina' ? 'Ordenadas por página' : 'Ordenadas por fecha'"
        @click="alternarOrden"
      >
        {{ orden === 'pagina' ? 'Página' : 'Recientes' }}
      </UiButton>
    </div>

    <ul v-if="visibles.length" ref="lista" class="flex flex-col gap-3">
      <li
        v-for="o in visibles"
        :key="o.id"
        :data-obs-id="o.id"
        class="rounded-xl border bg-surface-2 p-3.5 transition-[opacity,box-shadow]"
        :class="[
          o.bloqueante && esPendiente(o) ? 'border-danger/40' : 'border-border-subtle',
          cerrada(o) && 'opacity-75',
          ubicada(o) && 'cursor-pointer hover:border-border-strong',
          activa === o.id && 'border-primary! ring-2 ring-primary/30',
        ]"
        @click="ubicada(o) && emit('activar', o.id)"
      >
        <div class="flex items-center gap-2.5">
          <UiAvatar :name="o.autor.nombre" size="xs" />
          <div class="min-w-0 flex-1 leading-tight">
            <p class="truncate text-[12.5px] font-medium text-text">{{ o.autor.nombre }}</p>
            <p class="text-[11px] text-text-subtle" :title="formatDateTime(o.creadoEn)">{{ formatRelative(o.creadoEn) }}</p>
          </div>
          <UiBadge v-if="o.tipo === 'anclada'" size="sm" tone="info" icon="map-pin">
            {{ o.pagina ? `Pág. ${o.pagina}` : 'Anclada' }}
          </UiBadge>
        </div>

        <p v-if="o.anclaje?.cita" class="mt-2.5 border-l-2 border-primary/50 bg-surface-3/60 py-1 pl-2.5 pr-2 text-[12px] italic text-text-muted">
          “{{ o.anclaje.cita }}”
        </p>

        <p class="mt-2.5 whitespace-pre-line text-[13px] leading-relaxed text-text">{{ o.detalle }}</p>

        <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
          <UiBadge size="sm" :tone="estadoObservacionMeta[o.estado].tono">{{ estadoObservacionMeta[o.estado].label }}</UiBadge>
          <UiBadge v-if="o.bloqueante" size="sm" tone="danger">Bloqueante</UiBadge>
          <span v-if="o.resolutor" class="text-[11px] text-text-subtle">cerrada por {{ o.resolutor.nombre }}</span>
        </div>

        <div v-if="o.respuesta" class="mt-3 border-l-2 border-border-strong pl-3">
          <p class="text-[11.5px] font-medium text-text-muted">
            {{ cerrada(o) ? 'Cierre' : 'Respuesta' }}
            <span v-if="o.respondidaEn" class="font-normal text-text-subtle" :title="formatDateTime(o.respondidaEn)">
              · {{ formatRelative(o.respondidaEn) }}
            </span>
          </p>
          <p class="mt-0.5 whitespace-pre-line text-[12.5px] text-text">{{ o.respuesta }}</p>
        </div>

        <div @click.stop>
          <slot name="acciones" :observacion="o" />
        </div>
      </li>
    </ul>
    <p v-else class="py-6 text-center text-[13px] text-text-subtle">No hay observaciones con este filtro.</p>
  </div>
  <UiEmptyState v-else icon="check-circle" title="Sin observaciones" :description="vacio ?? 'Esta versión no tiene observaciones.'" />
</template>
