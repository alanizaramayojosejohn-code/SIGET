<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiButton,
  UiCard,
  UiInput,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiStatCard,
  UiTable,
  UiTextarea,
  useToast,
  type Crumb,
  type SelectOption,
  type TableColumn,
} from '@/ui'

const toast = useToast()
const auth = useAuthStore()

function notImplemented(what: string) {
  toast.info(what, { description: 'Se habilitará al conectar el backend.', icon: 'info' })
}

const crumbs = computed<Crumb[]>(() => [
  { label: 'Panel', to: `/${auth.user?.role ?? 'docente'}`, icon: 'layout-dashboard' },
  { label: 'Observaciones' },
])

// ── Tesistas que asesoro (para elegir a quién observar) ────────

interface TesistaAsignado {
  id: string
  nombre: string
  expediente: string
}

const tesistasAsignados = ref<TesistaAsignado[]>([])

const tesistaOptions = computed<SelectOption[]>(() =>
  tesistasAsignados.value.map((t) => ({ value: t.id, label: `${t.nombre} · ${t.expediente}` })),
)

// ── Observaciones que he registrado ─────────────────────────────

interface ObservacionRegistrada {
  id: string
  tesista: string
  expediente: string
  capitulo: string
  registradaEl: string
  estado: string
}

const observaciones = ref<ObservacionRegistrada[]>([])

const observacionColumns: TableColumn[] = [
  { key: 'tesista', label: 'Tesista' },
  { key: 'expediente', label: 'Expediente', width: '10rem', hideOnMobile: true },
  { key: 'capitulo', label: 'Capítulo / sección', width: '14rem' },
  { key: 'registradaEl', label: 'Registrada', width: '9rem' },
  { key: 'estado', label: 'Estado', width: '9rem' },
  { key: 'actions', label: '', width: '6rem', align: 'right' },
]

// ── Modal: nueva observación ────────────────────────────────────

const newObservationModalOpen = ref(false)
const selectedTesista = ref<string | number | null>(null)
const chapter = ref('')
const detail = ref('')

function openNewObservationModal() {
  selectedTesista.value = null
  chapter.value = ''
  detail.value = ''
  newObservationModalOpen.value = true
}

function createObservation() {
  newObservationModalOpen.value = false
  notImplemented('Registrar observación')
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Observaciones"
      description="Registra observaciones sobre los avances de tus tesistas y da seguimiento a cuáles ya levantaron."
      icon="message-square"
      :breadcrumbs="crumbs"
    >
      <template #actions>
        <UiButton icon="plus" @click="openNewObservationModal">Nueva observación</UiButton>
      </template>
    </UiPageHeader>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-3">
      <UiStatCard
        label="Observaciones registradas"
        :value="observaciones.length"
        icon="message-square"
        tone="primary"
        hint="En este periodo"
      />
      <UiStatCard
        label="Abiertas"
        :value="0"
        icon="alert-triangle"
        tone="warning"
        hint="Pendientes de que el tesista las levante"
      />
      <UiStatCard
        label="Levantadas"
        :value="0"
        icon="check-circle"
        tone="success"
        hint="Resueltas por el tesista"
      />
    </section>

    <!-- ── Observaciones registradas ────────────────────── -->
    <UiCard
      title="Observaciones registradas"
      description="Lo que has observado en los avances de tus tesistas, y si ya lo levantaron."
      icon="message-square"
      padding="none"
      flush-header
    >
      <UiTable
        :columns="observacionColumns"
        :rows="observaciones"
        fixed
        min-width="52rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="Aún no has registrado observaciones"
        empty-description="Cuando observes un avance de alguno de tus tesistas, aparecerá aquí junto con su estado."
        empty-icon="message-square"
      >
        <template #cell-actions="{ row }">
          <div class="flex justify-end">
            <UiButton
              size="xs"
              variant="secondary"
              icon="eye"
              @click="notImplemented(`Ver observación de ${row.tesista}`)"
            >
              Ver
            </UiButton>
          </div>
        </template>
      </UiTable>
    </UiCard>

    <!-- ── Modal: nueva observación ─────────────────────── -->
    <UiModal
      v-model:open="newObservationModalOpen"
      title="Nueva observación"
      description="Indica a cuál de tus tesistas corresponde y qué debe corregir."
      icon="message-square"
      size="md"
    >
      <UiAlert
        v-if="!tesistasAsignados.length"
        tone="info"
        icon="info"
        title="Aún no tienes tesistas asignados"
        class="mb-0"
      >
        Cuando la coordinación te asigne tesistas, podrás elegirlos aquí para registrar observaciones.
      </UiAlert>

      <div v-else class="flex flex-col gap-5">
        <UiSelect
          v-model="selectedTesista"
          label="Tesista"
          required
          :options="tesistaOptions"
          placeholder="Selecciona al tesista"
        />

        <UiInput v-model="chapter" label="Capítulo o sección observada" required placeholder="Ej. Capítulo III · Metodología" />

        <UiTextarea
          v-model="detail"
          label="Detalle de la observación"
          required
          hint="Describe con claridad qué debe corregir o justificar."
          :rows="4"
        />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="newObservationModalOpen = false">Cancelar</UiButton>
        <UiButton
          icon="check"
          :disabled="!tesistasAsignados.length || !selectedTesista || !chapter || !detail"
          @click="createObservation"
        >
          Registrar observación
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
