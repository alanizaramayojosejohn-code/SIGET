<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isAxiosError } from 'axios'
import { api, apiErrorMessage } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { aLineaDeTiempo, type AuditoriaApi } from '@/lib/historial'
import {
  abrirArchivo,
  guardarArchivo,
  modalidadLabel,
  type InformeApi,
  type ModalidadApi,
  type TesisApiCompleta,
} from '@/lib/tesis-api'
import { cargarLineas } from '@/lib/catalogos'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiBreadcrumb,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiEmptyState,
  UiIcon,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiSpinner,
  UiStatusBadge,
  UiStepper,
  UiTimeline,
  formatBytes,
  formatDateTime,
  formatRelative,
  thesisFlow,
  thesisStatusMeta,
  useToast,
  type BadgeTone,
  type Crumb,
  type DescriptionItem,
  type SelectOption,
  type Step,
  type ThesisStatus,
  type TimelineItem,
} from '@/ui'

// ── Tipos de la API ──────────────────────────────────────────

type Dictamen = 'aprobado' | 'observado' | 'desaprobado'

interface EvaluacionApi {
  id: string
  juror: { id: string; name: string }
  reportVersion: number
  state?: string
  partialScore?: number | null
  verdict: Dictamen | null
  finalScore?: number | null
  submittedAt: string | null
  observations: { id: string; detail: string; createdAt: string }[]
}

interface RondaApi {
  reportVersion: number
  evaluations: EvaluacionApi[]
}

interface SustentacionApi {
  id: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  note: string
  status: 'programada' | 'realizada'
  jury: { id: string; name: string; role: string }[]
  acta: {
    closed: boolean
    finalScore: number | null
    result: 'aprobado' | 'desaprobado' | null
    scores?: { jurorId: string; name: string; score: number | null }[]
  }
}

/** Estados que el asesor puede fijar por su cuenta, y desde cuáles ya no (igual que en el backend). */
const ESTADOS_ASESOR: ThesisStatus[] = ['observada', 'en_desarrollo', 'en_revision']
const ESTADOS_POST_JURADO: ThesisStatus[] = ['jurado', 'sustentacion', 'aprobada', 'desaprobada', 'archivada']

const dictamenMeta: Record<Dictamen, { label: string; tone: BadgeTone }> = {
  aprobado: { label: 'Aprobado', tone: 'success' },
  observado: { label: 'Observado', tone: 'warning' },
  desaprobado: { label: 'Desaprobado', tone: 'danger' },
}

const cargoLabel: Record<string, string> = {
  asesor: 'Asesor principal',
  coasesor: 'Co-asesor',
  metodologo: 'Metodólogo',
  presidente: 'Presidente',
  secretario: 'Secretario',
  vocal: 'Vocal',
}

// ── Datos de la demostración ─────────────────────────────────

function enDias(dias: number, hora = 10): string {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  d.setHours(hora, 0, 0, 0)
  return d.toISOString()
}

