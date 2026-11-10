<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { api, apiErrorMessage } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import type { AsesorCargaApi } from '@/lib/tesis-api'
import {
  PASSWORD_SUFFIX,
  downloadCsv,
  downloadStudentsTemplate,
  readTable,
  tableToStudents,
  type StudentRowInput,
} from '@/lib/tabular'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiFileDrop,
  UiInput,
  UiModal,
  UiSelect,
  UiTable,
  useToast,
  type BadgeTone,
  type SelectOption,
  type TableColumn,
} from '@/ui'

type RowStatus = 'valid' | 'invalid' | 'created' | 'partial' | 'failed'

interface ResultRow {
  row: number
  name: string
  email: string
  carnet: string
  studentCode: string | null
  thesisTitle: string | null
  advisor: { id: string; name: string } | null
  emailAdjusted: boolean
  status: RowStatus
  errors: string[]
}

interface ImportResponse {
  dryRun: boolean
  summary: { total: number; valid: number; invalid: number; created: number; partial: number; failed: number }
  rows: ResultRow[]
}

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ done: [] }>()
const toast = useToast()

/** Periodo vigente: enero–junio es «I» y julio–diciembre «II». */
function currentPeriod() {
  const now = new Date()
  return `${now.getFullYear()}-${now.getMonth() < 6 ? 'I' : 'II'}`
}

const files = ref<File[]>([])
const students = ref<StudentRowInput[]>([])
const fileError = ref('')
const period = ref(currentPeriod())
const advisorId = ref<string | number | null>('')
const advisors = ref<AsesorCargaApi[]>([])
const result = ref<ImportResponse | null>(null)
const working = ref(false)
const stage = ref<'preview' | 'done'>('preview')
const requestError = ref('')

const periodValid = computed(() => /^\d{4}-(I|II)$/.test(period.value.trim()))

const advisorOptions = computed<SelectOption[]>(() => [
  { value: '', label: 'Sin asesor por defecto' },
  ...advisors.value.map((a) => ({
    value: a.id,
    label: `${a.name} · ${a.load}/${a.capacity}${a.full ? ' (sin cupo)' : ''}`,
    disabled: a.full,
  })),
])

function reset() {
  files.value = []
  students.value = []
  fileError.value = ''
  result.value = null
  stage.value = 'preview'
  requestError.value = ''
  period.value = currentPeriod()
  advisorId.value = ''
}

watch(open, async (isOpen) => {
  if (!isOpen) return
  reset()
  if (!backendEnabled) return
  try {
    advisors.value = (await api.get<{ data: AsesorCargaApi[] }>('/advisors/load')).data.data
  } catch {
    advisors.value = []
  }
})

async function run(dryRun: boolean) {
  if (!students.value.length || !periodValid.value || working.value) return
  working.value = true
  requestError.value = ''
  try {
    const { data } = await api.post<ImportResponse>(
      '/imports/students',
      {
        rows: students.value,
        period: period.value.trim(),
        dryRun,
        ...(advisorId.value ? { defaultAdvisorId: advisorId.value } : {}),
      },
      { timeout: 180_000 },
    )
    result.value = data
    if (!dryRun) {
      stage.value = 'done'
      emit('done')
      toast.success('Alta masiva terminada', {
        description: `${data.summary.created} cuenta(s) creada(s).`,
        icon: 'check-circle',
      })
    }
  } catch (error) {
    requestError.value = apiErrorMessage(error, 'No se pudo procesar el archivo.')
  } finally {
    working.value = false
  }
}

async function onFiles(list: File[]) {
  files.value = list
  students.value = []
  result.value = null
  fileError.value = ''
  requestError.value = ''
  const file = list[0]
  if (!file) return
  try {
    const parsed = tableToStudents(await readTable(file))
    if (parsed.error) {
      fileError.value = parsed.error
      return
    }
    students.value = parsed.rows
  } catch {
    fileError.value = 'No se pudo leer el archivo. Usa la plantilla (.xlsx o .csv).'
    return
  }
  await run(true)
}

