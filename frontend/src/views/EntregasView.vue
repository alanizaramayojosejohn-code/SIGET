<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
  UiButton,
  UiCard,
  UiInput,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiStatCard,
  UiTable,
  UiTabs,
  UiTextarea,
  useToast,
  type Crumb,
  type SelectOption,
  type TabItem,
  type TableColumn,
} from '@/ui'

const toast = useToast()
const auth = useAuthStore()

function notImplemented(what: string) {
  toast.info(what, { description: 'Se habilitará al conectar el backend.', icon: 'info' })
}

const crumbs = computed<Crumb[]>(() => [
  { label: 'Panel', to: `/${auth.user?.role ?? 'docente'}`, icon: 'layout-dashboard' },
  { label: 'Entregas' },
])

// ── Entregas que he creado ───────────────────────────────────

interface Entrega {
  id: string
  titulo: string
  tipo: string
  fechaLimite: string
  tesistas: number
  estado: string
}

const entregas = ref<Entrega[]>([])

const entregaColumns: TableColumn[] = [
  { key: 'titulo', label: 'Título' },
  { key: 'tipo', label: 'Tipo', width: '11rem', hideOnMobile: true },
  { key: 'fechaLimite', label: 'Fecha límite', width: '9rem' },
  { key: 'tesistas', label: 'Tesistas', width: '7rem', align: 'right' },
  { key: 'actions', label: '', width: '6rem', align: 'right' },
]

// ── Avances que me llegan de mis tesistas ───────────────────

interface AvanceRecibido {
  id: string
  tesista: string
  expediente: string
  entrega: string
  enviadoEl: string
  estado: string
}

const avancesRecibidos = ref<AvanceRecibido[]>([])

const avanceColumns: TableColumn[] = [
  { key: 'tesista', label: 'Tesista' },
  { key: 'expediente', label: 'Expediente', width: '10rem', hideOnMobile: true },
  { key: 'entrega', label: 'Entrega', width: '12rem' },
  { key: 'enviadoEl', label: 'Enviado', width: '9rem' },
  { key: 'actions', label: '', width: '7.5rem', align: 'right' },
]

// ── Alcance (tabs) ────────────────────────────────────────────

type Scope = 'entregas' | 'avances'
const scope = ref<Scope>('entregas')

const tabs = computed<TabItem[]>(() => [
  { value: 'entregas', label: 'Entregas', icon: 'clipboard-list', count: entregas.value.length },
  { value: 'avances', label: 'Avances recibidos', icon: 'inbox', count: avancesRecibidos.value.length },
])

// ── Modal: nueva entrega ─────────────────────────────────────

const newEntregaModalOpen = ref(false)
const title = ref('')
const type = ref<string | number | null>(null)
const dueDate = ref('')
const instructions = ref('')

const typeOptions: SelectOption[] = [
  { value: 'plan', label: 'Plan de tesis' },
  { value: 'avance', label: 'Informe de avance' },
  { value: 'final', label: 'Informe final' },
  { value: 'otro', label: 'Otro' },
]

function openNewEntregaModal() {
  title.value = ''
  type.value = null
  dueDate.value = ''
  instructions.value = ''
  newEntregaModalOpen.value = true
}

function createEntrega() {
  newEntregaModalOpen.value = false
  notImplemented('Crear entrega')
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Entregas"
      description="Crea las entregas que tus tesistas deben presentar y revisa los avances que te llegan."
      icon="clipboard-list"
      :breadcrumbs="crumbs"
    >
      <template #actions>
        <UiButton icon="plus" @click="openNewEntregaModal">Nueva entrega</UiButton>
      </template>
    </UiPageHeader>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-3">
      <UiStatCard
        label="Entregas creadas"
        :value="entregas.length"
        icon="clipboard-list"
        tone="primary"
        hint="En este periodo"
      />
      <UiStatCard
        label="Avances por revisar"
        :value="avancesRecibidos.length"
        icon="inbox"
        tone="warning"
        hint="Enviados por tus tesistas"
      />
      <UiStatCard
        label="Tesistas con avances al día"
        :value="0"
        icon="user-check"
        tone="neutral"
        hint="Respecto al total asignado"
      />
    </section>

    <!-- ── Alcance ──────────────────────────────────────── -->
    <UiTabs v-model="scope" :items="tabs" variant="pills" size="sm" />

    <!-- ── Entregas creadas ─────────────────────────────── -->
    <UiCard
      v-if="scope === 'entregas'"
      title="Entregas creadas"
      description="Plazos y requisitos que tus tesistas deben cumplir."
      icon="clipboard-list"
      padding="none"
      flush-header
    >
      <UiTable
        :columns="entregaColumns"
        :rows="entregas"
        fixed
        min-width="48rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="Aún no has creado entregas"
        empty-description="Crea la primera entrega para que tus tesistas sepan qué deben presentar y cuándo."
        empty-icon="clipboard-list"
      >
        <template #cell-actions="{ row }">
          <div class="flex justify-end">
            <UiButton size="xs" variant="secondary" icon="eye" @click="notImplemented(`Ver entrega ${row.titulo}`)">
              Ver
            </UiButton>
          </div>
        </template>
      </UiTable>
    </UiCard>

    <!-- ── Avances recibidos ────────────────────────────── -->
    <UiCard
      v-else
      title="Avances recibidos"
      description="Los avances que tus tesistas suban para cada entrega aparecerán aquí."
      icon="inbox"
      padding="none"
      flush-header
    >
      <UiTable
        :columns="avanceColumns"
        :rows="avancesRecibidos"
        fixed
        min-width="54rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="Aún no llegan avances"
        empty-description="En cuanto un tesista suba un avance para alguna entrega, aparecerá aquí para que lo revises."
        empty-icon="inbox"
      >
        <template #cell-actions="{ row }">
          <div class="flex justify-end">
            <UiButton
              size="xs"
              variant="secondary"
              icon="eye"
              @click="notImplemented(`Revisar avance de ${row.tesista}`)"
            >
              Revisar
            </UiButton>
          </div>
        </template>
      </UiTable>
    </UiCard>

    <!-- ── Modal: nueva entrega ─────────────────────────── -->
    <UiModal
      v-model:open="newEntregaModalOpen"
      title="Nueva entrega"
      description="Define qué deben presentar tus tesistas y antes de cuándo."
      icon="clipboard-list"
      size="md"
    >
      <div class="flex flex-col gap-5">
        <UiInput v-model="title" label="Título" required placeholder="Ej. Informe de avance II" />

        <div class="grid gap-4 sm:grid-cols-2">
          <UiSelect v-model="type" label="Tipo" required :options="typeOptions" placeholder="Selecciona el tipo" />
          <UiInput v-model="dueDate" type="date" label="Fecha límite" required />
        </div>

        <UiTextarea
          v-model="instructions"
          label="Indicaciones para tus tesistas"
          hint="Describe qué debe incluir el avance."
          :rows="3"
        />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="newEntregaModalOpen = false">Cancelar</UiButton>
        <UiButton icon="check" :disabled="!title || !type || !dueDate" @click="createEntrega">
          Crear entrega
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
