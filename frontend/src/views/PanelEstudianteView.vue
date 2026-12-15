<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { pasoActual, pasosConEstado, siguienteAccion } from '@/lib/etapas'
import { estadoObservacionMeta, documentoEtapaLabel } from '@/models/documento.model'
import { useAuthStore } from '@/stores/auth'
import { useDocumentosStore } from '@/stores/documentos'
import { useEstudianteStore } from '@/stores/estudiante'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  UiStatusBadge,
  UiStepper,
  eventoTipoMeta,
  formatDate,
  formatRelative,
} from '@/ui'

const auth = useAuthStore()
const store = useEstudianteStore()
const docs = useDocumentosStore()
const { tesis, tutores, pendientes, proximosEventos } = storeToRefs(store)

const primerNombre = computed(() => auth.user?.nombre.split(' ')[0] ?? '')

// Los documentos de etapa alimentan las observaciones y el paso actual.
function cargarDocumentos() {
  if (tesis.value && !['propuesta', 'observada'].includes(tesis.value.estado)) void docs.cargar(tesis.value.id)
}
onMounted(cargarDocumentos)
watch(() => [tesis.value?.id, tesis.value?.estado], cargarDocumentos)

const paso = computed(() => pasoActual(tesis.value, docs.documentos))
const pasos = computed(() => pasosConEstado(tesis.value))
const siguiente = computed(() => siguienteAccion(tesis.value, docs.documentos))

const puedeEnviarAvance = computed(() => !!docs.perfil || !!docs.proyecto)

/** Observaciones que esperan al estudiante (abiertas), de la etapa más reciente primero. */
const observaciones = computed(() => {
  const etapas = [docs.proyecto, docs.perfil].filter((d): d is NonNullable<typeof d> => !!d)
  return etapas
    .flatMap((doc) =>
      doc.avances.flatMap((avance) =>
        avance.observaciones
          .filter((o) => o.estado === 'abierta' || o.estado === 'atendida')
          .map((o) => ({ ...o, etapa: documentoEtapaLabel[doc.tipo], version: avance.version })),
      ),
    )
    .sort((a, b) => new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime())
})

const nuevasTareas = computed(() => pendientes.value.slice(0, 4))
const eventos = computed(() => proximosEventos.value.slice(0, 3))

const asesor = computed(() => tutores.value.find((t) => t.cargo === 'Asesor principal') ?? null)
const otrosTutores = computed(() => tutores.value.filter((t) => t.id !== asesor.value?.id))

