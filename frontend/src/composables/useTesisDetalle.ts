import type { ModalidadApi, TesisApiCompleta } from '@/models/tesis.model'
import { modalidadLabel } from '@/models/tesis.mapper'
import { computed, ref, watch } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import { apiErrorMessage, errorStatus } from '@/lib/apiErrorMessage'
import { aLineaDeTiempo } from '@/lib/historial'
import { listarLineas } from '@/services/catalogos.service'
import { useAuthStore } from '@/stores/auth'
import { listarHistorialTesis } from '@/services/auditoria.service'
import { listarDefensasDeTesis } from '@/services/defensas.service'
import { actualizarTesis, dictaminarTema as dictaminarTemaApi, obtenerTesis } from '@/services/tesis.service'
import {
  formatDateTime,
  thesisFlow,
  thesisStatusMeta,
  useToast,
  type Crumb,
  type DescriptionItem,
  type SelectOption,
  type Step,
  type EstadoTesis,
  type TimelineItem,
} from '@/ui'
import type { SustentacionTesisApi } from '@/models/vistas.model'

/** Estados que el asesor puede fijar por su cuenta, y desde cuáles ya no (igual que en el backend). */
const ESTADOS_ASESOR: EstadoTesis[] = ['observada', 'en_desarrollo', 'en_revision']
const ESTADOS_POST_JURADO: EstadoTesis[] = ['jurado', 'sustentacion', 'aprobada', 'desaprobada', 'archivada']

const cargoLabel: Record<string, string> = {
  asesor: 'Asesor principal',
  coasesor: 'Co-asesor',
  metodologo: 'Metodólogo',
}

/**
 * Detalle del expediente: datos, tutores, tribunal, etapas, defensa e historial;
 * cambio de estado, dictamen del tema y edición de datos.
 */
