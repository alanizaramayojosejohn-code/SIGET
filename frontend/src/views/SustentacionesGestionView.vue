<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { imprimirDocumento } from '@/lib/exportar'
import { NOTA_APROBATORIA, NOTA_MAXIMA, aDecimas } from '@/lib/notas'
import { useDefensasGestion } from '@/composables/useDefensasGestion'
import { useProgramarDefensa } from '@/composables/admin/defensas/useProgramarDefensa'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiEmptyState,
  UiIcon,
  UiInput,
  UiModal,
  UiPageHeader,
  UiRadioGroup,
  UiSelect,
  UiIconButton,
  UiTable,
  UiTabs,
  UiTextarea,
  UiTooltip,
  formatDateTime,
  confirmar,
  formatRelative,
  useToast,
  type IconName,
  type TabItem,
  type TableColumn,
} from '@/ui'
import type { DefensaGestionApi } from '@/models/vistas.model'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { listarDefensasGestion, reprogramarDefensa, cancelarDefensa, calificarDefensaGestion, marcarDefensaRealizada } =
  useDefensasGestion()
const toast = useToast()

const esAdmin = computed(() => auth.user?.role === 'administrador')

/** Las defensas se pueden reprogramar como máximo dos veces (lo valida la API). */
const MAX_REPROGRAMACIONES = 2

// ── Datos ────────────────────────────────────────────────────

const defensas = ref<DefensaGestionApi[]>([])
const cargando = ref(true)
const errorCarga = ref('')

async function cargar() {
  cargando.value = true
  errorCarga.value = ''
  try {
    defensas.value = await listarDefensasGestion()
  } catch (error) {
    errorCarga.value = apiErrorMessage(error, 'No pudimos cargar las defensas.')
  } finally {
    cargando.value = false
  }
}

const programar = useProgramarDefensa(defensas, cargar)

onMounted(async () => {
  await cargar()
  if (esAdmin.value) {
    await programar.cargarListos()
    programar.abrirDesdeRuta()
  }
})

// ── Filtros ──────────────────────────────────────────────────

const busqueda = ref<string | number | null>('')
const filtroJurado = ref<string | number | null>('')
const filtroDesde = ref<string | number | null>('')
const filtroHasta = ref<string | number | null>('')

const juradoOptions = computed(() => {
  const nombres = [...new Set(defensas.value.flatMap((d) => d.jury.map((j) => j.name)))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  )
  return [{ value: '', label: 'Todos los tribunales' }, ...nombres.map((nombre) => ({ value: nombre, label: nombre }))]
})

const hayFiltros = computed(() =>
  Boolean(busqueda.value || filtroJurado.value || filtroDesde.value || filtroHasta.value),
)

function limpiarFiltros() {
  busqueda.value = ''
  filtroJurado.value = ''
  filtroDesde.value = ''
  filtroHasta.value = ''
}

function coincide(d: DefensaGestionApi) {
  const texto = String(busqueda.value ?? '').trim().toLowerCase()
  if (texto) {
    const campos = [d.thesis.code, d.thesis.title, d.student.name, ...d.jury.map((j) => j.name)]
    if (!campos.join(' ').toLowerCase().includes(texto)) return false
  }
  if (filtroJurado.value && !d.jury.some((j) => j.name === filtroJurado.value)) return false
  const at = new Date(d.startsAt).getTime()
  if (filtroDesde.value && at < new Date(`${filtroDesde.value}T00:00:00`).getTime()) return false
  if (filtroHasta.value && at > new Date(`${filtroHasta.value}T23:59:59`).getTime()) return false
  return true
}

const filtradas = computed(() => defensas.value.filter(coincide))

// ── Pestañas ─────────────────────────────────────────────────

const programadas = computed(() => filtradas.value.filter((d) => d.status === 'programada'))
const realizadas = computed(() =>
  filtradas.value
    .filter((d) => d.status === 'realizada')
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
)
const actasAbiertas = computed(() => realizadas.value.filter((d) => !d.acta.closed).length)
const porProgramarVisibles = computed(() => {
  const texto = String(busqueda.value ?? '').trim().toLowerCase()
  if (!texto) return programar.readyToSchedule.value
  return programar.readyToSchedule.value.filter((r) =>
    [r.code, r.title, r.student, r.advisor].join(' ').toLowerCase().includes(texto),
  )
})

