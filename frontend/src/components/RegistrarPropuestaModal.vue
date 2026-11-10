<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { cargarLineas, cargarPeriodos, type LineaApi, type PeriodoApi } from '@/lib/catalogos'
import { modalidadLabel, type AsesorCargaApi, type ModalidadApi, type TesisApiCompleta } from '@/lib/tesis-api'
import { UiAlert, UiButton, UiInput, UiModal, UiSelect, useToast, type SelectOption } from '@/ui'

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ created: [tesis: { id: string; code: string }] }>()

const toast = useToast()

interface UsuarioApi {
  id: string
  name: string
  email: string
  studentCode: string | null
  active?: boolean
}

/** Periodo académico en curso: I de enero a julio, II de agosto a diciembre. */
function periodoActual(): string {
  const now = new Date()
  return `${now.getFullYear()}-${now.getMonth() < 7 ? 'I' : 'II'}`
}

const estudiante = ref<string | number | null>(null)
const titulo = ref<string | number | null>('')
const linea = ref<string | number | null>(null)
const modalidad = ref<string | number | null>('tesis')
const periodo = ref<string | number | null>(periodoActual())
const asesor = ref<string | number | null>('')

const lineas = ref<LineaApi[]>([])
const periodos = ref<PeriodoApi[]>([])
const estudiantes = ref<UsuarioApi[]>([])
const asesores = ref<AsesorCargaApi[]>([])
const cargando = ref(false)
const errorCarga = ref('')
const guardando = ref(false)
const intentado = ref(false)

const demoEstudiantes: UsuarioApi[] = [
  { id: 'u-demo-1', name: 'Rocío Condori Apaza', email: 'rocio.condori@sistemas.edu.bo', studentCode: '2021-30112' },
  { id: 'u-demo-2', name: 'Kevin Flores Arce', email: 'kevin.flores@sistemas.edu.bo', studentCode: '2021-30455' },
]
const demoAsesores: AsesorCargaApi[] = [
  { id: 'd-demo-1', name: 'Mg. Carla Meneses Villar', area: 'Ciencia de datos', load: 5, capacity: 8, full: false },
  { id: 'd-demo-2', name: 'Dr. Hernán Cáceres Loayza', area: 'Aprendizaje automático', load: 8, capacity: 8, full: true },
]

/** Universitarios activos que aún no tienen tesis, y docentes con su carga como asesor. */
async function cargar() {
  errorCarga.value = ''
  // Los catálogos son opcionales: sin ellos se escriben línea y periodo a mano.
  void Promise.all([cargarLineas(true), cargarPeriodos()])
    .then(([l, p]) => {
      lineas.value = l
      periodos.value = p
      const vigente = p.find((x) => x.current)
      if (vigente) periodo.value = vigente.code
    })
    .catch(() => undefined)
  if (!backendEnabled) {
    estudiantes.value = demoEstudiantes
    asesores.value = demoAsesores
    return
  }
  cargando.value = true
  try {
    const [usuarios, tesis, carga] = await Promise.all([
      api.get<UsuarioApi[]>('/users', { params: { role: 'universitario' } }).then((r) => r.data),
      listarTodo<TesisApiCompleta>('/theses'),
      api.get<{ data: AsesorCargaApi[] }>('/advisors/load').then((r) => r.data.data),
    ])
    const conTesis = new Set(tesis.map((t) => t.student.id))
    estudiantes.value = usuarios.filter((u) => u.active !== false && !conTesis.has(u.id))
    asesores.value = carga
  } catch (error) {
    errorCarga.value = apiErrorMessage(error, 'No pudimos cargar estudiantes y docentes.')
  } finally {
    cargando.value = false
  }
}

watch(open, (value) => {
  if (!value) return
  estudiante.value = null
  titulo.value = ''
  linea.value = null
  modalidad.value = 'tesis'
  periodo.value = periodoActual()
  asesor.value = ''
  intentado.value = false
  cargar()
})

const opcionesEstudiante = computed<SelectOption[]>(() =>
  estudiantes.value.map((e) => ({ value: e.id, label: e.studentCode ? `${e.name} · ${e.studentCode}` : e.name })),
)
const opcionesAsesor = computed<SelectOption[]>(() => [
  { value: '', label: 'Sin asesor por ahora' },
  ...asesores.value.map((a) => ({
    value: a.id,
    label: `${a.name} · ${a.load}/${a.capacity}${a.full ? ' (sin cupo)' : ''}`,
    disabled: a.full,
  })),
])
const opcionesLinea = computed<SelectOption[]>(() => lineas.value.map((l) => ({ value: l.name, label: l.name })))
const opcionesPeriodo = computed<SelectOption[]>(() =>
  periodos.value.map((p) => ({ value: p.code, label: p.current ? `${p.code} (vigente)` : p.code })),
)