export function useTesisDetalle() {
  const route = useRoute()
  const auth = useAuthStore()
  const toast = useToast()

  // ── Carga ──────────────────────────────────────────────────

  const tesis = ref<TesisApiCompleta | null>(null)
  const sustentaciones = ref<SustentacionTesisApi[]>([])
  const historial = ref<TimelineItem[]>([])
  const cargando = ref(true)
  const error = ref('')

  async function cargar() {
    const id = String(route.params.id)
    cargando.value = true
    error.value = ''
    try {
      const [t, sus, his] = await Promise.all([
        obtenerTesis(id),
        listarDefensasDeTesis(id),
        listarHistorialTesis(id, { limite: 100 }),
      ])
      tesis.value = t
      sustentaciones.value = sus
      historial.value = aLineaDeTiempo(his)
    } catch (e) {
      tesis.value = null
      error.value =
        errorStatus(e) === 404
          ? 'Este expediente no existe.'
          : errorStatus(e) === 403
            ? 'No tienes acceso a este expediente.'
            : apiErrorMessage(e, 'No pudimos cargar el expediente.')
    } finally {
      cargando.value = false
    }
  }

  watch(() => route.params.id, cargar, { immediate: true })

  // ── Lecturas derivadas ─────────────────────────────────────

  const rol = computed(() => auth.user?.role ?? 'administrador')

  /**
   * De dónde viene cada rol al expediente. El asesor no tiene lista de tesis: llega desde el panel de su
   * estudiante y vuelve a él; el jurado desde sus proyectos asignados; coordinación desde la lista de tesis.
   */
  const origen = computed(() => {
    if (rol.value === 'docente') return { to: `/mis-estudiantes/${route.params.id}`, volver: 'Volver al estudiante' }
    if (rol.value === 'jurado') return { to: '/tesis-asignadas', volver: 'Volver a Proyectos asignados' }
    return { to: '/tesis', volver: 'Volver a Tesis' }
  })

  /** Los documentos de etapa: el asesor los revisa en el panel de su estudiante; los demás, en su pantalla. */
  const documentosTo = computed<RouteLocationRaw>(() =>
    rol.value === 'docente'
      ? { name: 'estudiante-panel', params: { id: String(route.params.id) }, query: { seccion: 'documentos' } }
      : { name: 'documentos-etapa', params: { id: String(route.params.id) } },
  )

  const crumbs = computed<Crumb[]>(() => {
    const panel: Crumb = { label: 'Panel', to: `/${rol.value}`, icon: 'layout-dashboard' }
    const expediente: Crumb = { label: tesis.value?.codigo ?? 'Expediente' }
    if (rol.value === 'docente') {
      return [
        panel,
        { label: 'Mis estudiantes', to: '/mis-estudiantes' },
        { label: tesis.value?.estudiante.nombre ?? 'Estudiante', to: origen.value.to },
        expediente,
      ]
    }
    if (rol.value === 'jurado') return [panel, { label: 'Proyectos asignados', to: origen.value.to }, expediente]
    return [panel, { label: 'Proyectos de grado', to: origen.value.to }, expediente]
  })

  const datos = computed<DescriptionItem[]>(() => {
    const t = tesis.value
    if (!t) return []
    return [
      { key: 'student', label: 'Estudiante', value: t.estudiante.nombre, icon: 'graduation-cap' },
      { key: 'code', label: 'Código universitario', value: t.estudiante.codigoEstudiante ?? '—', icon: 'folder' },
      { key: 'modality', label: 'Modalidad', value: modalidadLabel[t.modalidad], icon: 'book-open' },
      { key: 'line', label: 'Línea de investigación', value: t.linea || '—', icon: 'tag' },
      { key: 'period', label: 'Periodo', value: t.periodo, icon: 'calendar' },
      { key: 'created', label: 'Registrada', value: formatDateTime(t.creadoEn), icon: 'clock' },
    ]
  })

  /** Flujo de la tesis; las salidas (observada, desaprobada, archivada) se marcan sobre el paso más cercano. */
  const pasos = computed<Step[]>(() =>
    thesisFlow.map((s) => ({
      key: s,
      label: thesisStatusMeta[s].etiqueta,
      icon: thesisStatusMeta[s].icono,
      failed: s === 'aprobada' && tesis.value?.estado === 'desaprobada',
    })),
  )
  const pasoActual = computed(() => {
    const s = tesis.value?.estado
    if (!s) return 0
    if (s === 'observada') return 'tema_aprobado'
    if (s === 'desaprobada') return 'aprobada'
    if (s === 'archivada') return 'propuesta'
    return s
  })

  // ── Permisos ───────────────────────────────────────────────

  const esAdmin = computed(() => auth.user?.role === 'administrador')
  const esAsesor = computed(
    () => !!tesis.value && tesis.value.tutores.some((t) => t.id === auth.user?.id && t.rol === 'asesor'),
  )
  /** En estado «Defensa», con jurado completo y sin defensa programada. */
  const puedeProgramar = computed(
    () => !!tesis.value && tesis.value.estado === 'sustentacion' && tesis.value.jurado.length === 3 && !sustentaciones.value.length,
  )
  const puedeCambiarEstado = computed(() => {
    if (!tesis.value) return false
    if (esAdmin.value) return true
    return esAsesor.value && !ESTADOS_POST_JURADO.includes(tesis.value.estado)
  })

  // ── Cambio de estado ───────────────────────────────────────

  const estadoAbierto = ref(false)
  const nuevoEstado = ref<string | number | null>(null)
  const guardando = ref(false)

  const opcionesEstado = computed<SelectOption[]>(() =>
    (esAdmin.value ? (Object.keys(thesisStatusMeta) as EstadoTesis[]) : ESTADOS_ASESOR)
      .filter((s) => s !== tesis.value?.estado)
      .map((s) => ({ value: s, label: thesisStatusMeta[s].etiqueta })),
  )

  function abrirEstado() {
    nuevoEstado.value = null
    estadoAbierto.value = true
  }

  async function guardarCambios(body: Partial<Pick<TesisApiCompleta, 'estado' | 'titulo' | 'linea' | 'modalidad'>>, ok: string) {
    if (!tesis.value) return false
    guardando.value = true
    try {
      tesis.value = await actualizarTesis(tesis.value.id, body)
      historial.value = aLineaDeTiempo(await listarHistorialTesis(tesis.value.id, { limite: 100 }))
      toast.success(ok, { description: tesis.value.codigo, icon: 'check-circle' })
      return true
    } catch (e) {
      toast.error('No se pudo guardar', { description: apiErrorMessage(e) })
      return false
    } finally {
      guardando.value = false
    }
  }

  /** Dictamen del tema de una propuesta: coordinación la aprueba o la observa (con un motivo). */
  const dictaminando = ref<'aprobado' | 'observado' | null>(null)
  const comentarioTema = ref('')

  async function dictaminarTema(decision: 'aprobado' | 'observado') {
    if (!tesis.value) return
    if (decision === 'observado' && comentarioTema.value.trim().length < 3) {
      toast.error('Indica qué debe corregir el estudiante')
      return
    }
    dictaminando.value = decision
    try {
      tesis.value = await dictaminarTemaApi(tesis.value.id, decision, comentarioTema.value.trim())
      comentarioTema.value = ''
      historial.value = aLineaDeTiempo(await listarHistorialTesis(tesis.value.id, { limite: 100 }))
      toast.success(decision === 'aprobado' ? 'Tema aprobado' : 'Tema observado', { description: tesis.value.codigo, icon: 'check-circle' })
    } catch (e) {
      toast.error('No se pudo registrar el dictamen', { description: apiErrorMessage(e) })
    } finally {
      dictaminando.value = null
    }
  }

  async function confirmarEstado() {
    if (!nuevoEstado.value) return
    const status = nuevoEstado.value as EstadoTesis
    if (await guardarCambios({ estado: status }, `Estado cambiado a «${thesisStatusMeta[status].etiqueta}»`)) {
      estadoAbierto.value = false
    }
  }

  // ── Edición de datos (coordinación) ────────────────────────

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
    const actual = tesis.value.linea
    listarLineas({ activo: true })
      .then((ls) => {
        const nombres = ls.map((l) => l.nombre)
        // La línea actual se conserva aunque ya no esté activa en el catálogo.
        if (actual && !nombres.some((n) => n.toLowerCase() === actual.toLowerCase())) nombres.unshift(actual)
        opcionesLinea.value = nombres.map((n) => ({ value: n, label: n }))
      })
      .catch(() => (opcionesLinea.value = []))
    titulo.value = tesis.value.titulo
    linea.value = tesis.value.linea
    modalidad.value = tesis.value.modalidad
    edicionAbierta.value = true
  }

  async function confirmarEdicion() {
    if (!tituloValido.value || !lineaValida.value) return
    const ok = await guardarCambios(
      {
        titulo: String(titulo.value).trim(),
        linea: String(linea.value).trim(),
        modalidad: modalidad.value as ModalidadApi,
      },
      'Datos de la tesis actualizados',
    )
    if (ok) edicionAbierta.value = false
  }

  return {
    cargar,
    tesis,
    sustentaciones,
    historial,
    cargando,
    error,
    crumbs,
    origen,
    documentosTo,
    datos,
    pasos,
    pasoActual,
    esAdmin,
    puedeProgramar,
    puedeCambiarEstado,
    estadoAbierto,
    nuevoEstado,
    guardando,
    opcionesEstado,
    abrirEstado,
    dictaminando,
    comentarioTema,
    dictaminarTema,
    confirmarEstado,
    edicionAbierta,
    titulo,
    linea,
    modalidad,
    opcionesModalidad,
    tituloValido,
    lineaValida,
    opcionesLinea,
    abrirEdicion,
    confirmarEdicion,
    cargoLabel,
  }
}
