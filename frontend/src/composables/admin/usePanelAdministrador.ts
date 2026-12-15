import type { AsesorCargaApi, TesisApiCompleta } from '@/models/tesis.model'
import { asesorDe } from '@/models/tesis.mapper'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { useExportar } from '@/composables/useExportar'
import { aLineaDeTiempo, type AuditoriaApi } from '@/lib/historial'
import { listarAuditoria } from '@/services/auditoria.service'
import { listarDefensasGestion } from '@/services/defensas.service'
import { listarTesis } from '@/services/tesis.service'
import { listarCargaDocente } from '@/services/usuarios.service'
import {
  formatDateTime,
  flujoTesis,
  metaEstadoTesis,
  useToast,
  type ChartDatum,
  type DropdownItem,
  type SelectOption,
  type TabItem,
  type TableColumn,
  type EstadoTesis,
  type TimelineItem,
} from '@/ui'
import type { DefensaPanelApi, ElementoPendiente, TipoPendiente, StatTile } from '@/models/vistas.model'

const CLOSED: EstadoTesis[] = ['aprobada', 'desaprobada', 'archivada']
/** ¿Algún documento de etapa de la tesis está en este estado? */
const docEn = (t: TesisApiCompleta, estado: string) => t.documentos.some((d) => d.estado === estado)

