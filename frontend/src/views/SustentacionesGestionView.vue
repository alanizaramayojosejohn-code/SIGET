<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { imprimirDocumento } from '@/lib/exportar'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiInput,
  UiModal,
  UiPageHeader,
  UiRadioGroup,
  UiSkeleton,
  UiTabs,
  UiTextarea,
  formatDateTime,
  formatRelative,
  useToast,
  type IconName,
  type TabItem,
} from '@/ui'

/** Defensa tal como la devuelve `GET /defenses`. */
interface DefensaApi {
  id: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  note: string
  status: 'programada' | 'realizada'
  heldAt: string | null
  thesis: { id: string; code: string; title: string; status: string }
  student: { id: string; name: string }
  jury: { id: string; name: string; role: string }[]
  acta: {
    closed: boolean
    closedAt: string | null
    finalScore: number | null
    result: 'aprobado' | 'desaprobado' | null
    complete?: boolean
    scores?: { jurorId: string; name: string; role: string; score: number | null }[]
  }
}

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const esAdmin = computed(() => !backendEnabled || auth.user?.role === 'administrador')
const cargoLabel: Record<string, string> = { presidente: 'Presidente', secretario: 'Secretario', vocal: 'Vocal' }

// ── Datos ────────────────────────────────────────────────────

function enDias(dias: number, hora = 10): string {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  d.setHours(hora, 0, 0, 0)
  return d.toISOString()
}

const jurado = [
  { id: 'j1', name: 'Dr. Raúl Ticona Flores', role: 'presidente' },
  { id: 'j2', name: 'Dr. Hernán Cáceres Loayza', role: 'secretario' },
  { id: 'j3', name: 'Mg. Sofía Rivas Prado', role: 'vocal' },
]
const demo: DefensaApi[] = [
  {
    id: 'df1', startsAt: enDias(4), mode: 'presencial', place: 'Auditorio A', note: '', status: 'programada', heldAt: null,
    thesis: { id: 't1', code: 'EXP-2026-0188', title: 'Arquitectura de microservicios para la gestión académica', status: 'sustentacion' },
    student: { id: 's1', name: 'Mariana Huanca Torres' }, jury: jurado,
    acta: { closed: false, closedAt: null, finalScore: null, result: null, complete: false, scores: jurado.map((j) => ({ jurorId: j.id, name: j.name, role: j.role, score: null })) },
  },
  {
    id: 'df2', startsAt: enDias(-1, 15), mode: 'virtual', place: 'https://meet.sistemas.edu.bo/sus-0179', note: '', status: 'programada', heldAt: null,
    thesis: { id: 't2', code: 'EXP-2026-0179', title: 'Detección temprana de plagas con visión por computadora', status: 'sustentacion' },
    student: { id: 's2', name: 'Luis Quispe Mamani' }, jury: jurado,
    acta: { closed: false, closedAt: null, finalScore: null, result: null, complete: false, scores: jurado.map((j) => ({ jurorId: j.id, name: j.name, role: j.role, score: null })) },
  },
  {
    id: 'df3', startsAt: enDias(-12), mode: 'presencial', place: 'Sala de grados', note: '', status: 'realizada', heldAt: enDias(-12, 12),
    thesis: { id: 't3', code: 'EXP-2026-0152', title: 'Chatbot de orientación vocacional con modelos de lenguaje', status: 'sustentacion' },
    student: { id: 's3', name: 'Ana Torrico Vargas' }, jury: jurado,
    acta: { closed: false, closedAt: null, finalScore: null, result: null, complete: false, scores: [
      { jurorId: 'j1', name: jurado[0].name, role: 'presidente', score: 16 },
      { jurorId: 'j2', name: jurado[1].name, role: 'secretario', score: 15.5 },
      { jurorId: 'j3', name: jurado[2].name, role: 'vocal', score: null },
    ] },
  },
  {
    id: 'df4', startsAt: enDias(-30), mode: 'presencial', place: 'Auditorio B', note: '', status: 'realizada', heldAt: enDias(-30, 12),
    thesis: { id: 't4', code: 'EXP-2026-0121', title: 'Sistema de trazabilidad de medicamentos con blockchain', status: 'aprobada' },
    student: { id: 's4', name: 'Jorge Mendoza Rojas' }, jury: jurado,
    acta: { closed: true, closedAt: enDias(-29), finalScore: 15.7, result: 'aprobado', complete: true, scores: [
      { jurorId: 'j1', name: jurado[0].name, role: 'presidente', score: 16 },
      { jurorId: 'j2', name: jurado[1].name, role: 'secretario', score: 15 },
      { jurorId: 'j3', name: jurado[2].name, role: 'vocal', score: 16 },
    ] },
  },
]