const tab = ref(route.name === 'gestion-actas' ? 'actas' : 'programadas')
watch(
  () => route.name,
  (name) => {
    if (name === 'gestion-actas') tab.value = 'actas'
    else if (tab.value === 'actas') tab.value = 'programadas'
  },
)
watch(tab, (value) => {
  const name = value === 'actas' ? 'gestion-actas' : 'gestion-sustentaciones'
  // «Por programar» comparte ruta con «Programadas»: no cambia la URL.
  if (route.name !== name) router.replace({ name, query: route.query })
})

const tabs = computed<TabItem[]>(() => [
  ...(esAdmin.value
    ? [{ value: 'porprogramar', label: 'Por programar', icon: 'clock' as IconName, count: programar.readyToSchedule.value.length }]
    : []),
  { value: 'programadas', label: 'Programadas', icon: 'calendar-check', count: programadas.value.length },
  { value: 'actas', label: 'Actas', icon: 'award', count: realizadas.value.length },
])

const colPorProgramar: TableColumn[] = [
  { key: 'code', label: 'Código', width: '8rem' },
  { key: 'title', label: 'Tema' },
  { key: 'student', label: 'Estudiante', width: '14rem', hideOnMobile: true },
  { key: 'actions', label: '', width: '8rem', align: 'right' },
]
const colProgramadas: TableColumn[] = [
  { key: 'code', label: 'Expediente', width: '9.5rem' },
  { key: 'title', label: 'Tema y estudiante' },
  { key: 'when', label: 'Fecha', width: '11rem' },
  { key: 'place', label: 'Lugar', width: '11rem', hideOnMobile: true },
  { key: 'jury', label: 'Tribunal', width: '14rem', hideOnMobile: true },
  { key: 'actions', label: '', width: '8.5rem', align: 'right' },
]
const colActas: TableColumn[] = [
  { key: 'code', label: 'Expediente', width: '8rem' },
  { key: 'title', label: 'Tema y estudiante' },
  { key: 'notes', label: 'Observaciones', width: '17rem', hideOnMobile: true },
  { key: 'result', label: 'Resultado', width: '11rem' },
  { key: 'actions', label: '', width: '5rem', align: 'right' },
]

