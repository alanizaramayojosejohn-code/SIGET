import type { AsesorCargaApi, TesisApiCompleta } from '@/models/tesis.model'
import { asesorDe } from '@/models/tesis.mapper'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useExportar } from '@/composables/useExportar'
import { listarDefensasGestion } from '@/services/defensas.service'
import { listarEvaluaciones, listarTesis } from '@/services/tesis.service'
import { listarCargaDocente } from '@/services/usuarios.service'
import {
  formatDateTime,
  thesisFlow,
  thesisStatusMeta,
  useToast,
  type ChartDatum,
  type DropdownItem,
  type TabItem,
  type TableColumn,
  type EstadoTesis,
  type TimelineItem,
} from '@/ui'
import type { DefensaPanelApi, PendingItem, PendingKind, StatTile } from '@/models/vistas.model'

const CLOSED: EstadoTesis[] = ['aprobada', 'desaprobada', 'archivada']
/** Estados en los que ya hubo (o puede haber) dictámenes del jurado. */
const JUDGED: EstadoTesis[] = ['jurado', 'sustentacion', 'observada', 'aprobada', 'desaprobada']

function sameMonth(iso: string, ref: Date) {
  const date = new Date(iso)
  return date.getMonth() === ref.getMonth() && date.getFullYear() === ref.getFullYear()
}

/**
 * Panel de coordinación: indicadores del flujo, bandeja de pendientes, próximas defensas,
 * carga de asesores, actividad reciente y exportaciones del periodo.
 */