const defensas = ref<DefensaApi[]>(backendEnabled ? [] : demo)
const cargando = ref(backendEnabled)
const errorCarga = ref('')

async function cargar() {
  if (!backendEnabled) return
  cargando.value = true
  errorCarga.value = ''
  try {
    defensas.value = await listarTodo<DefensaApi>('/defenses')
  } catch (error) {
    errorCarga.value = apiErrorMessage(error, 'No pudimos cargar las defensas.')
  } finally {
    cargando.value = false
  }
}

onMounted(cargar)

// ── Pestañas ─────────────────────────────────────────────────

const programadas = computed(() => defensas.value.filter((d) => d.status === 'programada'))
const realizadas = computed(() =>
  defensas.value
    .filter((d) => d.status === 'realizada')
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
)
const actasAbiertas = computed(() => realizadas.value.filter((d) => !d.acta.closed).length)

const tab = ref(route.name === 'gestion-actas' ? 'actas' : 'programadas')
watch(
  () => route.name,
  (name) => (tab.value = name === 'gestion-actas' ? 'actas' : 'programadas'),
)
watch(tab, (value) => {
  const name = value === 'actas' ? 'gestion-actas' : 'gestion-sustentaciones'
  if (route.name !== name) router.replace({ name })
})

const tabs = computed<TabItem[]>(() => [
  { value: 'programadas', label: 'Programadas', icon: 'calendar-check', count: programadas.value.length },
  { value: 'actas', label: 'Actas', icon: 'award', count: realizadas.value.length },
])

const yaPaso = (d: DefensaApi) => new Date(d.startsAt).getTime() <= Date.now()
const nota = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toFixed(1))
const abrirExpediente = (d: DefensaApi) => router.push({ name: 'tesis-detalle', params: { id: d.thesis.id } })

// ── Reprogramar ──────────────────────────────────────────────

const editando = ref<DefensaApi | null>(null)
const fecha = ref<string | number | null>('')
const hora = ref<string | number | null>('')
const modo = ref<string | number | null>('presencial')
const lugar = ref<string | number | null>('')
const notaJurado = ref('')
const guardando = ref(false)

const modeOptions = [
  { value: 'presencial', label: 'Presencial', icon: 'map-pin' as IconName },
  { value: 'virtual', label: 'Virtual', icon: 'video' as IconName },
]

const dos = (n: number) => String(n).padStart(2, '0')

function abrirEdicion(d: DefensaApi) {
  const at = new Date(d.startsAt)
  fecha.value = `${at.getFullYear()}-${dos(at.getMonth() + 1)}-${dos(at.getDate())}`
  hora.value = `${dos(at.getHours())}:${dos(at.getMinutes())}`
  modo.value = d.mode
  lugar.value = d.place
  notaJurado.value = d.note
  editando.value = d
}

const edicionAbierta = computed({
  get: () => editando.value !== null,
  set: (v) => {
    if (!v) editando.value = null
  },
})
const puedeGuardar = computed(() => Boolean(fecha.value && hora.value && String(lugar.value ?? '').trim().length >= 2))

async function guardarEdicion() {
  const d = editando.value
  if (!d || !puedeGuardar.value || guardando.value) return
  const body = {
    startsAt: new Date(`${fecha.value}T${hora.value}`).toISOString(),
    mode: modo.value as DefensaApi['mode'],
    place: String(lugar.value).trim(),
    note: notaJurado.value.trim(),
  }
  guardando.value = true
  try {
    if (backendEnabled) {
      const { data } = await api.patch<DefensaApi>(`/defenses/${d.id}`, body)
      Object.assign(d, data)
    } else {
      Object.assign(d, body)
    }
    toast.success('Defensa reprogramada', { description: `${d.thesis.code} · ${formatDateTime(d.startsAt)}`, icon: 'calendar-check' })
    editando.value = null
  } catch (error) {
    toast.error('No se pudo reprogramar', { description: apiErrorMessage(error) })
  } finally {
    guardando.value = false
  }
}

// ── Cancelar y dar por realizada ─────────────────────────────

const cancelando = ref<DefensaApi | null>(null)
const cancelAbierto = computed({
  get: () => cancelando.value !== null,
  set: (v) => {
    if (!v) cancelando.value = null
  },
})
const ocupado = ref<string | null>(null)