function demo(id: string) {
  const tesis: TesisApiCompleta = {
    id,
    code: 'EXP-2026-0188',
    title: 'Arquitectura de microservicios para la gestión académica de la escuela profesional',
    line: 'Ingeniería de software',
    modality: 'tesis',
    status: 'jurado',
    period: '2026-II',
    createdAt: enDias(-160),
    updatedAt: enDias(-2),
    report: { id: 'r2', version: 2, originalName: 'informe-final-v2.pdf', submittedAt: enDias(-6) },
    student: { id: 's1', name: 'Mariana Huanca Torres', email: 'mariana.huanca@sistemas.edu.bo', studentCode: '2020-11245' },
    tutors: [
      { id: 'd1', name: 'Mg. Carla Meneses Villar', email: 'carla.meneses@sistemas.edu.bo', area: 'Ciencia de datos', role: 'asesor' },
      { id: 'd3', name: 'Mg. Lucía Paredes Rojas', email: 'lucia.paredes@sistemas.edu.bo', area: 'Metodología', role: 'metodologo' },
    ],
    jury: [
      { id: 'j1', name: 'Dr. Raúl Ticona Flores', email: 'raul.ticona@sistemas.edu.bo', area: null, role: 'presidente' },
      { id: 'j2', name: 'Dr. Hernán Cáceres Loayza', email: 'hernan.caceres@sistemas.edu.bo', area: null, role: 'secretario' },
      { id: 'j3', name: 'Mg. Sofía Rivas Prado', email: 'sofia.rivas@sistemas.edu.bo', area: null, role: 'vocal' },
    ],
  }
  const informes: InformeApi[] = [
    { id: 'r2', version: 2, originalName: 'informe-final-v2.pdf', mimeType: 'application/pdf', sizeBytes: 2_480_000, comment: 'Corregí el capítulo III según el jurado.', submittedAt: enDias(-6) },
    { id: 'r1', version: 1, originalName: 'informe-final.pdf', mimeType: 'application/pdf', sizeBytes: 2_310_000, comment: '', submittedAt: enDias(-30) },
  ]
  const rondas: RondaApi[] = [
    {
      reportVersion: 1,
      evaluations: [
        { id: 'e1', juror: { id: 'j1', name: 'Dr. Raúl Ticona Flores' }, reportVersion: 1, verdict: 'observado', finalScore: 12.5, submittedAt: enDias(-20), observations: [{ id: 'o1', detail: 'Ampliar la validación de la arquitectura propuesta.', createdAt: enDias(-20) }] },
        { id: 'e2', juror: { id: 'j2', name: 'Dr. Hernán Cáceres Loayza' }, reportVersion: 1, verdict: 'aprobado', finalScore: 15, submittedAt: enDias(-19), observations: [] },
      ],
    },
  ]
  const historial: AuditoriaApi[] = [
    { id: 'h5', at: enDias(-2), entity: 'jury_members', entityId: 'x', thesisId: id, action: 'create', actor: { id: 'a', name: 'Coordinación', role: 'administrador' }, changes: { role: { from: null, to: 'vocal' } } },
    { id: 'h4', at: enDias(-6), entity: 'thesis_reports', entityId: 'r2', thesisId: id, action: 'create', actor: { id: 's1', name: 'Mariana Huanca Torres', role: 'universitario' }, changes: { version: { from: null, to: 2 }, originalName: { from: null, to: 'informe-final-v2.pdf' } } },
    { id: 'h3', at: enDias(-20), entity: 'evaluations', entityId: 'e1', thesisId: id, action: 'update', actor: { id: 'j1', name: 'Dr. Raúl Ticona Flores', role: 'jurado' }, changes: { verdict: { from: null, to: 'observado' } } },
    { id: 'h2', at: enDias(-40), entity: 'theses', entityId: id, thesisId: id, action: 'update', actor: { id: 'd1', name: 'Mg. Carla Meneses Villar', role: 'docente' }, changes: { status: { from: 'en_desarrollo', to: 'en_revision' } } },
    { id: 'h1', at: enDias(-160), entity: 'theses', entityId: id, thesisId: id, action: 'create', actor: { id: 'a', name: 'Coordinación', role: 'administrador' }, changes: { title: { from: null, to: tesis.title } } },
  ]
  return { tesis, informes, rondas, historial, sustentaciones: [] as SustentacionApi[] }
}

// ── Carga ────────────────────────────────────────────────────

const route = useRoute()
const auth = useAuthStore()
const toast = useToast()

const tesis = ref<TesisApiCompleta | null>(null)
const informes = ref<InformeApi[]>([])
const rondas = ref<RondaApi[] | null>(null)
const sustentaciones = ref<SustentacionApi[]>([])
const historial = ref<TimelineItem[]>([])
const cargando = ref(true)
const error = ref('')

/** 403 en las evaluaciones: un jurado-docente no ve las de sus colegas. */
const opcional = <T,>(p: Promise<{ data: T }>) =>
  p.then((r) => r.data).catch((e) => {
    if (isAxiosError(e) && e.response?.status === 403) return null
    throw e
  })