/** Periodo más reciente entre las tesis (`2026-I` < `2026-II`…); vacío si no hay tesis. */
const periodoReciente = (theses: TesisApiCompleta[]) => theses.map((t) => t.periodo).sort().at(-1) ?? ''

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

  // ── Datos de la API ────────────────────────────────────────

  const thesesApi = ref<TesisApiCompleta[]>([])
  const defensesApi = ref<DefensaPanelApi[]>([])
  const advisorsApi = ref<AsesorCargaApi[]>([])
  const auditApi = ref<AuditoriaApi[]>([])
  const loading = ref(true)
  const errorDeCarga = ref('')
  const lastUpdated = ref(new Date())

  async function cargarTodo() {
    loading.value = true
    errorDeCarga.value = ''
    try {
      const [theses, defenseList, load, auditoria] = await Promise.all([
        listarTesis(),
        listarDefensasGestion(),
        listarCargaDocente(),
        // La actividad es informativa: si la Auditoría falla, el resto del panel sigue funcionando.
        listarAuditoria({ entidad: 'tesis', limite: 8 }).catch(() => null),
      ])

      thesesApi.value = theses
      defensesApi.value = defenseList
      advisorsApi.value = load.datos
      auditApi.value = auditoria?.elementos ?? []
      if (periodoEmbudo.value === '') periodoEmbudo.value = periodoReciente(theses)
      lastUpdated.value = new Date()
    } catch (error) {
      errorDeCarga.value = mensajeErrorApi(error, 'No se pudo cargar el panel.')
    } finally {
      loading.value = false
    }
  }

  onMounted(cargarTodo)

  // ── Indicadores ────────────────────────────────────────────

  const stats = computed<StatTile[]>(() => {
    const theses = thesesApi.value
    const monthDefenses = defensesApi.value.filter((d) => sameMonth(d.iniciaEn, new Date()))
    const withoutActa = defensesApi.value.filter((d) => d.estado === 'realizada' && !d.acta.cerrada).length
    const sinAsesorLista = theses.filter((t) => !asesorDe(t) && !CLOSED.includes(t.estado)).length
    return [
      { label: 'Expedientes activos', value: theses.filter((t) => !CLOSED.includes(t.estado)).length, icon: 'book-open', tone: 'primary' },
      { label: 'Con el tribunal', value: theses.filter((t) => docEn(t, 'en_revision_jurado')).length, icon: 'eye', tone: 'warning', hint: 'Perfiles y proyectos en revisión' },
      {
        label: 'Defensas del mes',
        value: monthDefenses.length,
        icon: 'calendar-check',
        tone: 'accent',
        hint: `${withoutActa} pendiente${withoutActa === 1 ? '' : 's'} de acta`,
      },
      {
        label: 'Propuestas sin asesor',
        value: sinAsesorLista,
        icon: 'user-plus',
        tone: sinAsesorLista ? 'danger' : 'success',
      },
    ]
  })

  // ── Embudo del periodo ─────────────────────────────────────

  /** Periodo del embudo: vacío = todos. Al cargar se elige el más reciente. */
  const periodoEmbudo = ref<string | number | null>('')
  const opcionesPeriodo = computed<SelectOption[]>(() => [
    { value: '', label: 'Todos los periodos' },
    ...[...new Set(thesesApi.value.map((t) => t.periodo))]
      .sort()
      .reverse()
      .map((periodo) => ({ value: periodo, label: periodo })),
  ])
  const tituloEmbudo = computed(() => (periodoEmbudo.value ? `Embudo del periodo ${periodoEmbudo.value}` : 'Embudo general'))

  const funnelCounts = computed<Partial<Record<EstadoTesis, number>>>(() => {
    const counts: Partial<Record<EstadoTesis, number>> = {}
    for (const t of thesesApi.value) {
      if (periodoEmbudo.value && t.periodo !== periodoEmbudo.value) continue
      counts[t.estado] = (counts[t.estado] ?? 0) + 1
    }
    return counts
  })

  const funnel = computed(() =>
    flujoTesis.map((status) => ({
      status,
      count: funnelCounts.value[status] ?? 0,
      meta: metaEstadoTesis[status],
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

  const nombreMes = new Intl.DateTimeFormat('es-PE', { month: 'short' })
  const defensesPerMonth = computed<ChartDatum[]>(() =>
    [0, 1, 2, 3, 4, 5].map((_, i) => {
      const date = new Date()
      date.setDate(1)
      date.setMonth(date.getMonth() - (5 - i))
      const label = nombreMes.format(date).replace('.', '')
      const value = defensesApi.value.filter((d) => d.estado === 'realizada' && sameMonth(d.iniciaEn, date)).length
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: label.charAt(0).toUpperCase() + label.slice(1),
        value,
        hint: i === 5 ? 'Mes en curso' : undefined,
      }
    }),
  )

  // ── Documentos frente al tribunal ──────────────────────────

  /** Cuántos perfiles y proyectos hay en cada punto de la revisión del tribunal. */
  const verdicts = computed<ChartDatum[]>(() => {
    const n = (estado: string) => thesesApi.value.reduce((acc, t) => acc + t.documentos.filter((d) => d.estado === estado).length, 0)
    return [
      { key: 'designar', label: 'Esperan tribunal', value: n('en_designacion'), color: 'pending', icon: 'clock' },
      { key: 'revision', label: 'En revisión', value: n('en_revision_jurado'), color: 'progress', icon: 'eye' },
      { key: 'observado', label: 'Observados', value: n('observado_jurado'), color: 'warning', icon: 'alert-triangle' },
      { key: 'aprobado', label: 'Aprobados', value: n('aprobado_jurado'), color: 'good', icon: 'check-circle' },
    ]
  })

  // ── Bandeja de pendientes ──────────────────────────────────

  /**
   * La bandeja se arma con el estado de cada expediente. La API no define plazos reglamentarios,
   * así que en lugar de «plazo» se muestra el último movimiento.
   */
  const pending = computed<ElementoPendiente[]>(() => {
    const scheduled = new Set(defensesApi.value.map((d) => d.tesis.id))
    const tipoDe = (t: TesisApiCompleta): TipoPendiente | null => {
      if (t.estado === 'propuesta') return 'dictamen'
      if (t.estado === 'observada') return 'revision'
      if (docEn(t, 'en_designacion')) return 'jurado'
      if (t.estado === 'sustentacion' && !scheduled.has(t.id)) return 'programar'
      return null
    }
    return thesesApi.value.flatMap((t) => {
      const kind = tipoDe(t)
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

  const count = (kind: TipoPendiente) => pending.value.filter((item) => item.kind === kind).length

  const tabs = computed<TabItem[]>(() => [
    { value: 'dictamen', label: 'Temas por dictaminar', icon: 'clipboard-list', count: count('dictamen') },
    { value: 'revision', label: 'Observadas', icon: 'eye', count: count('revision') },
    { value: 'jurado', label: 'Tribunal por designar', icon: 'scale', count: count('jurado') },
    { value: 'programar', label: 'Por programar', icon: 'calendar-check', count: count('programar') },
  ])

  const tab = ref<TipoPendiente>('dictamen')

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

  function abrirTesis(row: { id: string }) {
    router.push({ name: 'tesis-detalle', params: { id: row.id } })
  }

  /** Clic en la fila: las tesis por programar abren directamente el formulario de la defensa. */
  function alClicFila(row: { id: string; kind?: TipoPendiente }) {
    if (row.kind === 'programar') router.push({ path: '/gestion/sustentaciones', query: { tesis: row.id } })
    else abrirTesis(row)
  }

  const irADefensas = () => router.push('/gestion/sustentaciones')
  const irAAuditoria = () => router.push('/auditoria')

  // ── Próximas defensas ──────────────────────────────────────

  /** Programadas cuya fecha ya pasó y siguen sin darse por realizadas: no son «próximas». */
  const defensesOverdue = computed(
    () => defensesApi.value.filter((d) => d.estado === 'programada' && new Date(d.iniciaEn).getTime() < Date.now()).length,
  )

  const defenses = computed(() =>
    defensesApi.value
      .filter((d) => d.estado === 'programada' && new Date(d.iniciaEn).getTime() >= Date.now())
      .sort((a, b) => a.iniciaEn.localeCompare(b.iniciaEn))
      .slice(0, 3)
      .map((d) => ({
        id: d.id,
        code: d.tesis.codigo,
        title: d.tesis.titulo,
        student: d.estudiante.nombre,
        at: d.iniciaEn,
        place: d.lugar,
        mode: d.modalidad,
        jury: d.jurado.map((j) => j.nombre),
      })),
  )

  // ── Carga de asesores ──────────────────────────────────────

  /** Los cinco con más carga relativa; el resto se consulta en Usuarios. */
  const cargaAsesor = computed(() =>
    [...advisorsApi.value]
      .sort((a, b) => b.carga / b.capacidad - a.carga / a.capacidad || a.nombre.localeCompare(b.nombre, 'es'))
      .slice(0, 5),
  )

  /** Tope por docente según el servidor (igual para todos); `null` mientras no haya datos. */
  const capacidadAsesor = computed(() => advisorsApi.value[0]?.capacidad ?? null)

  const withoutQuota = computed(
    () => advisorsApi.value.filter((advisor) => advisor.carga >= advisor.capacidad).length,
  )

  function tonoCarga(pct: number) {
    if (pct >= 100) return 'danger' as const
    if (pct >= 85) return 'warning' as const
    return 'accent' as const
  }

  // ── Actividad reciente ─────────────────────────────────────

  /** Cambios reales de la Auditoría, con quien los hizo (estudiante, asesor o coordinación). */
  const activity = computed<TimelineItem[]>(() => {
    const entradas = auditApi.value.slice(0, 5)
    const codigos = new Map(thesesApi.value.map((t) => [t.id, t.codigo]))
    return aLineaDeTiempo(entradas).map((item, i) => {
      const codigo = codigos.get(entradas[i].tesisId ?? entradas[i].entidadId)
      return codigo ? { ...item, title: `${item.title} · ${codigo}` } : item
    })
  })

  // ── Exportaciones ──────────────────────────────────────────

  const menuExportar: DropdownItem[] = [
    { header: 'Descargar' },
    { label: 'Resumen del periodo (PDF)', icon: 'file-text', value: 'summary' },
    { label: 'Expedientes activos (XLSX)', icon: 'bar-chart', value: 'active' },
    { label: 'Defensas programadas (PDF)', icon: 'calendar', value: 'defenses' },
  ]

  async function alExportar(item: DropdownItem) {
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
        { titulo: 'Estado', valor: (t) => metaEstadoTesis[t.status].etiqueta, ancho: 16 },
        { titulo: 'Último movimiento', valor: (t) => formatDateTime(t.updatedAt), ancho: 20 },
      ], active)
    } else if (item.value === 'defenses') {
      const list = defensesApi.value
        .filter((d) => d.estado === 'programada')
        .sort((a, b) => a.iniciaEn.localeCompare(b.iniciaEn))
        .map((d) => ({ code: d.tesis.codigo, student: d.estudiante.nombre, at: d.iniciaEn, place: d.lugar, jury: d.jurado.map((j) => j.nombre) }))
      imprimir({
        titulo: 'Defensas programadas',
        subtitulo: `${list.length} programada${list.length === 1 ? '' : 's'}`,
        columnas: ['Fecha', 'Expediente', 'Estudiante', 'Lugar', 'Jurado'],
        filas: list.map((d) => [formatDateTime(d.at), d.code, d.student, d.place, d.jury.join(', ')]),
      })
    }
  }

  return {
    loading,
    errorDeCarga,
    lastUpdated,
    cargarTodo,
    stats,
    funnelChart,
    tabs,
    tab,
    pending,
    visible,
    columns,
    abrirTesis,
    alClicFila,
    defenses,
    defensesPerMonth,
    verdicts,
    cargaAsesor,
    withoutQuota,
    tonoCarga,
    activity,
    menuExportar,
    alExportar,
    defensesOverdue,
    capacidadAsesor,
    periodoEmbudo,
    tituloEmbudo,
    opcionesPeriodo,
    irADefensas,
    irAAuditoria,
  }
}
