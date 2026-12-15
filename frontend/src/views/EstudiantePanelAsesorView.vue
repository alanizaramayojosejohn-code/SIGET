<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import HistorialEstudiante from '@/components/asesor/HistorialEstudiante.vue'
import ResumenEstudiante from '@/components/asesor/ResumenEstudiante.vue'
import DocumentosEtapa from '@/components/proyecto/DocumentosEtapa.vue'
import { useAsesorStore } from '@/stores/asesor'
import {
  UiBadge,
  UiButton,
  UiEmptyState,
  UiPageHeader,
  UiStatusBadge,
  UiTabs,
  formatDate,
  type Crumb,
  type TabItem,
} from '@/ui'

const route = useRoute()
const router = useRouter()
const store = useAsesorStore()

const estudiante = computed(() => store.estudiantePorId(String(route.params.id)))
const pendientesDeRevisar = computed(() => (estudiante.value ? store.porRevisarDe(estudiante.value.id) : 0))

const crumbs = computed<Crumb[]>(() => [
  { label: 'Mis estudiantes', to: '/mis-estudiantes', icon: 'users' },
  { label: estudiante.value?.nombre ?? 'Estudiante' },
])

/** Mientras el tema no esté aprobado no hay documentos que revisar. */
const temaAprobado = computed(() => !!estudiante.value && !['propuesta', 'observada'].includes(estudiante.value.etapa))

// ── Pestañas: la sección y el avance abierto viven en la URL, para poder enlazarlos ──

type Seccion = 'resumen' | 'documentos' | 'historial'
const SECCIONES: Seccion[] = ['resumen', 'documentos', 'historial']

const seccion = computed<Seccion>({
  get: () => (SECCIONES.includes(route.query.seccion as Seccion) ? (route.query.seccion as Seccion) : 'resumen'),
  // Al cambiar de pestaña se suelta el avance abierto: ya no corresponde.
  set: (valor) => void router.replace({ query: valor === 'resumen' ? {} : { seccion: valor } }),
})

const avanceAbierto = computed(() => (typeof route.query.avance === 'string' ? route.query.avance : undefined))

const tabs = computed<TabItem[]>(() => [
  { value: 'resumen', label: 'Resumen' },
  { value: 'documentos', label: 'Documentos', count: pendientesDeRevisar.value || undefined },
  { value: 'historial', label: 'Historial' },
])
</script>

<template>
  <UiEmptyState
    v-if="!estudiante"
    bordered
    icon="users"
    title="Estudiante no encontrado"
    description="Vuelve a la lista para elegir uno de tus estudiantes."
  >
    <UiButton to="/mis-estudiantes" variant="secondary" icon="arrow-left">Mis estudiantes</UiButton>
  </UiEmptyState>

  <div v-else class="flex flex-col gap-5 sm:gap-6">
    <!-- Cabecera compacta: quién es, en qué etapa va y de qué trata su tema (solo lectura) -->
    <UiPageHeader
      :title="estudiante.nombre"
      :description="`Código ${estudiante.codigo}`"
      icon="graduation-cap"
      :breadcrumbs="crumbs"
    >
      <template #meta>
        <UiStatusBadge :status="estudiante.etapa" size="sm" />
        <UiBadge v-if="pendientesDeRevisar" tone="accent" icon="inbox" size="sm">{{ pendientesDeRevisar }} por revisar</UiBadge>
      </template>
      <template #actions>
        <UiButton variant="secondary" size="sm" icon="folder" :to="{ name: 'tesis-detalle', params: { id: estudiante.id } }">
          Ver expediente
        </UiButton>
      </template>
    </UiPageHeader>

    <div class="rounded-xl border border-border bg-surface-2 px-4 py-3">
      <p class="text-[14px] leading-relaxed text-text">{{ estudiante.tesis }}</p>
      <p class="mt-1 text-[12px] text-text-subtle">Registrado el {{ formatDate(estudiante.registrado) }}</p>
    </div>

    <UiTabs v-model="seccion" :items="tabs" variant="segmented" size="sm" fill class="sm:w-fit" />

    <ResumenEstudiante v-if="seccion === 'resumen'" :estudiante="estudiante" @cambio="store.cargar()" />

    <!-- Documentos: solo perfil y proyecto, con visor y observaciones -->
    <template v-else-if="seccion === 'documentos'">
      <DocumentosEtapa
        v-if="temaAprobado"
        :key="estudiante.id"
        :tesis-id="estudiante.id"
        :avance-inicial="avanceAbierto"
        @cambio="store.cargar()"
      />
      <UiEmptyState
        v-else
        bordered
        icon="lock"
        title="Aún no hay documentos"
        description="Aprueba el tema para que el estudiante pueda entregar su perfil."
      />
    </template>

    <HistorialEstudiante v-else :estudiante="estudiante" />
  </div>
</template>