async function cargar() {
  const id = String(route.params.id)
  cargando.value = true
  error.value = ''
  try {
    if (!backendEnabled) {
      const d = demo(id)
      tesis.value = d.tesis
      informes.value = d.informes
      rondas.value = d.rondas
      sustentaciones.value = d.sustentaciones
      historial.value = aLineaDeTiempo(d.historial)
      return
    }
    const [t, inf, ev, sus, his] = await Promise.all([
      api.get<TesisApiCompleta>(`/theses/${id}`).then((r) => r.data),
      api.get<InformeApi[]>(`/theses/${id}/report`).then((r) => r.data),
      opcional(api.get<{ rounds: RondaApi[] }>(`/theses/${id}/evaluations`)),
      api.get<{ data: SustentacionApi[] }>('/defenses', { params: { thesisId: id, limit: 100 } }).then((r) => r.data.data),
      api.get<{ items: AuditoriaApi[] }>(`/theses/${id}/history`, { params: { limit: 100 } }).then((r) => r.data.items),
    ])
    tesis.value = t
    informes.value = inf
    rondas.value = ev?.rounds ?? null
    sustentaciones.value = sus
    historial.value = aLineaDeTiempo(his)
  } catch (e) {
    tesis.value = null
    error.value =
      isAxiosError(e) && e.response?.status === 404
        ? 'Este expediente no existe.'
        : isAxiosError(e) && e.response?.status === 403
          ? 'No tienes acceso a este expediente.'
          : apiErrorMessage(e, 'No pudimos cargar el expediente.')
  } finally {
    cargando.value = false
  }
}

watch(() => route.params.id, cargar, { immediate: true })

// ── Lecturas derivadas ───────────────────────────────────────

