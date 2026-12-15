import { computed, ref } from 'vue'
import {
  formatDate,
  flujoTesis,
  metaEstadoTesis,
  useToast,
  type ChartDatum,
  type DescriptionItem,
  type DropdownItem,
  type RadioOption,
  type SelectOption,
  type Step,
  type TabItem,
  type TableColumn,
  type TableSort,
  type EstadoTesis,
  type TimelineItem,
} from '@/ui'
import type { FilaTesisPanel } from '@/models/vistas.model'

/**
 * Estado de la demostración del design system. Es una página interna de referencia:
 * no llama a servicios ni representa datos reales.
 */
export function useShowcase() {
  const toast = useToast()

  /* ── Estado de la demostración ───────────────────────────── */
  const tab = ref('componentes')
  const page = ref(1)
  const sort = ref<TableSort | null>({ key: 'codigo', dir: 'desc' })
  const selected = ref<(string | number)[]>([])
  const modalAbierto = ref(false)
  const confirmacionAbierta = ref(false)
  const cajonAbierto = ref(false)
  const cargandoTabla = ref(false)

  const form = ref({
    titulo: 'Arquitectura de microservicios para la gestión académica universitaria',
    linea: 'ing-software',
    resumen: '',
    modalidad: 'tesis',
    coautor: false,
    notificar: true,
  })
  const archivos = ref<File[]>([])

  const tabs: TabItem[] = [
    { value: 'componentes', label: 'Componentes', icon: 'layout-dashboard' },
    { value: 'formularios', label: 'Formularios', icon: 'clipboard-list' },
    { value: 'flujo', label: 'Flujo y seguimiento', icon: 'workflow', count: 9 },
    { value: 'tokens', label: 'Tokens', icon: 'sparkles' },
  ]

  const lineas: SelectOption[] = [
    { value: 'ing-software', label: 'Ingeniería de Software' },
    { value: 'redes', label: 'Redes y Comunicaciones' },
    { value: 'datos', label: 'Ciencia de Datos e IA' },
    { value: 'gestion-ti', label: 'Gestión de TI' },
  ]

  const modalidades: RadioOption[] = [
    {
      value: 'tesis',
      label: 'Tesis',
      hint: 'Investigación individual o en pareja con defensa pública',
      icon: 'book-open',
    },
    {
      value: 'articulo',
      label: 'Artículo científico',
      hint: 'Publicación indexada con aval del asesor',
      icon: 'file-text',
    },
    {
      value: 'suficiencia',
      label: 'Suficiencia profesional',
      hint: 'Informe de experiencia laboral acreditada',
      icon: 'award',
    },
  ]

  const menuFila: DropdownItem[] = [
    { label: 'Ver expediente', icon: 'eye' },
    { label: 'Registrar avance', icon: 'list-checks' },
    { label: 'Designar jurado', icon: 'scale' },
    { divider: true },
    { label: 'Archivar', icon: 'archive', danger: true },
  ]

  /* ── Datos simulados ─────────────────────────────────────── */
  const rows = ref<FilaTesisPanel[]>([
    {
      id: 1,
      codigo: 'EXP-2026-0188',
      titulo: 'Arquitectura de microservicios para la gestión académica universitaria',
      estudiante: 'María Fernanda Quispe',
      asesor: 'Dr. Luis Ramírez',
      estado: 'sustentacion',
      avance: 92,
      actualizado: '2026-10-22',
    },
    {
      id: 2,
      codigo: 'EXP-2026-0174',
      titulo: 'Modelo predictivo de deserción estudiantil con aprendizaje automático',
      estudiante: 'Carlos Antonio Mamani',
      asesor: 'Mg. Elena Chávez',
      estado: 'jurado',
      avance: 78,
      actualizado: '2026-10-19',
    },
    {
      id: 3,
      codigo: 'EXP-2026-0160',
      titulo: 'Plataforma IoT para el monitoreo de laboratorios de cómputo',
      estudiante: 'Rosa Isabel Huamán',
      asesor: 'Dr. Luis Ramírez',
      estado: 'en_revision',
      avance: 64,
      actualizado: '2026-10-15',
    },
    {
      id: 4,
      codigo: 'EXP-2026-0143',
      titulo: 'Sistema de recomendación de cursos electivos basado en grafos',
      estudiante: 'Diego Alonso Ticona',
      asesor: 'Mg. Pedro Quispe',
      estado: 'en_desarrollo',
      avance: 41,
      actualizado: '2026-10-11',
    },
    {
      id: 5,
      codigo: 'EXP-2026-0131',
      titulo: 'Evaluación de la ciberseguridad en portales académicos regionales',
      estudiante: 'Lucía Pamela Condori',
      asesor: 'Mg. Elena Chávez',
      estado: 'observada',
      avance: 22,
      actualizado: '2026-10-08',
    },
  ])

  const columns: TableColumn[] = [
    { key: 'codigo', label: 'Expediente', sortable: true, width: '9.5rem' },
    { key: 'titulo', label: 'Título' },
    { key: 'estudiante', label: 'Tesista', hideOnMobile: true, width: '13rem' },
    { key: 'estado', label: 'Estado', width: '9.5rem' },
    { key: 'avance', label: 'Avance', align: 'right', width: '8.5rem', sortable: true },
    { key: 'actualizado', label: 'Actualizado', align: 'right', hideOnMobile: true, width: '8rem' },
  ]

  const steps: Step[] = flujoTesis.map((key) => ({
    key,
    label: metaEstadoTesis[key].etiqueta,
    icon: metaEstadoTesis[key].icono,
  }))

  const historial: TimelineItem[] = [
    {
      id: 1,
      title: 'Defensa programada',
      description: '14 de noviembre de 2026, 10:00 h · Auditorio A — Pabellón de Sistemas.',
      date: '2026-10-22T09:15:00',
      actor: 'Mg. Elena Chávez',
      actorRole: 'Coordinadora',
      icon: 'calendar-check',
      tone: 'accent',
    },
    {
      id: 2,
      title: 'Jurado designado',
      description: 'Tribunal: Dr. Luis Ramírez, Mg. Pedro Quispe y Mg. Ana Flores.',
      date: '2026-10-16T16:40:00',
      actor: 'Coordinación de investigación',
      icon: 'scale',
      tone: 'primary',
    },
    {
      id: 3,
      title: 'Informe final aprobado por el asesor',
      date: '2026-10-09T11:05:00',
      actor: 'Dr. Luis Ramírez',
      actorRole: 'Asesor',
      icon: 'check-circle',
      tone: 'success',
    },
    {
      id: 4,
      title: 'Observaciones al capítulo III',
      description: 'Precisar la operacionalización de variables y actualizar las referencias de los últimos cinco años.',
      date: '2026-09-28T08:30:00',
      actor: 'Dr. Luis Ramírez',
      actorRole: 'Asesor',
      icon: 'message-square',
      tone: 'warning',
    },
    {
      id: 5,
      title: 'Tema aprobado por coordinación',
      date: '2026-08-14T10:00:00',
      actor: 'Mg. Elena Chávez',
      actorRole: 'Coordinadora',
      icon: 'file-check',
      tone: 'success',
    },
  ]

  const detalle: DescriptionItem[] = [
    { key: 'codigo', label: 'Expediente', value: 'EXP-2026-0188', icon: 'tag' },
    { key: 'periodo', label: 'Periodo académico', value: '2026-II', icon: 'calendar' },
    { key: 'linea', label: 'Línea de investigación', value: 'Ingeniería de Software', icon: 'book-open' },
    { key: 'carrera', label: 'Carrera', value: 'Ingeniería de Sistemas', icon: 'building' },
    { key: 'asesor', label: 'Asesor', value: 'Dr. Luis Ramírez', icon: 'user-check' },
    { key: 'registro', label: 'Fecha de registro', value: formatDate('2026-08-02'), icon: 'clock' },
    { key: 'palabras', label: 'Palabras clave', full: true, icon: 'tag' },
  ]

  const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]

  const palette = [
    { name: 'navy', hex: '#0D2A47', label: 'Navy · marca' },
    { name: 'steel', hex: '#2178AC', label: 'Steel · acento' },
    { name: 'crimson', hex: '#B01C2E', label: 'Crimson · INF' },
  ]

  const surfaces = [
    { token: 'bg', label: 'Fondo' },
    { token: 'surface', label: 'Superficie' },
    { token: 'surface-2', label: 'Superficie 2' },
    { token: 'surface-3', label: 'Superficie 3' },
  ]

  const elevations = [
    { label: 'xs', class: 'shadow-xs' },
    { label: 'sm', class: 'shadow-sm' },
    { label: 'md', class: 'shadow-md' },
    { label: 'lg', class: 'shadow-lg' },
  ]

  const clavesEstado = Object.keys(metaEstadoTesis) as EstadoTesis[]

  const paged = computed(() => rows.value)

  function cargandoDemo() {
    cargandoTabla.value = true
    setTimeout(() => (cargandoTabla.value = false), 1400)
  }

  function notify(kind: 'success' | 'error' | 'warning' | 'info') {
    const map = {
      success: () =>
        toast.success('Propuesta enviada', {
          description: 'El asesor y la coordinación fueron notificados.',
        }),
      error: () =>
        toast.error('No se pudo guardar', {
          description: 'Revisa la conexión e inténtalo nuevamente.',
          action: { label: 'Reintentar', onClick: () => toast.info('Reintentando…') },
        }),
      warning: () =>
        toast.warning('Plazo por vencer', {
          description: 'El informe parcial vence en 3 días.',
        }),
      info: () => toast.info('Jurado designado', { description: 'Se generó la resolución 0188-2026.' }),
    }
    map[kind]()
  }

  // ── Gráficas ───────────────────────────────────────────────

  const chartFunnel: ChartDatum[] = flujoTesis.map((key, i) => ({
    key,
    label: metaEstadoTesis[key].etiqueta,
    value: [8, 6, 14, 11, 5, 2, 19][i] ?? 0,
  }))

  const chartStates: ChartDatum[] = [
    { key: 'pendiente', label: 'Pendientes', value: 3, color: 'pending', icon: 'clock' },
    { key: 'entregado', label: 'En revisión', value: 2, color: 'progress', icon: 'send' },
    { key: 'observado', label: 'Con observaciones', value: 1, color: 'warning', icon: 'alert-triangle' },
    { key: 'aprobado', label: 'Aprobadas', value: 4, color: 'good', icon: 'check-circle' },
  ]

  const chartScores: ChartDatum[] = [
    { key: 'a', label: 'Jorge Luna Apaza', value: 77 },
    { key: 'b', label: 'Melisa Gutiérrez Pacho', value: 77 },
    { key: 'c', label: 'Jhonatan Arapa Yupanqui', value: 73 },
    { key: 'd', label: 'Mariana Huanca Ccama', value: 48 },
  ]

  return {
    toast,
    tab,
    page,
    sort,
    selected,
    modalAbierto,
    confirmacionAbierta,
    cajonAbierto,
    cargandoTabla,
    form,
    archivos,
    tabs,
    lineas,
    modalidades,
    menuFila,
    rows,
    columns,
    steps,
    historial,
    detalle,
    shades,
    palette,
    surfaces,
    elevations,
    clavesEstado,
    paged,
    cargandoDemo,
    notify,
    chartFunnel,
    chartStates,
    chartScores,
  }
}