// Cambiar el periodo o el asesor por defecto cambia la validación.
watch([period, advisorId], () => {
  if (stage.value === 'preview' && students.value.length && periodValid.value) void run(true)
})

const statusMeta: Record<RowStatus, { label: string; tone: BadgeTone }> = {
  valid: { label: 'Lista', tone: 'success' },
  invalid: { label: 'Con errores', tone: 'danger' },
  created: { label: 'Creada', tone: 'success' },
  partial: { label: 'Sin tesis', tone: 'warning' },
  failed: { label: 'Falló', tone: 'danger' },
}

const columns: TableColumn[] = [
  { key: 'row', label: '#', width: '3rem' },
  { key: 'name', label: 'Estudiante' },
  { key: 'email', label: 'Correo y contraseña', width: '17rem' },
  { key: 'thesis', label: 'Tesis y asesor', width: '15rem', hideOnMobile: true },
  { key: 'status', label: 'Estado', width: '13rem' },
]

const rows = computed(() => (result.value?.rows ?? []).map((r) => ({ ...r, id: r.row })))
const summary = computed(() => result.value?.summary ?? null)
const canCreate = computed(() => stage.value === 'preview' && (summary.value?.valid ?? 0) > 0 && !working.value)

function downloadCredentials() {
  const created = (result.value?.rows ?? []).filter((r) => r.status === 'created' || r.status === 'partial')
  downloadCsv('credenciales-estudiantes.csv', [
    ['nombre', 'correo', 'contrasena_provisional'],
    ...created.map((r) => [r.name, r.email, `${r.carnet}${PASSWORD_SUFFIX}`]),
  ])
}

function downloadReport() {
  downloadCsv('resultado-importacion.csv', [
    ['fila', 'nombre', 'correo', 'estado', 'observaciones'],
    ...(result.value?.rows ?? []).map((r) => [String(r.row), r.name, r.email, statusMeta[r.status].label, r.errors.join(' | ')]),
  ])
}
</script>