const crumbs = computed<Crumb[]>(() => [
  { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
  { label: 'Tesis', to: '/tesis' },
  { label: tesis.value?.code ?? 'Expediente' },
])

const datos = computed<DescriptionItem[]>(() => {
  const t = tesis.value
  if (!t) return []
  return [
    { key: 'student', label: 'Estudiante', value: t.student.name, icon: 'graduation-cap' },
    { key: 'code', label: 'Código universitario', value: t.student.studentCode ?? '—', icon: 'folder' },
    { key: 'modality', label: 'Modalidad', value: modalidadLabel[t.modality], icon: 'book-open' },
    { key: 'line', label: 'Línea de investigación', value: t.line || '—', icon: 'tag' },
    { key: 'period', label: 'Periodo', value: t.period, icon: 'calendar' },
    { key: 'created', label: 'Registrada', value: formatDateTime(t.createdAt), icon: 'clock' },
  ]
})

/** Flujo de la tesis; las salidas (observada, desaprobada, archivada) se marcan sobre el paso más cercano. */
const pasos = computed<Step[]>(() =>
  thesisFlow.map((s) => ({
    key: s,
    label: thesisStatusMeta[s].label,
    icon: thesisStatusMeta[s].icon,
    failed: s === 'aprobada' && tesis.value?.status === 'desaprobada',
  })),
)
const pasoActual = computed(() => {
  const s = tesis.value?.status
  if (!s) return 0
  if (s === 'observada') return 'tema_aprobado'
  if (s === 'desaprobada') return 'aprobada'
  if (s === 'archivada') return 'propuesta'
  return s
})

// ── Permisos ─────────────────────────────────────────────────

const esAdmin = computed(() => !backendEnabled || auth.user?.role === 'administrador')
const esAsesor = computed(
  () => !!tesis.value && tesis.value.tutors.some((t) => t.id === auth.user?.id && t.role === 'asesor'),
)
/** En estado «Defensa», con jurado completo y sin defensa programada. */
const puedeProgramar = computed(
  () => !!tesis.value && tesis.value.status === 'sustentacion' && tesis.value.jury.length === 3 && !sustentaciones.value.length,
)
const puedeCambiarEstado = computed(() => {
  if (!tesis.value) return false
  if (esAdmin.value) return true
  return esAsesor.value && !ESTADOS_POST_JURADO.includes(tesis.value.status)
})

// ── Cambio de estado ─────────────────────────────────────────

const estadoAbierto = ref(false)
const nuevoEstado = ref<string | number | null>(null)
const guardando = ref(false)

const opcionesEstado = computed<SelectOption[]>(() =>
  (esAdmin.value ? (Object.keys(thesisStatusMeta) as ThesisStatus[]) : ESTADOS_ASESOR)
    .filter((s) => s !== tesis.value?.status)
    .map((s) => ({ value: s, label: thesisStatusMeta[s].label })),
)

function abrirEstado() {
  nuevoEstado.value = null
  estadoAbierto.value = true
}

async function guardarCambios(body: Partial<Pick<TesisApiCompleta, 'status' | 'title' | 'line' | 'modality'>>, ok: string) {
  if (!tesis.value) return false
  guardando.value = true
  try {
    if (backendEnabled) {
      tesis.value = (await api.patch<TesisApiCompleta>(`/theses/${tesis.value.id}`, body)).data
      const his = await api.get<{ items: AuditoriaApi[] }>(`/theses/${tesis.value.id}/history`, { params: { limit: 100 } })
      historial.value = aLineaDeTiempo(his.data.items)
    } else {
      const antes = tesis.value.status
      Object.assign(tesis.value, body, { updatedAt: new Date().toISOString() })
      if (body.status) {
        historial.value = [
          ...aLineaDeTiempo([
            {
              id: `h-${Date.now()}`,
              at: new Date().toISOString(),
              entity: 'theses',
              entityId: tesis.value.id,
              thesisId: tesis.value.id,
              action: 'update',
              actor: { id: 'yo', name: auth.user?.name ?? 'Coordinación', role: auth.user?.role ?? 'administrador' },
              changes: { status: { from: antes, to: body.status } },
            },
          ]),
          ...historial.value,
        ]
      }
    }
    toast.success(ok, { description: tesis.value.code, icon: 'check-circle' })
    return true
  } catch (e) {
    toast.error('No se pudo guardar', { description: apiErrorMessage(e) })
    return false
  } finally {
    guardando.value = false
  }
}

/** Dictamen del tema de una propuesta: coordinación la aprueba o la observa. */
const dictaminando = ref<'tema_aprobado' | 'observada' | null>(null)

async function dictaminarTema(status: 'tema_aprobado' | 'observada') {
  dictaminando.value = status
  await guardarCambios({ status }, status === 'tema_aprobado' ? 'Tema aprobado' : 'Propuesta observada')
  dictaminando.value = null
}

async function confirmarEstado() {
  if (!nuevoEstado.value) return
  const status = nuevoEstado.value as ThesisStatus
  if (await guardarCambios({ status }, `Estado cambiado a «${thesisStatusMeta[status].label}»`)) {
    estadoAbierto.value = false
  }
}

// ── Edición de datos (coordinación) ──────────────────────────

const edicionAbierta = ref(false)
const titulo = ref<string | number | null>('')
const linea = ref<string | number | null>('')
const modalidad = ref<string | number | null>(null)

const opcionesModalidad: SelectOption[] = (Object.keys(modalidadLabel) as ModalidadApi[]).map((m) => ({
  value: m,
  label: modalidadLabel[m],
}))

const tituloValido = computed(() => String(titulo.value ?? '').trim().length >= 5)
const lineaValida = computed(() => String(linea.value ?? '').trim().length >= 2)

const opcionesLinea = ref<SelectOption[]>([])

function abrirEdicion() {
  if (!tesis.value) return
  const actual = tesis.value.line
  cargarLineas(true)
    .then((ls) => {
      const nombres = ls.map((l) => l.name)
      // La línea actual se conserva aunque ya no esté activa en el catálogo.
      if (actual && !nombres.some((n) => n.toLowerCase() === actual.toLowerCase())) nombres.unshift(actual)
      opcionesLinea.value = nombres.map((n) => ({ value: n, label: n }))
    })
    .catch(() => (opcionesLinea.value = []))
  titulo.value = tesis.value.title
  linea.value = tesis.value.line
  modalidad.value = tesis.value.modality
  edicionAbierta.value = true
}

async function confirmarEdicion() {
  if (!tituloValido.value || !lineaValida.value) return
  const ok = await guardarCambios(
    {
      title: String(titulo.value).trim(),
      line: String(linea.value).trim(),
      modality: modalidad.value as ModalidadApi,
    },
    'Datos de la tesis actualizados',
  )
  if (ok) edicionAbierta.value = false
}

// ── Descarga del informe ─────────────────────────────────────

const descargando = ref<string | null>(null)

async function descargar(informe: InformeApi) {
  if (!backendEnabled) {
    toast.info('Descarga no disponible', { description: 'En la demo los archivos son solo de ejemplo.' })
    return
  }
  descargando.value = informe.id
  try {
    const { data } = await api.get<Blob>(`/theses/${tesis.value!.id}/report/${informe.id}/file`, { responseType: 'blob' })
    guardarArchivo(data, informe.originalName)
  } catch (e) {
    toast.error('No se pudo descargar', { description: apiErrorMessage(e) })
  } finally {
    descargando.value = null
  }
}

/** Muestra la versión del informe en una pestaña nueva si es PDF o imagen; si no, la descarga. */
async function ver(informe: InformeApi) {
  if (!backendEnabled) {
    toast.info('Vista no disponible', { description: 'En la demo los archivos son solo de ejemplo.' })
    return
  }
  descargando.value = informe.id
  try {
    const { data } = await api.get<Blob>(`/theses/${tesis.value!.id}/report/${informe.id}/file`, { responseType: 'blob' })
    const resultado = abrirArchivo(data, informe.originalName)
    if (resultado === 'descargado') {
      toast.info('Se descargó el archivo', { description: 'Este tipo de archivo no se puede mostrar en el navegador.' })
    } else if (resultado === 'bloqueado') {
      toast.warning('No se pudo abrir', {
        description: 'El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes para este sitio.',
      })
    }
  } catch (e) {
    toast.error('No se pudo abrir', { description: apiErrorMessage(e) })
  } finally {
    descargando.value = null
  }
}

const nota = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toFixed(1))
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiBreadcrumb :items="crumbs" />

    <div v-if="cargando" class="grid place-items-center py-20">
      <UiSpinner />
    </div>

    <template v-else-if="error || !tesis">
      <UiAlert tone="danger" icon="alert-triangle" title="No se pudo abrir el expediente">
        {{ error || 'Este expediente no existe.' }}
      </UiAlert>
      <div>
        <UiButton variant="secondary" icon="arrow-left" to="/tesis">Volver a Tesis</UiButton>
      </div>
    </template>

    <template v-else>
      <UiPageHeader :title="tesis.title" :description="thesisStatusMeta[tesis.status].hint" icon="book-open">
        <template #meta>
          <UiBadge tone="outline" icon="folder">{{ tesis.code }}</UiBadge>
          <UiStatusBadge :status="tesis.status" with-icon />
          <span class="text-[12px] text-text-subtle" :title="formatDateTime(tesis.updatedAt)">
            Último movimiento {{ formatRelative(tesis.updatedAt) }}
          </span>
        </template>
        <template #actions>
          <UiButton v-if="esAdmin" variant="secondary" icon="pencil" @click="abrirEdicion">Editar datos</UiButton>
          <UiButton
            v-if="esAdmin && puedeProgramar"
            variant="secondary"
            icon="calendar-check"
            :to="{ path: '/cronograma', query: { tesis: tesis.id } }"
          >
            Programar defensa
          </UiButton>
          <UiButton v-if="puedeCambiarEstado" icon="workflow" @click="abrirEstado">Cambiar estado</UiButton>
        </template>
      </UiPageHeader>

      <UiAlert
        v-if="esAdmin && (tesis.status === 'propuesta' || (tesis.status === 'observada' && !informes.length && !tesis.jury.length))"
        tone="info"
        icon="file-check"
        :title="tesis.status === 'propuesta' ? 'Propuesta por dictaminar' : 'Propuesta observada'"
      >
        <p>
          {{
            tesis.status === 'propuesta'
              ? 'Revisa el tema y decide si se aprueba o se devuelve con observaciones.'
              : 'Cuando el estudiante corrija el tema, apruébalo para que pase a desarrollo.'
          }}
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <UiButton
            size="sm"
            icon="check-circle"
            :loading="dictaminando === 'tema_aprobado'"
            :disabled="guardando"
            @click="dictaminarTema('tema_aprobado')"
          >
            Aprobar tema
          </UiButton>
          <UiButton
            v-if="tesis.status === 'propuesta'"
            size="sm"
            variant="secondary"
            icon="alert-triangle"
            :loading="dictaminando === 'observada'"
            :disabled="guardando"
            @click="dictaminarTema('observada')"
          >
            Observar
          </UiButton>
        </div>
      </UiAlert>

      <UiCard padding="lg">
        <div class="overflow-x-auto">
          <UiStepper :steps="pasos" :current="pasoActual" size="sm" class="min-w-[44rem]" />
        </div>
      </UiCard>

      <div class="grid items-start gap-5 lg:grid-cols-3">
        <div class="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <UiCard title="Datos del expediente" icon="folder">
            <UiDescriptionList :items="datos" :columns="2" />
          </UiCard>

          <!-- ── Informe final ─────────────────────────── -->
          <UiCard title="Informe final" description="Versiones que subió el estudiante, la más reciente primero." icon="file-text">
            <ul v-if="informes.length" class="divide-y divide-border-subtle">
              <li v-for="(inf, i) in informes" :key="inf.id" class="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
                  <UiIcon name="file-text" :size="17" />
                </span>
                <div class="min-w-0 flex-1">
                  <p class="flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-text">
                    <span class="truncate">{{ inf.originalName }}</span>
                    <UiBadge size="sm" :tone="i === 0 ? 'primary' : 'neutral'">v{{ inf.version }}</UiBadge>
                  </p>
                  <p class="mt-0.5 text-[12px] text-text-subtle" :title="formatDateTime(inf.submittedAt)">
                    {{ formatRelative(inf.submittedAt) }} · {{ formatBytes(inf.sizeBytes) }}
                  </p>
                  <p v-if="inf.comment" class="mt-1.5 text-[12.5px] text-text-muted">{{ inf.comment }}</p>
                </div>
                <UiIconButton
                  icon="eye"
                  label="Ver en el navegador"
                  size="sm"
                  :loading="descargando === inf.id"
                  @click="ver(inf)"
                />
                <UiIconButton
                  icon="download"
                  label="Descargar"
                  size="sm"
                  :loading="descargando === inf.id"
                  @click="descargar(inf)"
                />
              </li>
            </ul>
            <UiEmptyState v-else icon="inbox" title="Sin informe final" description="El estudiante aún no sube ninguna versión." />
          </UiCard>

          <!-- ── Evaluaciones del jurado ───────────────── -->
          <UiCard v-if="rondas" title="Evaluaciones del jurado" description="Por versión del informe." icon="scale">
            <div v-if="rondas.length" class="flex flex-col gap-5">
              <section v-for="ronda in rondas" :key="ronda.reportVersion">
                <p class="mb-2 text-[11px] font-semibold tracking-[0.06em] text-text-subtle uppercase">
                  Informe v{{ ronda.reportVersion }}
                </p>
                <ul class="flex flex-col gap-2.5">
                  <li v-for="ev in ronda.evaluations" :key="ev.id" class="rounded-xl border border-border bg-surface-2 p-3.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="flex items-center gap-2 text-[13.5px] font-medium text-text">
                        <UiAvatar :name="ev.juror.name" size="sm" />{{ ev.juror.name }}
                      </p>
                      <div class="flex items-center gap-2">
                        <span v-if="ev.finalScore !== undefined" class="text-[12.5px] font-semibold tabular-nums text-text">
                          {{ nota(ev.finalScore ?? ev.partialScore) }}
                        </span>
                        <UiBadge v-if="ev.verdict" size="sm" :tone="dictamenMeta[ev.verdict].tone">
                          {{ dictamenMeta[ev.verdict].label }}
                        </UiBadge>
                        <UiBadge v-else size="sm" tone="neutral">En evaluación</UiBadge>
                      </div>
                    </div>
                    <ul v-if="ev.observations.length" class="mt-2.5 flex flex-col gap-1.5">
                      <li
                        v-for="o in ev.observations"
                        :key="o.id"
                        class="flex gap-2 text-[12.5px] text-text-muted"
                      >
                        <UiIcon name="message-square" :size="13" class="mt-0.5 shrink-0" />{{ o.detail }}
                      </li>
                    </ul>
                  </li>
                </ul>
              </section>
            </div>
            <UiEmptyState v-else icon="scale" title="Sin evaluaciones todavía" />
          </UiCard>

          <!-- ── Historial ─────────────────────────────── -->
          <UiCard title="Historial" description="Qué cambió, quién y cuándo." icon="history">
            <UiTimeline v-if="historial.length" :items="historial" relative compact />
            <UiEmptyState v-else icon="history" title="Sin movimientos registrados" />
          </UiCard>
        </div>

        <div class="flex min-w-0 flex-col gap-5">
          <UiCard title="Tutores" icon="user-check">
            <ul v-if="tesis.tutors.length" class="flex flex-col gap-3">
              <li v-for="t in tesis.tutors" :key="t.id" class="flex items-center gap-3">
                <UiAvatar :name="t.name" size="md" />
                <div class="min-w-0">
                  <p class="truncate text-[13.5px] font-medium text-text">{{ t.name }}</p>
                  <p class="truncate text-[12px] text-text-subtle">{{ cargoLabel[t.role] ?? t.role }}</p>
                </div>
              </li>
            </ul>
            <UiEmptyState v-else icon="user-plus" title="Sin tutores asignados" />
          </UiCard>

          <UiCard title="Jurado" icon="scale">
            <ul v-if="tesis.jury.length" class="flex flex-col gap-3">
              <li v-for="j in tesis.jury" :key="j.id" class="flex items-center gap-3">
                <UiAvatar :name="j.name" size="md" />
                <div class="min-w-0">
                  <p class="truncate text-[13.5px] font-medium text-text">{{ j.name }}</p>
                  <p class="truncate text-[12px] text-text-subtle">{{ cargoLabel[j.role] ?? j.role }}</p>
                </div>
              </li>
            </ul>
            <UiEmptyState v-else icon="scale" title="Jurado sin designar" />
          </UiCard>

          <UiCard title="Defensa" icon="calendar-check">
            <div v-if="sustentaciones.length" class="flex flex-col gap-4">
              <div v-for="s in sustentaciones" :key="s.id" class="flex flex-col gap-2 text-[13px]">
                <p class="flex items-center gap-2 font-medium text-text">
                  <UiIcon name="calendar" :size="14" />{{ formatDateTime(s.startsAt) }}
                </p>
                <p class="flex items-center gap-2 text-text-muted">
                  <UiIcon :name="s.mode === 'virtual' ? 'video' : 'map-pin'" :size="14" />{{ s.place }}
                </p>
                <div class="flex flex-wrap gap-2">
                  <UiBadge size="sm" :tone="s.status === 'realizada' ? 'success' : 'info'">
                    {{ s.status === 'realizada' ? 'Realizada' : 'Programada' }}
                  </UiBadge>
                  <UiBadge v-if="s.acta.closed && s.acta.result" size="sm" :tone="s.acta.result === 'aprobado' ? 'success' : 'danger'">
                    Acta: {{ s.acta.result }} · {{ nota(s.acta.finalScore) }}
                  </UiBadge>
                </div>
              </div>
            </div>
            <UiEmptyState v-else icon="calendar" title="Sin defensa programada" />
          </UiCard>
        </div>
      </div>
    </template>

    <!-- ── Cambiar estado ─────────────────────────────────── -->
    <UiModal
      v-model:open="estadoAbierto"
      title="Cambiar estado"
      :description="tesis ? `${tesis.code} · ahora «${thesisStatusMeta[tesis.status].label}»` : ''"
      icon="workflow"
      size="sm"
    >
      <UiSelect v-model="nuevoEstado" :options="opcionesEstado" label="Nuevo estado" required />
      <p v-if="!esAdmin" class="mt-3 text-[12.5px] text-text-muted">
        Como asesor solo puedes marcarla como observada, en desarrollo o en revisión. Las demás etapas las decide coordinación.
      </p>
      <template #footer>
        <UiButton variant="ghost" @click="estadoAbierto = false">Cancelar</UiButton>
        <UiButton icon="check" :disabled="!nuevoEstado" :loading="guardando" @click="confirmarEstado">Guardar</UiButton>
      </template>
    </UiModal>

    <!-- ── Editar datos ───────────────────────────────────── -->
    <UiModal v-model:open="edicionAbierta" title="Editar datos de la tesis" :description="tesis?.code" icon="pencil" size="md">
      <div class="flex flex-col gap-4">
        <UiInput
          v-model="titulo"
          label="Título"
          required
          :error="tituloValido ? undefined : 'Mínimo 5 caracteres'"
        />
        <UiSelect v-if="opcionesLinea.length > 1" v-model="linea" :options="opcionesLinea" label="Línea de investigación" required />
        <UiInput v-else v-model="linea" label="Línea de investigación" required :error="lineaValida ? undefined : 'Mínimo 2 caracteres'" />
        <UiSelect v-model="modalidad" :options="opcionesModalidad" label="Modalidad" required />
      </div>
      <template #footer>
        <UiButton variant="ghost" @click="edicionAbierta = false">Cancelar</UiButton>
        <UiButton icon="save" :disabled="!tituloValido || !lineaValida" :loading="guardando" @click="confirmarEdicion">
          Guardar
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
