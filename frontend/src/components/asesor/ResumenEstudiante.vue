<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import TemaAsesor from '@/components/proyecto/TemaAsesor.vue'
import { useLineaTiempoEstudiante, type EventoLinea } from '@/composables/useLineaTiempoEstudiante'
import { pasoActual, pasosConEstado, siguienteAccionTutor } from '@/lib/etapas'
import type { Estudiante } from '@/models/asesor.model'
import { documentoEtapaLabel, metaEstadoDocumento } from '@/models/documento.model'
import { useAsesorStore } from '@/stores/asesor'
import { UiAlert, UiBadge, UiButton, UiCard, UiEmptyState, UiSpinner, UiStepper, UiTimeline, formatRelative } from '@/ui'

/** Resumen del estudiante para su asesor: qué le toca a él, en qué etapa va y qué ha pasado. */
const props = defineProps<{ estudiante: Estudiante }>()
const emit = defineEmits<{ cambio: [] }>()

const store = useAsesorStore()

const docs = computed(() => store.documentosDe(props.estudiante.id) ?? null)
const pendientes = computed(() => store.porRevisar.filter((p) => p.estudianteId === props.estudiante.id))

// ── Siguiente acción ─────────────────────────────────────────

const accion = computed(() =>
  siguienteAccionTutor(props.estudiante, pendientes.value, docs.value, store.asignacionesDe(props.estudiante.id)),
)

/** Adónde lleva el botón de la acción: la pestaña, y el avance concreto si lo hay. */
const destinoAccion = computed(() => ({
  name: 'estudiante-panel',
  params: { id: props.estudiante.id },
  query: { seccion: accion.value.destino ?? 'resumen', ...(accion.value.avanceId ? { avance: accion.value.avanceId } : {}) },
}))

// ── Progreso por etapa ───────────────────────────────────────

const etapa = computed(() => ({ estado: props.estudiante.etapa }))
const paso = computed(() => pasoActual(etapa.value, docs.value))
// Las descripciones de los pasos están escritas para el estudiante («Lo aprueba tu asesor»): aquí sobran.
const pasos = computed(() => pasosConEstado(etapa.value).map((p) => ({ ...p, description: undefined })))

const documentoActivo = computed(() => {
  const doc = docs.value?.proyecto ?? docs.value?.perfil
  return doc ? `${documentoEtapaLabel[doc.tipo]} · ${metaEstadoDocumento(doc.estado).label} · v${doc.currentVersion}` : ''
})

// ── Línea de tiempo ──────────────────────────────────────────

const { eventos, cargando, cargar } = useLineaTiempoEstudiante(() => props.estudiante.id)
onMounted(cargar)
// Cada decisión (tema aprobado u observado) agrega un cambio de etapa al historial.
watch(() => props.estudiante.etapa, cargar)

const VISIBLES = 8
const verTodo = ref(false)
const visibles = computed(() => (verTodo.value ? eventos.value : eventos.value.slice(0, VISIBLES)))
</script>

<template>
  <div class="flex flex-col gap-5">
    <!-- ── Siguiente acción ─────────────────────────────── -->
    <UiAlert :tone="accion.tono" :title="accion.titulo">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p class="min-w-0 text-[13px]">
          {{ accion.detalle }}
          <span v-if="accion.fecha" class="opacity-80">· {{ formatRelative(accion.fecha) }}</span>
        </p>
        <UiButton v-if="accion.boton" size="sm" :to="destinoAccion" class="max-sm:w-full">{{ accion.boton }}</UiButton>
      </div>
    </UiAlert>

    <!-- Un tema propuesto se decide aquí mismo. -->
    <TemaAsesor v-if="estudiante.etapa === 'propuesta'" :tesis-id="estudiante.id" @cambio="emit('cambio')" />

    <!-- ── Progreso por etapa ───────────────────────────── -->
    <UiCard title="Progreso" icon="workflow">
      <div class="overflow-x-auto">
        <UiStepper :steps="pasos" :current="paso" size="sm" class="min-w-[32rem]" />
      </div>
      <p v-if="documentoActivo" class="mt-4 text-[12.5px] text-text-muted">{{ documentoActivo }}</p>
      <p v-else class="mt-4 text-[12.5px] text-text-muted">Los documentos se habilitan al aprobar el tema.</p>
    </UiCard>

    <!-- ── Línea de tiempo ──────────────────────────────── -->
    <UiCard title="Línea de tiempo" description="Del evento más reciente al más antiguo." icon="history">
      <div v-if="cargando && !eventos.length" class="grid place-items-center py-10"><UiSpinner /></div>
      <UiEmptyState v-else-if="!eventos.length" icon="history" title="Sin movimientos todavía" />
      <template v-else>
        <UiTimeline :items="visibles" relative compact>
          <template #default="{ item }">
            <div class="flex flex-wrap items-center gap-2">
              <UiBadge tone="neutral" size="sm">{{ (item as EventoLinea).insignia }}</UiBadge>
              <RouterLink
                v-if="(item as EventoLinea).to"
                :to="(item as EventoLinea).to!"
                class="text-[12px] font-medium text-primary hover:underline"
              >
                Ver en documentos
              </RouterLink>
            </div>
          </template>
        </UiTimeline>
        <UiButton v-if="eventos.length > VISIBLES" variant="ghost" size="sm" class="mt-4" @click="verTodo = !verTodo">
          {{ verTodo ? 'Ver menos' : `Ver los ${eventos.length} eventos` }}
        </UiButton>
      </template>
    </UiCard>
  </div>
</template>