<template>
  <UiModal
    v-model:open="open"
    title="Alta masiva de estudiantes"
    description="Sube una planilla con los estudiantes: se crea su cuenta y, si indicas el título, su tesis con asesor."
    icon="users"
    size="xl"
    :persistent="working"
  >
    <div class="flex flex-col gap-5">
      <!-- ── Paso 1: archivo y opciones ─────────────────── -->
      <template v-if="stage === 'preview'">
        <UiAlert tone="info" icon="info" title="Cómo se crean las cuentas">
          El correo es <strong>nombre.apellido@sistemas.edu.bo</strong> (primer nombre y primer apellido) y la
          contraseña provisional es el <strong>carnet seguido de {{ PASSWORD_SUFFIX }}</strong>. Cada estudiante deberá
          cambiarla en su primer ingreso.
        </UiAlert>

        <div class="grid gap-4 sm:grid-cols-2">
          <UiInput
            v-model="period"
            label="Periodo de las tesis"
            placeholder="2026-II"
            :error="periodValid ? '' : 'Usa el formato AAAA-I o AAAA-II.'"
          />
          <UiSelect
            v-model="advisorId"
            label="Asesor por defecto"
            :options="advisorOptions"
            hint="Se usa en las filas con tesis que no traen asesor."
          />
        </div>

        <div class="flex flex-col gap-2">
          <UiFileDrop
            :model-value="files"
            label="Planilla de estudiantes"
            accept=".xlsx,.csv"
            :max-size-mb="5"
            :error="fileError"
            @update:model-value="onFiles"
            @reject="(reason: string) => (fileError = reason)"
          />
          <div>
            <UiButton variant="link" size="sm" icon="download" @click="downloadStudentsTemplate">
              Descargar plantilla (.csv)
            </UiButton>
          </div>
        </div>
      </template>

      <UiAlert v-if="requestError" tone="danger" title="No se pudo procesar">{{ requestError }}</UiAlert>

      <!-- ── Resumen ────────────────────────────────────── -->
      <div v-if="summary" class="flex flex-wrap items-center gap-2">
        <UiBadge tone="outline" icon="users">{{ summary.total }} filas</UiBadge>
        <template v-if="stage === 'preview'">
          <UiBadge tone="success" icon="check-circle">{{ summary.valid }} listas</UiBadge>
          <UiBadge v-if="summary.invalid" tone="danger" icon="alert-triangle">
            {{ summary.invalid }} con errores (se omitirán)
          </UiBadge>
        </template>
        <template v-else>
          <UiBadge tone="success" icon="check-circle">{{ summary.created }} creadas</UiBadge>
          <UiBadge v-if="summary.partial" tone="warning" icon="alert-triangle">{{ summary.partial }} sin tesis</UiBadge>
          <UiBadge v-if="summary.failed + summary.invalid" tone="danger" icon="x-circle">
            {{ summary.failed + summary.invalid }} no creadas
          </UiBadge>
        </template>
      </div>

      <!-- ── Vista previa / resultado ───────────────────── -->
      <UiTable
        v-if="rows.length"
        :columns="columns"
        :rows="rows"
        :loading="working && stage === 'preview'"
        compact
        fixed
        min-width="52rem"
      >
        <template #cell-row="{ row }">
          <span class="text-[12px] tabular-nums text-text-muted">{{ row.row }}</span>
        </template>

        <template #cell-name="{ row }">
          <p class="truncate text-[13px] font-medium text-text">{{ row.name || '—' }}</p>
          <p class="font-mono text-[11px] text-text-subtle">
            {{ row.carnet || 'sin carnet' }}<template v-if="row.studentCode"> · {{ row.studentCode }}</template>
          </p>
        </template>

        <template #cell-email="{ row }">
          <template v-if="row.email">
            <p class="truncate text-[12.5px] text-text">{{ row.email }}</p>
            <p class="font-mono text-[11px] text-text-subtle">
              {{ row.carnet }}{{ PASSWORD_SUFFIX }}
              <UiBadge v-if="row.emailAdjusted" tone="warning" size="sm" class="ml-1">número añadido</UiBadge>
            </p>
          </template>
          <span v-else class="text-[12px] text-text-subtle">—</span>
        </template>

        <template #cell-thesis="{ row }">
          <template v-if="row.thesisTitle">
            <p class="line-clamp-2 text-[12px] leading-snug text-text">{{ row.thesisTitle }}</p>
            <p class="mt-0.5 truncate text-[11.5px] text-text-subtle">{{ row.advisor?.name ?? 'Sin asesor' }}</p>
          </template>
          <span v-else class="text-[12px] text-text-subtle">Solo cuenta</span>
        </template>

        <template #cell-status="{ row }">
          <UiBadge :tone="statusMeta[row.status as RowStatus].tone" size="sm">
            {{ statusMeta[row.status as RowStatus].label }}
          </UiBadge>
          <p v-for="error in row.errors" :key="error" class="mt-1 text-[11.5px] leading-snug text-danger">{{ error }}</p>
        </template>
      </UiTable>
    </div>

    <template #footer>
      <template v-if="stage === 'preview'">
        <UiButton variant="ghost" :disabled="working" @click="open = false">Cancelar</UiButton>
        <UiButton icon="user-plus" :loading="working" :disabled="!canCreate" @click="run(false)">
          Crear {{ summary?.valid ?? 0 }} cuenta{{ summary?.valid === 1 ? '' : 's' }}
        </UiButton>
      </template>
      <template v-else>
        <UiButton variant="secondary" icon="download" @click="downloadReport">Descargar resultado</UiButton>
        <UiButton variant="secondary" icon="lock" :disabled="!summary?.created && !summary?.partial" @click="downloadCredentials">
          Descargar credenciales
        </UiButton>
        <UiButton icon="check" @click="open = false">Listo</UiButton>
      </template>
    </template>
  </UiModal>
</template>