</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader :title="`Hola, ${primerNombre}`" description="Lo más importante de tu proyecto de grado." icon="graduation-cap">
      <template v-if="tesis" #meta>
        <UiStatusBadge :status="tesis.estado" with-icon />
      </template>
      <template #actions>
        <UiButton v-if="puedeEnviarAvance" icon="upload" to="/mi-proyecto">Enviar avance</UiButton>
        <UiButton v-else variant="secondary" icon="book-open" to="/mi-proyecto">Mi proyecto</UiButton>
      </template>
    </UiPageHeader>

    <!-- ── Qué toca ahora ───────────────────────────────── -->
    <UiAlert :tone="siguiente.tono === 'neutral' ? 'info' : siguiente.tono" :title="siguiente.titulo">
      {{ siguiente.detalle }}
      <RouterLink v-if="siguiente.boton" to="/mi-proyecto" class="ml-1 font-medium underline">
        {{ siguiente.boton }}
      </RouterLink>
    </UiAlert>

    <UiCard v-if="tesis">
      <div class="overflow-x-auto">
        <UiStepper :steps="pasos" :current="paso" class="min-w-[36rem]" />
      </div>
    </UiCard>

    <div class="grid items-start gap-5 lg:grid-cols-5">
      <!-- ── Observaciones recientes ─────────────────────── -->
      <UiCard
        class="min-w-0 lg:col-span-3"
        title="Observaciones recientes"
        description="Lo que tus tutores o tribunales te piden corregir."
        icon="message-square"
      >
        <ul v-if="observaciones.length" class="flex flex-col gap-2.5">
          <li v-for="o in observaciones.slice(0, 5)" :key="o.id">
            <RouterLink
              to="/mi-proyecto"
              class="flex flex-col gap-1.5 rounded-xl border border-border bg-surface-2 p-3.5 transition-colors hover:border-border-strong"
            >
              <span class="flex flex-wrap items-center gap-2">
                <UiBadge size="sm" :tone="estadoObservacionMeta[o.estado].tono">{{ estadoObservacionMeta[o.estado].label }}</UiBadge>
                <UiBadge size="sm" tone="outline">{{ o.etapa }} · v{{ o.version }}</UiBadge>
                <UiBadge v-if="o.pagina" size="sm" tone="info" icon="map-pin">Página {{ o.pagina }}</UiBadge>
                <span class="ml-auto text-[11px] text-text-subtle">{{ formatRelative(o.creadoEn) }}</span>
              </span>
              <span class="line-clamp-2 text-[13.5px] text-text">{{ o.detalle }}</span>
              <span class="text-[11.5px] text-text-subtle">{{ o.autor.nombre }}</span>
            </RouterLink>
          </li>
        </ul>
        <UiEmptyState
          v-else
          icon="check-circle"
          title="Sin observaciones pendientes"
          description="Cuando te devuelvan una versión con observaciones, aparecerán aquí."
        />
        <template v-if="observaciones.length > 5" #footer>
          <UiButton variant="secondary" size="sm" to="/mi-proyecto">Ver las {{ observaciones.length }} observaciones</UiButton>
        </template>
      </UiCard>

      <!-- ── Tribunales y tutores ────────────────────────── -->
      <div class="flex min-w-0 flex-col gap-5 lg:col-span-2">
        <UiCard title="Tribunales" icon="scale">
          <ul v-if="tesis?.jurado.length" class="flex flex-col gap-3">
            <li v-for="j in tesis.jurado" :key="j.id" class="flex items-center gap-3">
              <UiAvatar :name="j.nombre" size="sm" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-[13.5px] font-medium text-text">{{ j.nombre }}</p>
                <p class="truncate text-[12px] text-text-subtle">{{ j.area || 'Tribunal' }}</p>
              </div>
            </li>
          </ul>
          <UiEmptyState
            v-else
            icon="scale"
            title="Aún sin tribunales"
            description="Coordinación los designa cuando tu perfil está listo."
          />
        </UiCard>

        <UiCard title="Mis tutores" icon="user-check">
          <ul v-if="asesor || otrosTutores.length" class="flex flex-col gap-3">
            <li v-for="t in [asesor, ...otrosTutores].filter((x) => !!x)" :key="t!.id" class="flex items-center gap-3">
              <UiAvatar :name="t!.nombre" size="sm" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-[13.5px] font-medium text-text">{{ t!.nombre }}</p>
                <p class="truncate text-[12px] text-text-subtle">{{ t!.cargo }}</p>
              </div>
              <UiButton v-if="t!.email" variant="ghost" size="sm" icon="mail" :href="`mailto:${t!.email}`" />
            </li>
          </ul>
          <p v-else class="text-[13px] text-text-muted">
            No tienes asesor: tus entregas van directo a coordinación y a los tribunales.
          </p>
        </UiCard>
      </div>
    </div>

    <div class="grid items-start gap-5 lg:grid-cols-5">
      <!-- ── Nuevas tareas ───────────────────────────────── -->
      <UiCard class="min-w-0 lg:col-span-3" title="Nuevas entregas" description="Las que te programó tu tutor." icon="clipboard-list">
        <ul v-if="nuevasTareas.length" class="flex flex-col gap-2.5">
          <li v-for="t in nuevasTareas" :key="t.id">
            <RouterLink
              :to="{ name: 'tarea-detalle', params: { id: t.id } }"
              class="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3.5 transition-colors hover:border-border-strong"
            >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[14px] font-semibold text-text">{{ t.titulo }}</span>
                <span class="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-text-muted">
                  <UiIcon name="clock" :size="13" />Vence {{ formatRelative(t.limite) }}
                </span>
              </span>
              <UiBadge v-if="t.estado === 'observado'" tone="warning" size="sm">Con observaciones</UiBadge>
            </RouterLink>
          </li>
        </ul>
        <UiEmptyState
          v-else
          icon="check-circle"
          title="Nada pendiente"
          description="También puedes enviar un avance en cualquier momento, sin esperar una entrega."
        />
        <template #footer>
          <UiButton variant="secondary" size="sm" icon="clipboard-list" to="/tareas">Ver todas las entregas</UiButton>
        </template>
      </UiCard>

      <!-- ── Próximas fechas ─────────────────────────────── -->
      <UiCard class="min-w-0 lg:col-span-2" title="Próximas fechas" icon="calendar">
        <ul v-if="eventos.length" class="flex flex-col gap-3">
          <li v-for="e in eventos" :key="e.id" class="flex items-center gap-3">
            <UiBadge :tone="eventoTipoMeta[e.tipo].tone" :icon="eventoTipoMeta[e.tipo].icon" size="sm">
              {{ eventoTipoMeta[e.tipo].label }}
            </UiBadge>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">{{ e.titulo }}</p>
              <p class="truncate text-[12px] text-text-subtle">{{ formatDate(e.at) }}</p>
            </div>
          </li>
        </ul>
        <UiEmptyState v-else icon="calendar" title="Sin fechas próximas" />
        <template #footer>
          <UiButton variant="secondary" size="sm" icon="calendar" to="/agenda">Ver agenda</UiButton>
        </template>
      </UiCard>
    </div>
  </div>
</template>