export function usePanelAdministrador() {
  const toast = useToast()
  const router = useRouter()
  const { xlsx, imprimir } = useExportar()

  // ── Registro de propuesta (solo coordinación) ──────────────
  const proposalOpen = ref(false)

  // ── Datos de la API ────────────────────────────────────────

  const thesesApi = ref<TesisApiCompleta[]>([])
  const defensesApi = ref<DefensaPanelApi[]>([])
  const advisorsApi = ref<AsesorCargaApi[]>([])
  const verdictCounts = ref({ aprobado: 0, observado: 0, desaprobado: 0 })
  const loading = ref(true)
  const loadError = ref('')
  const lastUpdated = ref(new Date())

  async function loadAll() {
    loading.value = true
    loadError.value = ''
    try {
      const [theses, defenseList, load] = await Promise.all([
        listarTesis(),
        listarDefensasGestion(),
        listarCargaDocente(),
      ])

      // Dictámenes de la ronda más reciente de cada tesis que ya pasó por el jurado.
      const rounds = await Promise.all(
        theses
          .filter((t) => JUDGED.includes(t.estado))
          .map((t) =>
            listarEvaluaciones(t.id)
              .then((r) => r.rounds[0]?.evaluations ?? [])
              .catch(() => []),
          ),
      )
      const counts = { aprobado: 0, observado: 0, desaprobado: 0 }
      for (const evaluation of rounds.flat()) if (evaluation.verdict) counts[evaluation.verdict] += 1

      thesesApi.value = theses
      defensesApi.value = defenseList
      advisorsApi.value = load.datos
      verdictCounts.value = counts
      lastUpdated.value = new Date()
    } catch (error) {
      loadError.value = apiErrorMessage(error, 'No se pudo cargar el panel.')
    } finally {
      loading.value = false
    }
  }

  onMounted(loadAll)

  // ── Indicadores ────────────────────────────────────────────

  const stats = computed<StatTile[]>(() => {
    const theses = thesesApi.value
    const monthDefenses = defensesApi.value.filter((d) => sameMonth(d.startsAt, new Date()))
    const withoutActa = defensesApi.value.filter((d) => d.status === 'realizada' && !d.acta.closed).length
    const withoutAdvisor = theses.filter((t) => !asesorDe(t) && !CLOSED.includes(t.estado)).length
    return [
      { label: 'Expedientes activos', value: theses.filter((t) => !CLOSED.includes(t.estado)).length, icon: 'book-open', tone: 'primary' },
      { label: 'Informes en revisión', value: theses.filter((t) => t.estado === 'en_revision').length, icon: 'eye', tone: 'warning' },
      {
        label: 'Defensas del mes',
        value: monthDefenses.length,
        icon: 'calendar-check',
        tone: 'accent',
        hint: `${withoutActa} pendiente${withoutActa === 1 ? '' : 's'} de acta`,
      },
      {
        label: 'Propuestas sin asesor',
        value: withoutAdvisor,
        icon: 'user-plus',
        tone: withoutAdvisor ? 'danger' : 'success',
      },
    ]
  })

  // ── Embudo del periodo ─────────────────────────────────────

  const funnelCounts = computed<Partial<Record<EstadoTesis, number>>>(() => {
    const counts: Partial<Record<EstadoTesis, number>> = {}
    for (const t of thesesApi.value) counts[t.estado] = (counts[t.estado] ?? 0) + 1
    return counts
  })

  const funnel = computed(() =>
    thesisFlow.map((status) => ({
      status,
      count: funnelCounts.value[status] ?? 0,
      meta: thesisStatusMeta[status],
    })),
  )

  const funnelChart = computed<ChartDatum[]>(() =>
    funnel.value.map((stage) => ({
      key: stage.status,
      label: stage.meta.etiqueta,
      value: stage.count,
      hint: stage.meta.pista,
    })),
  )

  // ── Defensas por mes (últimos seis) ────────────────────────

  const monthName = new Intl.DateTimeFormat('es-PE', { month: 'short' })
  const defensesPerMonth = computed<ChartDatum[]>(() =>
    [0, 1, 2, 3, 4, 5].map((_, i) => {
      const date = new Date()
      date.setDate(1)
      date.setMonth(date.getMonth() - (5 - i))
      const label = monthName.format(date).replace('.', '')
      const value = defensesApi.value.filter((d) => d.status === 'realizada' && sameMonth(d.startsAt, date)).length
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: label.charAt(0).toUpperCase() + label.slice(1),
        value,
        hint: i === 5 ? 'Mes en curso' : undefined,
      }
    }),
  )

  // ── Dictámenes del jurado en el periodo ────────────────────

  const verdicts = computed<ChartDatum[]>(() => {
    const v = verdictCounts.value
    return [
      { key: 'aprobado', label: 'Aprobados', value: v.aprobado, color: 'good', icon: 'check-circle' },
      { key: 'observado', label: 'Observados', value: v.observado, color: 'warning', icon: 'alert-triangle' },
      { key: 'desaprobado', label: 'Desaprobados', value: v.desaprobado, color: 'critical', icon: 'x-circle' },
    ]
  })

  // ── Bandeja de pendientes ──────────────────────────────────

  /**
   * La bandeja se arma con el estado de cada expediente. La API no define plazos reglamentarios,
   * así que en lugar de «plazo» se muestra el último movimiento.
   */
  const pending = computed<PendingItem[]>(() => {
    const scheduled = new Set(defensesApi.value.map((d) => d.thesis.id))
    const kindOf = (t: TesisApiCompleta): PendingKind | null => {
      if (t.estado === 'propuesta') return 'dictamen'
      if (t.estado === 'observada') return 'revision'
      if (t.estado === 'en_revision') return 'jurado'
      if (t.estado === 'sustentacion' && !scheduled.has(t.id)) return 'programar'
      return null
    }
    return thesesApi.value.flatMap((t) => {
      const kind = kindOf(t)
      if (!kind) return []
      return [
        {
          id: t.id,
          code: t.codigo,
          title: t.titulo,
          student: t.estudiante.nombre,
          advisor: asesorDe(t)?.nombre ?? 'Sin asesor asignado',
          status: t.estado,
          dueAt: t.actualizadoEn,
          kind,
        },
      ]
    })
  })

  const count = (kind: PendingKind) => pending.value.filter((item) => item.kind === kind).length

  const tabs = computed<TabItem[]>(() => [
    { value: 'dictamen', label: 'Por dictaminar', icon: 'clipboard-list', count: count('dictamen') },
    { value: 'revision', label: 'Observadas', icon: 'eye', count: count('revision') },
    { value: 'jurado', label: 'Jurado por designar', icon: 'scale', count: count('jurado') },
    { value: 'programar', label: 'Por programar', icon: 'calendar-check', count: count('programar') },
  ])

  const tab = ref<PendingKind>('dictamen')

  const visible = computed(() =>
    [...pending.value.filter((item) => item.kind === tab.value)].sort(
      (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
    ),
  )

  const columns = computed<TableColumn[]>(() => [
    { key: 'code', label: 'Expediente', width: '11rem' },
    { key: 'title', label: 'Tema' },
    { key: 'student', label: 'Estudiante', width: '14rem', hideOnMobile: true },
    { key: 'dueAt', label: 'Movimiento', width: '9rem', align: 'right' },
  ])

  // ── Navegación ─────────────────────────────────────────────

  function openThesis(row: { id: string }) {
    router.push({ name: 'tesis-detalle', params: { id: row.id } })
  }

  /** Clic en la fila: las tesis por programar abren directamente el formulario de la defensa. */
  function onRowClick(row: { id: string; kind?: PendingKind }) {
    if (row.kind === 'programar') router.push({ path: '/cronograma', query: { tesis: row.id } })
    else openThesis(row)
  }

  const irACronograma = () => router.push('/gestion/sustentaciones')
  const irAActas = () => router.push('/gestion/actas')
  const irAAuditoria = () => router.push('/auditoria')

  // ── Próximas defensas ──────────────────────────────────────

  const defenses = computed(() =>
    defensesApi.value
      .filter((d) => d.status === 'programada')
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 3)
      .map((d) => ({
        id: d.id,
        code: d.thesis.code,
        title: d.thesis.title,
        student: d.student.name,
        at: d.startsAt,
        place: d.place,
        mode: d.mode,
        jury: d.jury.map((j) => j.name),
      })),
  )

  // ── Carga de asesores ──────────────────────────────────────

  const advisorLoad = computed(() => advisorsApi.value)

  const withoutQuota = computed(
    () => advisorLoad.value.filter((advisor) => advisor.carga >= advisor.capacidad).length,
  )

  function loadTone(pct: number) {
    if (pct >= 100) return 'danger' as const
    if (pct >= 85) return 'warning' as const
    return 'accent' as const
  }

  // ── Actividad reciente ─────────────────────────────────────

  const activity = computed<TimelineItem[]>(() =>
    [...thesesApi.value]
      .sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn))
      .slice(0, 5)
      .map((t) => ({
        id: t.id,
        title: `${thesisStatusMeta[t.estado].etiqueta} · ${t.codigo}`,
        description: t.titulo,
        date: t.actualizadoEn,
        actor: t.estudiante.nombre,
        actorRole: 'Estudiante',
        icon: thesisStatusMeta[t.estado].icono,
        tone: 'primary' as const,
      })),
  )

  // ── Exportaciones ──────────────────────────────────────────

  const exportMenu: DropdownItem[] = [
    { header: 'Descargar' },
    { label: 'Resumen del periodo (PDF)', icon: 'file-text', value: 'summary' },
    { label: 'Expedientes activos (XLSX)', icon: 'bar-chart', value: 'active' },
    { label: 'Cronograma de defensas (PDF)', icon: 'calendar', value: 'defenses' },
  ]

  async function onExport(item: DropdownItem) {
    if (item.value === 'summary') {
      imprimir({
        titulo: 'Resumen del periodo',
        subtitulo: `Al ${formatDateTime(lastUpdated.value)}`,
        datos: stats.value.map((s) => [s.label, String(s.value)] as [string, string]),
        columnas: ['Etapa', 'Expedientes'],
        filas: funnel.value.map((f) => [f.meta.etiqueta, f.count]),
      })
    } else if (item.value === 'active') {
      const active = thesesApi.value
        .filter((t) => !CLOSED.includes(t.estado))
        .map((t) => ({
          code: t.codigo,
          title: t.titulo,
          student: t.estudiante.nombre,
          advisor: asesorDe(t)?.nombre ?? 'Sin asesor',
          status: t.estado,
          updatedAt: t.actualizadoEn,
        }))
      if (!active.length) {
        toast.info('Nada que exportar', { description: 'No hay expedientes activos.' })
        return
      }
      await xlsx('expedientes-activos', 'Activos', [
        { titulo: 'Expediente', valor: (t) => t.code, ancho: 16 },
        { titulo: 'Título', valor: (t) => t.title, ancho: 60 },
        { titulo: 'Estudiante', valor: (t) => t.student, ancho: 30 },
        { titulo: 'Asesor', valor: (t) => t.advisor, ancho: 30 },
        { titulo: 'Estado', valor: (t) => thesisStatusMeta[t.status].etiqueta, ancho: 16 },
        { titulo: 'Último movimiento', valor: (t) => formatDateTime(t.updatedAt), ancho: 20 },
      ], active)
    } else if (item.value === 'defenses') {
      const list = defensesApi.value
        .filter((d) => d.status === 'programada')
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .map((d) => ({ code: d.thesis.code, student: d.student.name, at: d.startsAt, place: d.place, jury: d.jury.map((j) => j.name) }))
      imprimir({
        titulo: 'Cronograma de defensas',
        subtitulo: `${list.length} programada${list.length === 1 ? '' : 's'}`,
        columnas: ['Fecha', 'Expediente', 'Estudiante', 'Lugar', 'Jurado'],
        filas: list.map((d) => [formatDateTime(d.at), d.code, d.student, d.place, d.jury.join(', ')]),
      })
    }
  }

  return {
    proposalOpen,
    loading,
    loadError,
    lastUpdated,
    loadAll,
    stats,
    funnelChart,
    tabs,
    tab,
    pending,
    visible,
    columns,
    openThesis,
    onRowClick,
    defenses,
    defensesPerMonth,
    verdicts,
    advisorLoad,
    withoutQuota,
    loadTone,
    activity,
    exportMenu,
    onExport,
    irACronograma,
    irAActas,
    irAAuditoria,
  }
}