const opcionesModalidad: SelectOption[] = (Object.keys(modalidadLabel) as ModalidadApi[]).map((m) => ({
  value: m,
  label: modalidadLabel[m],
}))

const str = (v: string | number | null) => String(v ?? '').trim()

const errores = computed(() => ({
  estudiante: estudiante.value ? '' : 'Elige al estudiante',
  titulo: str(titulo.value).length >= 5 ? '' : 'Mínimo 5 caracteres',
  linea: str(linea.value).length >= 2 ? '' : 'Mínimo 2 caracteres',
  periodo: /^\d{4}-(I|II)$/.test(str(periodo.value)) ? '' : 'Formato AAAA-I o AAAA-II',
}))
const valido = computed(() => Object.values(errores.value).every((e) => !e))
const mostrar = (campo: keyof typeof errores.value) => (intentado.value ? errores.value[campo] || undefined : undefined)

async function registrar() {
  intentado.value = true
  if (!valido.value || guardando.value) return
  guardando.value = true
  try {
    const body = {
      studentId: String(estudiante.value),
      title: str(titulo.value),
      line: str(linea.value),
      modality: modalidad.value as ModalidadApi,
      period: str(periodo.value),
      ...(asesor.value ? { tutors: [{ tutorId: String(asesor.value), role: 'asesor' }] } : {}),
    }
    const creada = backendEnabled
      ? (await api.post<TesisApiCompleta>('/theses', body)).data
      : { id: `demo-${Date.now()}`, code: `EXP-${new Date().getFullYear()}-0${Math.floor(Math.random() * 900 + 100)}` }
    toast.success('Propuesta registrada', { description: `${creada.code} · ${body.title}`, icon: 'check-circle' })
    open.value = false
    emit('created', creada)
  } catch (error) {
    toast.error('No se pudo registrar', { description: apiErrorMessage(error) })
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <UiModal
    v-model:open="open"
    title="Registrar propuesta"
    description="Crea el expediente de tesis de un estudiante. Coordinación luego aprueba u observa el tema."
    icon="file-text"
    size="lg"
  >
    <UiAlert v-if="errorCarga" tone="danger" icon="alert-triangle" title="Error de carga" class="mb-4">
      {{ errorCarga }}
    </UiAlert>

    <div class="grid gap-4 sm:grid-cols-2">
      <UiSelect
        v-model="estudiante"
        class="sm:col-span-2"
        :options="opcionesEstudiante"
        label="Estudiante"
        :placeholder="cargando ? 'Cargando…' : opcionesEstudiante.length ? 'Seleccionar…' : 'Todos los estudiantes ya tienen tesis'"
        :disabled="cargando || !opcionesEstudiante.length"
        :error="mostrar('estudiante')"
        hint="Solo aparecen universitarios activos que aún no tienen tesis."
        required
      />
      <UiInput
        v-model="titulo"
        class="sm:col-span-2"
        label="Título tentativo"
        placeholder="Ej. Modelo predictivo de deserción estudiantil…"
        :error="mostrar('titulo')"
        required
      />
      <UiSelect
        v-if="opcionesLinea.length"
        v-model="linea"
        :options="opcionesLinea"
        label="Línea de investigación"
        :error="mostrar('linea')"
        required
      />
      <UiInput v-else v-model="linea" label="Línea de investigación" placeholder="Ej. Ciencia de datos" :error="mostrar('linea')" required />
      <UiSelect v-model="modalidad" :options="opcionesModalidad" label="Modalidad" required />
      <UiSelect v-if="opcionesPeriodo.length" v-model="periodo" :options="opcionesPeriodo" label="Periodo" :error="mostrar('periodo')" required />
      <UiInput v-else v-model="periodo" label="Periodo" placeholder="2026-II" :error="mostrar('periodo')" required />
      <UiSelect
        v-model="asesor"
        :options="opcionesAsesor"
        label="Asesor principal"
        hint="Opcional. Puedes asignarlo después."
        :disabled="cargando"
      />
    </div>

    <template #footer>
      <UiButton variant="ghost" @click="open = false">Cancelar</UiButton>
      <UiButton icon="plus" :loading="guardando" :disabled="cargando" @click="registrar">Registrar</UiButton>
    </template>
  </UiModal>
</template>
