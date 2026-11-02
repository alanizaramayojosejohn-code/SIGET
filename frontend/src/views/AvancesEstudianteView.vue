<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiButton,
  UiCard,
  UiFileDrop,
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
  { label: 'Panel', to: `/${auth.user?.role ?? 'universitario'}`, icon: 'layout-dashboard' },
  { label: 'Mis avances' },
])

// ── Entregas que mi asesor define para mi expediente ──────────

interface EntregaAsignada {
  id: string
  titulo: string
  descripcion: string
  fechaLimite: string
  estado: string
}

const entregasAsignadas = ref<EntregaAsignada[]>([])

const entregaColumns: TableColumn[] = [
  { key: 'titulo', label: 'Entrega' },
  { key: 'fechaLimite', label: 'Fecha límite', width: '10rem' },
  { key: 'estado', label: 'Estado', width: '9rem' },
]

// ── Avances que he enviado ─────────────────────────────────────

interface AvanceEnviado {
  id: string
  entrega: string
  archivo: string
  enviadoEl: string
  estado: string
}

const avancesEnviados = ref<AvanceEnviado[]>([])

const avanceColumns: TableColumn[] = [
  { key: 'entrega', label: 'Entrega' },
  { key: 'archivo', label: 'Archivo', hideOnMobile: true },
  { key: 'enviadoEl', label: 'Enviado', width: '10rem' },
  { key: 'estado', label: 'Estado', width: '9rem' },
]

// ── Modal: subir avance ──────────────────────────────────────

const uploadModalOpen = ref(false)
const selectedEntrega = ref<string | number | null>(null)
const uploadFile = ref<File[]>([])
const comment = ref('')

const entregaOptions = computed<SelectOption[]>(() =>
  entregasAsignadas.value.map((e) => ({ value: e.id, label: e.titulo })),
)

function openUploadModal() {
  selectedEntrega.value = null
  uploadFile.value = []
  comment.value = ''
  uploadModalOpen.value = true
}

function submitAvance() {
  uploadModalOpen.value = false
  notImplemented('Subir avance')
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Mis avances"
      description="Sube tus avances según las entregas que registre tu asesor y revisa el estado de cada envío."
      icon="list-checks"
      :breadcrumbs="crumbs"
    >
      <template #actions>
        <UiButton icon="upload" @click="openUploadModal">Subir avance</UiButton>
      </template>
    </UiPageHeader>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-3">
      <UiStatCard
        label="Entregas asignadas"
        :value="entregasAsignadas.length"
        icon="clipboard-list"
        tone="primary"
        hint="Definidas por tu asesor"
      />
      <UiStatCard
        label="Avances enviados"
        :value="avancesEnviados.length"
        icon="upload"
        tone="accent"
        hint="En este periodo"
      />
      <UiStatCard
        label="Pendientes de revisión"
        :value="0"
        icon="clock"
        tone="neutral"
        hint="Avances que esperan respuesta de tu asesor"
      />
    </section>

    <!-- ── Entregas asignadas ───────────────────────────── -->
    <UiCard
      title="Entregas asignadas por tu asesor"
      description="Lo que tu asesor espera que presentes y para cuándo."
      icon="clipboard-list"
      padding="none"
      flush-header
    >
      <UiTable
        :columns="entregaColumns"
        :rows="entregasAsignadas"
        fixed
        min-width="40rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="Aún no tienes entregas asignadas"
        empty-description="Tu asesor aún no ha registrado entregas para tu expediente. Aparecerán aquí en cuanto las defina."
        empty-icon="clipboard-list"
      />
    </UiCard>

    <!-- ── Avances enviados ─────────────────────────────── -->
    <UiCard
      title="Avances enviados"
      description="Historial de lo que has subido y su estado de revisión."
      icon="upload"
      padding="none"
      flush-header
    >
      <UiTable
        :columns="avanceColumns"
        :rows="avancesEnviados"
        fixed
        min-width="40rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="Aún no has subido avances"
        empty-description="Los avances que envíes para cada entrega aparecerán aquí junto con su estado de revisión."
        empty-icon="inbox"
      />
    </UiCard>

    <!-- ── Modal: subir avance ──────────────────────────── -->
    <UiModal
      v-model:open="uploadModalOpen"
      title="Subir avance"
      description="Envía un archivo correspondiente a una de las entregas registradas por tu asesor."
      icon="upload"
      size="md"
    >
      <UiAlert
        v-if="!entregasAsignadas.length"
        tone="info"
        icon="info"
        title="Aún no puedes subir avances"
        class="mb-0"
      >
        Tu asesor debe registrar al menos una entrega para tu expediente antes de que puedas enviar un avance.
      </UiAlert>

      <div v-else class="flex flex-col gap-5">
        <UiSelect
          v-model="selectedEntrega"
          label="Entrega"
          required
          :options="entregaOptions"
          placeholder="Selecciona la entrega"
        />

        <UiFileDrop v-model="uploadFile" label="Archivo" accept=".pdf,.docx" required />

        <UiTextarea
          v-model="comment"
          label="Comentario para tu asesor"
          hint="Opcional: agrega contexto sobre este avance."
          :rows="3"
        />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="uploadModalOpen = false">Cancelar</UiButton>
        <UiButton
          icon="send"
          :disabled="!entregasAsignadas.length || !selectedEntrega || !uploadFile.length"
          @click="submitAvance"
        >
          Enviar
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