async function confirmarCancelacion() {
  const d = cancelando.value
  if (!d) return
  ocupado.value = d.id
  try {
    if (backendEnabled) await api.delete(`/defenses/${d.id}`)
    defensas.value = defensas.value.filter((x) => x.id !== d.id)
    toast.warning('Defensa cancelada', { description: `${d.thesis.code} queda lista para programarse de nuevo.`, icon: 'calendar' })
    cancelando.value = null
  } catch (error) {
    toast.error('No se pudo cancelar', { description: apiErrorMessage(error) })
  } finally {
    ocupado.value = null
  }
}

/** Coordinación cierra el acta cuando todo el jurado ya registró su nota. */
async function cerrarActa(d: DefensaApi) {
  ocupado.value = d.id
  try {
    if (backendEnabled) {
      Object.assign(d, (await api.post<DefensaApi>(`/defenses/${d.id}/close`)).data)
    } else {
      const notas = (d.acta.scores ?? []).map((s) => s.score as number)
      const promedio = Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10
      d.acta = { ...d.acta, closed: true, closedAt: new Date().toISOString(), finalScore: promedio, result: promedio >= 11 ? 'aprobado' : 'desaprobado' }
    }
    toast.success('Acta cerrada', { description: `${d.thesis.code} · nota final ${nota(d.acta.finalScore)}`, icon: 'award' })
  } catch (error) {
    toast.error('No se pudo cerrar el acta', { description: apiErrorMessage(error) })
  } finally {
    ocupado.value = null
  }
}

/** Acta de defensa lista para imprimir o guardar como PDF. */
function imprimirActa(d: DefensaApi) {
  const ok = imprimirDocumento({
    titulo: 'Acta de defensa',
    subtitulo: `${d.thesis.code} · ${d.thesis.title}`,
    datos: [
      ['Estudiante', d.student.name],
      ['Fecha', formatDateTime(d.startsAt)],
      ['Modalidad', d.mode === 'virtual' ? 'Virtual' : 'Presencial'],
      ['Lugar', d.place],
      ['Nota final', nota(d.acta.finalScore)],
      ['Resultado', d.acta.result === 'aprobado' ? 'APROBADO' : 'DESAPROBADO'],
      ['Acta cerrada', d.acta.closedAt ? formatDateTime(d.acta.closedAt) : '—'],
    ],
    columnas: ['Miembro del jurado', 'Cargo', 'Nota'],
    filas: (d.acta.scores ?? d.jury.map((j) => ({ ...j, score: null }))).map((s) => [
      s.name,
      cargoLabel[s.role] ?? s.role,
      nota(s.score),
    ]),
    pie: 'La nota final es el promedio de las notas del jurado, en escala vigesimal.',
    firmas: d.jury.map((j) => `${j.name} — ${cargoLabel[j.role] ?? j.role}`),
  })
  if (!ok) toast.error('El navegador bloqueó la ventana', { description: 'Permite las ventanas emergentes para imprimir.' })
}

/** Todo el jurado registró su nota. */
const actaCompleta = (d: DefensaApi) =>
  d.acta.complete ?? (!!d.acta.scores?.length && d.acta.scores.every((s) => s.score !== null))