const yaPaso = (d: DefensaGestionApi) => new Date(d.startsAt).getTime() <= Date.now()
const nota = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${Number.isInteger(n) ? n : n.toFixed(1)} / ${NOTA_MAXIMA}`)
const abrirExpediente = (d: DefensaGestionApi) => router.push({ name: 'tesis-detalle', params: { id: d.thesis.id } })

// ── Reprogramar ──────────────────────────────────────────────

const editando = ref<DefensaGestionApi | null>(null)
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

function abrirEdicion(d: DefensaGestionApi) {
  if (d.rescheduleCount >= MAX_REPROGRAMACIONES) return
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
const errorFecha = computed(() => {
  if (!fecha.value || !hora.value) return ''
  const at = new Date(`${fecha.value}T${hora.value}`).getTime()
  return Number.isNaN(at) || at <= Date.now() ? 'La nueva fecha y hora deben ser futuras.' : ''
})
const puedeGuardar = computed(
  () => Boolean(fecha.value && hora.value && String(lugar.value ?? '').trim().length >= 2) && !errorFecha.value,
)

async function guardarEdicion() {
  const d = editando.value
  if (!d || !puedeGuardar.value || guardando.value) return
  const body = {
    startsAt: new Date(`${fecha.value}T${hora.value}`).toISOString(),
    mode: modo.value as DefensaGestionApi['mode'],
    place: String(lugar.value).trim(),
    note: notaJurado.value.trim(),
  }
  guardando.value = true
  try {
    const data = await reprogramarDefensa(d.id, body)
    Object.assign(d, data)
    toast.success('Defensa reprogramada', { description: `${d.thesis.code} · ${formatDateTime(d.startsAt)}`, icon: 'calendar-check' })
    editando.value = null
  } catch (error) {
    toast.error('No se pudo reprogramar', { description: apiErrorMessage(error) })
  } finally {
    guardando.value = false
  }
}

// ── Cancelar y dar por realizada ─────────────────────────────

const cancelando = ref<DefensaGestionApi | null>(null)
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
    await cancelarDefensa(d.id)
    defensas.value = defensas.value.filter((x) => x.id !== d.id)
    toast.warning('Defensa cancelada', { description: `${d.thesis.code} queda lista para programarse de nuevo.`, icon: 'calendar' })
    cancelando.value = null
  } catch (error) {
    toast.error('No se pudo cancelar', { description: apiErrorMessage(error) })
  } finally {
    ocupado.value = null
  }
}

// ── Calificar (coordinación) ─────────────────────────────────

const calificando = ref<DefensaGestionApi | null>(null)
const notaFinal = ref<string | number | null>('')
const observacionFinal = ref('')
const calificacionAbierta = computed({
  get: () => calificando.value !== null,
  set: (v) => {
    if (!v) calificando.value = null
  },
})
const notaFinalValida = computed<number | null>(() => {
  const texto = String(notaFinal.value ?? '').trim()
  if (texto === '') return null
  const n = Number(texto)
  return Number.isNaN(n) || n < 0 || n > NOTA_MAXIMA || aDecimas(n) !== n ? null : n
})

function abrirCalificacion(d: DefensaGestionApi) {
  notaFinal.value = ''
  observacionFinal.value = ''
  calificando.value = d
}

/** Coordinación registra la calificación final (0–100); con eso se cierra el acta. */
async function confirmarCalificacion() {
  const d = calificando.value
  const valor = notaFinalValida.value
  if (!d || valor === null || ocupado.value) return
  ocupado.value = d.id
  try {
    Object.assign(d, await calificarDefensaGestion(d.id, valor, observacionFinal.value.trim()))
    toast.success('Acta cerrada', { description: `${d.thesis.code} · nota final ${nota(d.acta.finalScore)}`, icon: 'award' })
    calificando.value = null
  } catch (error) {
    toast.error('No se pudo registrar la calificación', { description: apiErrorMessage(error) })
  } finally {
    ocupado.value = null
  }
}

/** Acta de defensa lista para imprimir o guardar como PDF. */
function imprimirActa(d: DefensaGestionApi) {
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
    columnas: ['Miembro del tribunal'],
    filas: d.jury.map((j) => [j.name]),
    pie: `La calificación final la registra el tribunal en escala de 0 a 100; se aprueba con ${NOTA_APROBATORIA} o más.${d.acta.observations ? ` Observaciones: ${d.acta.observations}` : ''}`,
    firmas: d.jury.map((j) => j.name),
  })
  if (!ok) toast.error('El navegador bloqueó la ventana', { description: 'Permite las ventanas emergentes para imprimir.' })
}

async function darPorRealizada(d: DefensaGestionApi) {
  const ok = await confirmar({
    title: '¿Dar la defensa por realizada?',
    description: `${d.thesis.code}: el tribunal podrá registrar la calificación final en el acta. No se puede deshacer.`,
    confirmLabel: 'Dar por realizada',
    tone: 'primary',
    icon: 'check-circle',
  })
  if (!ok) return
  ocupado.value = d.id
  try {
    Object.assign(d, await marcarDefensaRealizada(d.id))
    toast.success('Defensa realizada', { description: 'El tribunal ya puede registrar la calificación final en el acta.', icon: 'check-circle' })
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
          ? 'Programa, reprograma, cancela o da por realizadas las defensas, y sigue el cierre de cada acta.'
          : 'Defensas de las tesis que asesoras o en las que eres jurado.'
      "
      :icon="tab === 'actas' ? 'award' : 'calendar-check'"
    >
      <template v-if="esAdmin" #actions>
        <UiButton variant="secondary" icon="plus" @click="programar.abrir()">Programar</UiButton>
      </template>
    </UiPageHeader>

    <UiTabs v-model="tab" :items="tabs" variant="pills" size="sm" />

    <UiCard>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <UiInput
          v-model="busqueda"
          label="Buscar"
          icon="search"
          placeholder="Código, tema, estudiante o jurado"
        />
        <UiInput v-model="filtroDesde" type="date" label="Desde" />
        <UiInput v-model="filtroHasta" type="date" label="Hasta" />
        <UiSelect v-model="filtroJurado" :options="juradoOptions" label="Miembro del tribunal" icon="users" />
        <div class="flex items-end">
          <UiButton v-if="hayFiltros" variant="ghost" icon="x" block @click="limpiarFiltros">
            Limpiar filtros
          </UiButton>
        </div>
      </div>
    </UiCard>

    <UiAlert v-if="errorCarga" tone="danger" icon="alert-triangle" title="Error de carga">
      {{ errorCarga }}
      <button type="button" class="ml-1 font-medium underline" @click="cargar">Reintentar</button>
    </UiAlert>

    <!-- ── Por programar ────────────────────────────────── -->
    <template v-if="tab === 'porprogramar' && esAdmin">
      <UiAlert
        v-if="programar.enJurado.value"
        tone="info"
        icon="info"
        :title="`${programar.enJurado.value} tesis con el tribunal aún en trámite`"
      >
        Todavía no se pueden programar: necesitan el jurado completo y los tres dictámenes aprobados.
      </UiAlert>
      <UiTable
        :columns="colPorProgramar"
        :rows="porProgramarVisibles"
        :loading="cargando"
        fixed
        min-width="46rem"
        empty-icon="check-circle"
        :empty-title="hayFiltros ? 'Ningún expediente coincide con la búsqueda' : 'No hay expedientes por programar'"
        empty-description="Aquí aparecen las tesis en estado «Defensa» que todavía no tienen fecha."
        @row-click="(r: any) => router.push({ name: 'tesis-detalle', params: { id: r.id } })"
      >
        <template #cell-code="{ row }">
          <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.code }}</span>
        </template>
        <template #cell-title="{ row }">
          <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.title }}</p>
        </template>
        <template #cell-student="{ row }">
          <p class="truncate text-[12.5px] text-text">{{ row.student }}</p>
          <p class="truncate text-[11.5px] text-text-subtle">Asesor: {{ row.advisor }}</p>
        </template>
        <template #cell-actions="{ row }">
          <UiButton size="xs" icon="calendar-check" @click="programar.abrir(row.id)">Programar</UiButton>
        </template>
      </UiTable>
    </template>

    <!-- ── Programadas ──────────────────────────────────── -->
    <template v-else-if="tab === 'programadas'">
      <UiTable
        :columns="colProgramadas"
        :rows="programadas"
        :loading="cargando"
        fixed
        min-width="64rem"
        empty-icon="calendar"
        :empty-title="hayFiltros ? 'Ninguna defensa coincide con los filtros' : 'No hay defensas programadas'"
        :empty-description="
          hayFiltros
            ? 'Prueba con otros términos o amplía el rango de fechas.'
            : 'Se programan cuando la tesis llega al estado «Defensa»: jurado completo y los tres dictámenes aprobados.'
        "
        @row-click="abrirExpediente"
      >
        <template #cell-code="{ row }">
          <div class="flex flex-col items-start gap-1.5">
            <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.thesis.code }}</span>
            <UiBadge :tone="yaPaso(row) ? 'warning' : 'info'" size="sm">
              {{ yaPaso(row) ? 'Pendiente de cierre' : 'Programada' }}
            </UiBadge>
          </div>
        </template>

        <template #cell-title="{ row }">
          <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.thesis.title }}</p>
          <p class="mt-0.5 truncate text-[11.5px] text-text-subtle">{{ row.student.name }}</p>
        </template>

        <template #cell-when="{ row }">
          <p class="text-[12.5px] text-text">{{ formatDateTime(row.startsAt) }}</p>
          <p class="text-[11.5px] text-text-subtle">{{ formatRelative(row.startsAt) }}</p>
          <p v-if="row.rescheduleCount" class="mt-0.5 text-[11.5px] text-warning">
            Reprogramada {{ row.rescheduleCount }}/{{ MAX_REPROGRAMACIONES }}
          </p>
        </template>

        <template #cell-place="{ row }">
          <p class="flex min-w-0 items-center gap-1.5 text-[12.5px] text-text-muted">
            <UiIcon :name="row.mode === 'virtual' ? 'video' : 'map-pin'" :size="13" class="shrink-0" />
            <span class="truncate">{{ row.place }}</span>
          </p>
          <p v-if="row.note" class="mt-0.5 line-clamp-1 text-[11.5px] text-text-subtle" :title="row.note">{{ row.note }}</p>
        </template>

        <template #cell-jury="{ row }">
          <div class="flex flex-col gap-0.5">
            <span v-for="j in row.jury" :key="j.id" class="truncate text-[12px] text-text-muted">
              {{ j.name }}
            </span>
          </div>
        </template>

        <template #cell-actions="{ row }">
          <div v-if="esAdmin" class="flex items-center justify-end gap-1">
            <UiTooltip
              :content="
                row.rescheduleCount >= MAX_REPROGRAMACIONES
                  ? `Ya se reprogramó ${MAX_REPROGRAMACIONES} veces`
                  : 'Reprogramar'
              "
            >
              <UiIconButton
                icon="pencil"
                label="Reprogramar"
                size="sm"
                :disabled="ocupado === row.id || row.rescheduleCount >= MAX_REPROGRAMACIONES"
                @click="abrirEdicion(row)"
              />
            </UiTooltip>
            <UiTooltip content="Cancelar defensa">
              <UiIconButton icon="x-circle" label="Cancelar defensa" size="sm" :disabled="ocupado === row.id" @click="cancelando = row" />
            </UiTooltip>
            <UiTooltip v-if="yaPaso(row)" content="Dar por realizada">
              <UiIconButton icon="check-circle" label="Dar por realizada" size="sm" :disabled="ocupado === row.id" @click="darPorRealizada(row)" />
            </UiTooltip>
          </div>
        </template>

        <template #empty>
          <UiEmptyState
            icon="calendar"
            :title="hayFiltros ? 'Ninguna defensa coincide con los filtros' : 'No hay defensas programadas'"
            :description="
              hayFiltros
                ? 'Prueba con otros términos o amplía el rango de fechas.'
                : 'Se programan cuando la tesis llega al estado «Defensa»: jurado completo y los tres dictámenes aprobados.'
            "
          >
            <UiButton v-if="hayFiltros" variant="secondary" size="sm" icon="x" @click="limpiarFiltros">Limpiar filtros</UiButton>
            <UiButton v-else-if="esAdmin" variant="secondary" size="sm" icon="calendar-check" @click="programar.abrir()">
              Programar defensa
            </UiButton>
          </UiEmptyState>
        </template>
      </UiTable>
    </template>

    <!-- ── Actas ────────────────────────────────────────── -->
    <template v-else>
      <UiAlert v-if="actasAbiertas" tone="info" icon="info" :title="`${actasAbiertas} acta${actasAbiertas === 1 ? '' : 's'} sin cerrar`">
        El acta se cierra al registrar la calificación final (0–100); la registra un miembro del tribunal desde su panel o coordinación.
      </UiAlert>

      <UiTable
        :columns="colActas"
        :rows="realizadas"
        :loading="cargando"
        fixed
        min-width="60rem"
        empty-icon="award"
        :empty-title="hayFiltros ? 'Ningún acta coincide con los filtros' : 'Aún no hay defensas realizadas'"
        empty-description="Las actas aparecen cuando una defensa se da por realizada."
        @row-click="abrirExpediente"
      >
        <template #cell-code="{ row }">
          <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.thesis.code }}</span>
        </template>

        <template #cell-title="{ row }">
          <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.thesis.title }}</p>
          <p class="mt-0.5 truncate text-[11.5px] text-text-subtle">{{ row.student.name }} · {{ formatDateTime(row.startsAt) }}</p>
        </template>

        <template #cell-notes="{ row }">
          <p v-if="row.acta.closed && row.acta.observations" class="line-clamp-3 text-[12px] leading-snug text-text-muted">
            {{ row.acta.observations }}
          </p>
          <span v-else class="text-[12px] text-text-subtle">{{ row.acta.closed ? 'Sin observaciones.' : 'Pendiente de calificación.' }}</span>
        </template>

        <template #cell-result="{ row }">
          <UiBadge
            v-if="row.acta.closed"
            :tone="row.acta.result === 'aprobado' ? 'success' : 'danger'"
            :icon="row.acta.result === 'aprobado' ? 'award' : 'x-circle'"
            size="sm"
          >
            {{ row.acta.result === 'aprobado' ? 'Aprobado' : 'Desaprobado' }} · {{ nota(row.acta.finalScore) }}
          </UiBadge>
          <UiBadge v-else tone="warning" icon="clock" size="sm">Acta abierta</UiBadge>
        </template>

        <template #cell-actions="{ row }">
          <UiTooltip v-if="row.acta.closed" content="Imprimir acta">
            <UiIconButton icon="printer" label="Imprimir acta" size="sm" @click="imprimirActa(row)" />
          </UiTooltip>
          <UiTooltip v-else-if="esAdmin" content="Registrar calificación final">
            <UiIconButton
              icon="award"
              label="Registrar calificación final"
              size="sm"
              :disabled="ocupado === row.id"
              @click="abrirCalificacion(row)"
            />
          </UiTooltip>
        </template>
      </UiTable>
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
          <UiInput v-model="fecha" type="date" label="Fecha" :min="programar.minDate" required />
          <UiInput v-model="hora" type="time" label="Hora" :error="errorFecha" required />
        </div>
        <UiRadioGroup v-model="modo" label="Modalidad" :options="modeOptions" variant="cards" :columns="2" />
        <UiInput
          v-model="lugar"
          :label="modo === 'virtual' ? 'Enlace de la reunión' : 'Lugar'"
          :icon="modo === 'virtual' ? 'video' : 'map-pin'"
          required
        />
        <UiTextarea v-model="notaJurado" label="Nota para el tribunal (opcional)" :rows="3" :maxlength="500" />
      </div>
      <template #footer>
        <UiButton variant="ghost" @click="edicionAbierta = false">Cancelar</UiButton>
        <UiButton icon="save" :loading="guardando" :disabled="!puedeGuardar" @click="guardarEdicion">Guardar</UiButton>
      </template>
    </UiModal>

    <!-- ── Calificación final ──────────────────────────── -->
    <UiModal
      v-model:open="calificacionAbierta"
      title="Calificación final de la defensa"
      :description="calificando ? `${calificando.thesis.code} · ${calificando.student.name}` : ''"
      icon="award"
      size="md"
    >
      <div class="flex flex-col gap-4">
        <UiInput
          v-model="notaFinal"
          type="number"
          :min="0"
          :max="NOTA_MAXIMA"
          :step="0.1"
          :label="`Nota final (0–${NOTA_MAXIMA})`"
          :hint="`Se aprueba con ${NOTA_APROBATORIA} o más. Al registrarla el acta se cierra y no puede cambiarse.`"
          required
        />
        <UiTextarea v-model="observacionFinal" label="Observaciones (opcional)" :rows="3" :maxlength="500" />
      </div>
      <template #footer>
        <UiButton variant="ghost" @click="calificacionAbierta = false">Cancelar</UiButton>
        <UiButton icon="award" :loading="ocupado === calificando?.id" :disabled="notaFinalValida === null" @click="confirmarCalificacion">
          Registrar y cerrar acta
        </UiButton>
      </template>
    </UiModal>

    <!-- ── Programar ───────────────────────────────────── -->
    <UiModal
      v-model:open="programar.modalOpen.value"
      title="Programar defensa"
      description="Define fecha, hora y modalidad para el expediente elegido."
      icon="calendar-check"
      size="lg"
    >
      <div class="flex flex-col gap-5">
        <UiSelect
          v-model="programar.selectedReady.value"
          label="Expediente"
          required
          :options="programar.readyOptions.value"
          placeholder="Selecciona un expediente"
        />
        <UiDescriptionList
          v-if="programar.selectedReady.value"
          :items="programar.selectedReadyDetails.value"
          :columns="2"
        />
        <div class="grid gap-4 sm:grid-cols-2">
          <UiInput v-model="programar.date.value" type="date" label="Fecha" :min="programar.minDate" required />
          <UiInput v-model="programar.time.value" type="time" label="Hora" :error="programar.dateError.value" required />
        </div>
        <UiRadioGroup
          v-model="programar.mode.value"
          label="Modalidad"
          :options="programar.modeOptions"
          variant="cards"
          :columns="2"
        />
        <UiInput
          v-model="programar.place.value"
          :label="programar.mode.value === 'virtual' ? 'Enlace de la reunión' : 'Lugar'"
          :icon="programar.mode.value === 'virtual' ? 'video' : 'map-pin'"
          :placeholder="programar.mode.value === 'virtual' ? 'https://…' : 'Auditorio, sala o ambiente'"
          required
        />
        <UiTextarea v-model="programar.note.value" label="Nota para el tribunal (opcional)" :rows="3" :maxlength="500" />
      </div>
      <template #footer>
        <UiButton variant="ghost" @click="programar.modalOpen.value = false">Cancelar</UiButton>
        <UiButton
          icon="check"
          :loading="programar.saving.value"
          :disabled="!programar.canConfirm.value"
          @click="programar.confirmar"
        >
          Programar
        </UiButton>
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
        Se libera la fecha y la tesis vuelve a «Por programar». El sistema no envía ningún aviso: comunícalo tú al jurado y al estudiante.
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