async function darPorRealizada(d: DefensaApi) {
  ocupado.value = d.id
  try {
    if (backendEnabled) Object.assign(d, (await api.post<DefensaApi>(`/defenses/${d.id}/hold`)).data)
    else Object.assign(d, { status: 'realizada', heldAt: new Date().toISOString() })
    toast.success('Defensa realizada', { description: 'El jurado ya puede registrar sus notas en el acta.', icon: 'check-circle' })
  } catch (error) {
    toast.error('No se pudo actualizar', { description: apiErrorMessage(error) })
  } finally {
    ocupado.value = null
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      :title="tab === 'actas' ? 'Actas de defensa' : 'Defensas'"
      :description="
        esAdmin
          ? 'Reprograma, cancela o da por realizadas las defensas, y sigue el cierre de cada acta.'
          : 'Defensas de las tesis que asesoras o en las que eres jurado.'
      "
      :icon="tab === 'actas' ? 'award' : 'calendar-check'"
    >
      <template v-if="esAdmin" #actions>
        <UiButton variant="secondary" icon="plus" to="/cronograma">Programar</UiButton>
      </template>
    </UiPageHeader>

    <UiTabs v-model="tab" :items="tabs" variant="pills" size="sm" />

    <UiAlert v-if="errorCarga" tone="danger" icon="alert-triangle" title="Error de carga">
      {{ errorCarga }}
      <button type="button" class="ml-1 font-medium underline" @click="cargar">Reintentar</button>
    </UiAlert>

    <div v-if="cargando" class="grid gap-4 md:grid-cols-2">
      <UiSkeleton v-for="n in 4" :key="n" class="h-44 rounded-2xl" />
    </div>

    <!-- ── Programadas ──────────────────────────────────── -->
    <template v-else-if="tab === 'programadas'">
      <ul v-if="programadas.length" class="grid gap-4 md:grid-cols-2">
        <li v-for="d in programadas" :key="d.id" class="min-w-0">
          <UiCard class="h-full">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <button type="button" class="font-mono text-[11.5px] font-semibold text-primary hover:underline" @click="abrirExpediente(d)">
                  {{ d.thesis.code }}
                </button>
                <p class="mt-1 line-clamp-2 text-[14px] font-semibold text-text">{{ d.thesis.title }}</p>
                <p class="mt-0.5 text-[12.5px] text-text-muted">{{ d.student.name }}</p>
              </div>
              <UiBadge :tone="yaPaso(d) ? 'warning' : 'info'" size="sm" class="shrink-0">
                {{ yaPaso(d) ? 'Pendiente de cierre' : 'Programada' }}
              </UiBadge>
            </div>

            <div class="mt-4 flex flex-col gap-1.5 text-[12.5px] text-text-muted">
              <p class="flex items-center gap-2">
                <UiIcon name="calendar" :size="14" />{{ formatDateTime(d.startsAt) }} · {{ formatRelative(d.startsAt) }}
              </p>
              <p class="flex min-w-0 items-center gap-2">
                <UiIcon :name="d.mode === 'virtual' ? 'video' : 'map-pin'" :size="14" class="shrink-0" />
                <span class="truncate">{{ d.place }}</span>
              </p>
              <p v-if="d.note" class="flex items-start gap-2">
                <UiIcon name="message-square" :size="14" class="mt-0.5 shrink-0" />{{ d.note }}
              </p>
            </div>

            <div class="mt-4 flex flex-wrap gap-1.5">
              <UiBadge v-for="j in d.jury" :key="j.id" tone="outline" size="sm">
                {{ cargoLabel[j.role] ?? j.role }}: {{ j.name }}
              </UiBadge>
            </div>

            <template v-if="esAdmin" #footer>
              <div class="flex w-full flex-wrap justify-end gap-2">
                <UiButton size="sm" variant="ghost" icon="x-circle" :disabled="ocupado === d.id" @click="cancelando = d">
                  Cancelar
                </UiButton>
                <UiButton size="sm" variant="secondary" icon="pencil" :disabled="ocupado === d.id" @click="abrirEdicion(d)">
                  Reprogramar
                </UiButton>
                <UiButton
                  v-if="yaPaso(d)"
                  size="sm"
                  icon="check-circle"
                  :loading="ocupado === d.id"
                  @click="darPorRealizada(d)"
                >
                  Dar por realizada
                </UiButton>
              </div>
            </template>
          </UiCard>
        </li>
      </ul>
      <UiCard v-else>
        <UiEmptyState icon="calendar" title="No hay defensas programadas" description="Se programan desde el cronograma cuando la tesis llega al estado «Defensa»: jurado completo y los tres dictámenes aprobados.">
          <UiButton v-if="esAdmin" variant="secondary" size="sm" icon="calendar-check" to="/cronograma">Ir al cronograma</UiButton>
        </UiEmptyState>
      </UiCard>
    </template>

    <!-- ── Actas ────────────────────────────────────────── -->
    <template v-else>
      <UiAlert v-if="actasAbiertas" tone="info" icon="info" :title="`${actasAbiertas} acta${actasAbiertas === 1 ? '' : 's'} sin cerrar`">
        El acta se cierra cuando todo el jurado registró su nota; lo hace el jurado desde su panel o coordinación.
      </UiAlert>

      <ul v-if="realizadas.length" class="grid gap-4 md:grid-cols-2">
        <li v-for="d in realizadas" :key="d.id" class="min-w-0">
          <UiCard class="h-full">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <button type="button" class="font-mono text-[11.5px] font-semibold text-primary hover:underline" @click="abrirExpediente(d)">
                  {{ d.thesis.code }}
                </button>
                <p class="mt-1 line-clamp-2 text-[14px] font-semibold text-text">{{ d.thesis.title }}</p>
                <p class="mt-0.5 text-[12.5px] text-text-muted">{{ d.student.name }} · {{ formatDateTime(d.startsAt) }}</p>
              </div>
              <UiBadge
                v-if="d.acta.closed"
                :tone="d.acta.result === 'aprobado' ? 'success' : 'danger'"
                :icon="d.acta.result === 'aprobado' ? 'award' : 'x-circle'"
                class="shrink-0"
              >
                {{ d.acta.result === 'aprobado' ? 'Aprobado' : 'Desaprobado' }} · {{ nota(d.acta.finalScore) }}
              </UiBadge>
              <UiBadge v-else tone="warning" icon="clock" class="shrink-0">Acta abierta</UiBadge>
            </div>

            <ul v-if="d.acta.scores" class="mt-4 flex flex-col gap-2">
              <li v-for="s in d.acta.scores" :key="s.jurorId" class="flex items-center gap-3">
                <UiAvatar :name="s.name" size="sm" />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-[13px] text-text">{{ s.name }}</p>
                  <p class="text-[11.5px] text-text-subtle">{{ cargoLabel[s.role] ?? s.role }}</p>
                </div>
                <span :class="['text-[13.5px] font-semibold tabular-nums', s.score === null ? 'text-text-subtle' : 'text-text']">
                  {{ s.score === null ? 'Sin nota' : nota(s.score) }}
                </span>
              </li>
            </ul>
            <p v-else class="mt-4 text-[12.5px] text-text-muted">
              Las notas de cada miembro se muestran cuando el acta está cerrada.
            </p>

            <template v-if="d.acta.closed" #footer>
              <div class="flex w-full justify-end">
                <UiButton size="sm" variant="secondary" icon="printer" @click="imprimirActa(d)">Imprimir acta</UiButton>
              </div>
            </template>
            <template v-else-if="esAdmin" #footer>
              <div class="flex w-full items-center justify-end gap-3">
                <span v-if="!actaCompleta(d)" class="text-[12px] text-text-subtle">Faltan notas del jurado</span>
                <UiButton
                  size="sm"
                  icon="award"
                  :disabled="!actaCompleta(d)"
                  :loading="ocupado === d.id"
                  @click="cerrarActa(d)"
                >
                  Cerrar acta
                </UiButton>
              </div>
            </template>
          </UiCard>
        </li>
      </ul>
      <UiCard v-else>
        <UiEmptyState icon="award" title="Aún no hay defensas realizadas" />
      </UiCard>
    </template>

    <!-- ── Reprogramar ─────────────────────────────────── -->
    <UiModal
      v-model:open="edicionAbierta"
      title="Reprogramar defensa"
      :description="editando ? `${editando.thesis.code} · ${editando.student.name}` : ''"
      icon="calendar"
      size="md"
    >
      <div class="flex flex-col gap-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <UiInput v-model="fecha" type="date" label="Fecha" required />
          <UiInput v-model="hora" type="time" label="Hora" required />
        </div>
        <UiRadioGroup v-model="modo" label="Modalidad" :options="modeOptions" variant="cards" :columns="2" />
        <UiInput
          v-model="lugar"
          :label="modo === 'virtual' ? 'Enlace de la reunión' : 'Lugar'"
          :icon="modo === 'virtual' ? 'video' : 'map-pin'"
          required
        />
        <UiTextarea v-model="notaJurado" label="Nota para el jurado (opcional)" :rows="3" :maxlength="500" />
      </div>
      <template #footer>
        <UiButton variant="ghost" @click="edicionAbierta = false">Cancelar</UiButton>
        <UiButton icon="save" :loading="guardando" :disabled="!puedeGuardar" @click="guardarEdicion">Guardar</UiButton>
      </template>
    </UiModal>

    <!-- ── Cancelar ────────────────────────────────────── -->
    <UiModal
      v-model:open="cancelAbierto"
      title="¿Cancelar la defensa?"
      :description="cancelando ? `${cancelando.thesis.code} · ${formatDateTime(cancelando.startsAt)}` : ''"
      icon="alert-triangle"
      tone="danger"
      size="sm"
      centered
    >
      <p class="text-[13.5px] text-text-muted">
        Se libera la fecha y la tesis vuelve a la lista de pendientes de programar. Avisa al jurado y al estudiante.
      </p>
      <template #footer>
        <UiButton variant="ghost" @click="cancelAbierto = false">Volver</UiButton>
        <UiButton variant="danger" icon="x-circle" :loading="!!cancelando && ocupado === cancelando.id" @click="confirmarCancelacion">
          Cancelar defensa
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
