import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { isAxiosError } from 'axios'
import { api } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { aObservaciones, aTarea, type TareaApi } from '@/lib/tareas-api'
import { rangoAgenda, type AgendaItemApi } from '@/lib/agenda'
import type { InformeApi, TesisApiCompleta } from '@/lib/tesis-api'
import type { BadgeTone, IconName } from '@/ui'

export type TareaEstado = 'pendiente' | 'entregado' | 'observado' | 'aprobado'
export type EventoTipo = 'entrega' | 'reunion' | 'hito' | 'sustentacion'

export interface Tutor {
  id: string
  nombre: string
  cargo: string
  area: string
  email: string
}

export interface Observacion {
  id: string
  tareaId: string
  tutorId: string
  detalle: string
  at: string
  resuelta: boolean
}

export interface Entrega {
  id: string
  archivo: string
  comentario: string
  at: string
}

/** Archivo de ayuda que el creador de la tarea adjunta (guía, plantilla, imagen de ejemplo). */
export interface Material {
  id: string
  nombre: string
  tipo: 'documento' | 'imagen'
  /** Tamaño en bytes. */
  tamano: number
  /** Enlace de descarga o vista previa (en la demo, un objeto local o una imagen de ejemplo). */
  url?: string
}

export interface Tarea {
  id: string
  tutorId: string
  /** Entrega maestra del asesor de la que nace esta tarea. */
  maestraId?: string
  titulo: string
  descripcion: string
  /** Cuándo la publicó el tutor; ordena la lista (las más recientes arriba). */
  publicada?: string
  /** Fecha límite fijada por el tutor. */
  limite: string
  /** Documentos e imágenes de ayuda que subió el creador. */
  materiales?: Material[]
  estado: TareaEstado
  entregas: Entrega[]
}

export interface Evento {
  id: string
  titulo: string
  detalle: string
  at: string
  tipo: EventoTipo
  lugar?: string
}

export const tareaEstadoMeta: Record<TareaEstado, { label: string; tone: BadgeTone; icon: IconName }> = {
  pendiente: { label: 'Pendiente', tone: 'neutral', icon: 'clock' },
  entregado: { label: 'En revisión', tone: 'info', icon: 'send' },
  observado: { label: 'Con observaciones', tone: 'warning', icon: 'alert-triangle' },
  aprobado: { label: 'Aprobado', tone: 'success', icon: 'check-circle' },
}

export const eventoTipoMeta: Record<EventoTipo, { label: string; tone: BadgeTone; icon: IconName }> = {
  entrega: { label: 'Entrega', tone: 'accent', icon: 'upload' },
  reunion: { label: 'Reunión', tone: 'teal', icon: 'users' },
  hito: { label: 'Hito', tone: 'violet', icon: 'flag' },
  sustentacion: { label: 'Sustentación', tone: 'primary', icon: 'calendar-check' },
}

/** Imagen de ejemplo autocontenida (SVG) para la demo, sin depender de servicios externos. */
function ejemploImagen(texto: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560" viewBox="0 0 900 560"><rect width="900" height="560" fill="#EEF3F9"/><g fill="${color}" fill-opacity=".85"><rect x="250" y="110" width="190" height="150" rx="10"/><rect x="460" y="110" width="190" height="150" rx="10" fill-opacity=".35"/><rect x="250" y="280" width="190" height="150" rx="10" fill-opacity=".35"/><rect x="460" y="280" width="190" height="150" rx="10"/></g><text x="450" y="500" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#0B1F3A">${texto}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/** ISO desplazado en días respecto a ahora. */
function inDays(days: number, hour = 12, minute = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

/**
 * Datos simulados del universitario (sin backend). Los comparten el panel, la lista de tareas
 * y el panel de cada tutor, de modo que una entrega hecha en una vista se refleja en las demás.
 */
export const useEstudianteStore = defineStore('estudiante', () => {
  const periodo = '2026-II'

  const tutores = ref<Tutor[]>([
    {
      id: 't1',
      nombre: 'Mg. Carla Meneses Villar',
      cargo: 'Asesora principal',
      area: 'Ciencia de datos',
      email: 'carla.meneses@sistemas.edu.bo',
    },
    {
      id: 't2',
      nombre: 'Dr. Hernán Cáceres Loayza',
      cargo: 'Co-asesor',
      area: 'Aprendizaje automático',
      email: 'hernan.caceres@sistemas.edu.bo',
    },
    {
      id: 't3',
      nombre: 'Mg. Lucía Paredes Rojas',
      cargo: 'Metodóloga',
      area: 'Metodología de la investigación',
      email: 'lucia.paredes@sistemas.edu.bo',
    },
  ])

  const tareas = ref<Tarea[]>([
    {
      id: 'k1',
      tutorId: 't1',
      maestraId: 'm1',
      titulo: 'Informe final · versión 2',
      descripcion: 'Incluye la corrección de los capítulos III y IV con las métricas por clase.',
      publicada: inDays(-12, 9, 0),
      materiales: [
        { id: 'a1', nombre: 'Guía de redacción del informe.pdf', tipo: 'documento', tamano: 1_240_000 },
        { id: 'a2', nombre: 'Plantilla-informe-final.docx', tipo: 'documento', tamano: 86_000 },
        { id: 'a3', nombre: 'Ejemplo de matriz de confusión.png', tipo: 'imagen', tamano: 214_000, url: ejemploImagen('Matriz de confusión', '#2E6CA4') },
      ],
      limite: inDays(4, 23, 59),
      estado: 'observado',
      entregas: [
        { id: 'e1', archivo: 'informe-final-v2.pdf', comentario: 'Versión con la matriz de confusión.', at: inDays(-1, 10, 30) },
      ],
    },
    {
      id: 'k2',
      tutorId: 't1',
      maestraId: 'm2',
      titulo: 'Resumen ejecutivo',
      descripcion: 'Una página con problema, método y resultados principales.',
      publicada: inDays(-3, 9, 0),
      materiales: [{ id: 'a4', nombre: 'Formato de resumen ejecutivo.docx', tipo: 'documento', tamano: 54_000 }],
      limite: inDays(9, 23, 59),
      estado: 'pendiente',
      entregas: [],
    },
    {
      id: 'k3',
      tutorId: 't2',
      titulo: 'Comparativa de modelos',
      descripcion: 'Tabla con exactitud, precisión y recall de los tres modelos evaluados.',
      publicada: inDays(-8, 9, 0),
      materiales: [
        { id: 'a5', nombre: 'Métricas de referencia.pdf', tipo: 'documento', tamano: 420_000 },
        { id: 'a6', nombre: 'Esquema de la tabla comparativa.png', tipo: 'imagen', tamano: 168_000, url: ejemploImagen('Tabla comparativa', '#D43E52') },
      ],
      limite: inDays(2, 23, 59),
      estado: 'pendiente',
      entregas: [],
    },
    {
      id: 'k4',
      tutorId: 't2',
      titulo: 'Código y notebook reproducible',
      descripcion: 'Repositorio comprimido con instrucciones para reproducir los experimentos.',
      publicada: inDays(-20, 9, 0),
      materiales: [],
      limite: inDays(-6, 23, 59),
      estado: 'aprobado',
      entregas: [{ id: 'e2', archivo: 'notebook-experimentos.zip', comentario: '', at: inDays(-8, 16, 0) }],
    },
    {
      id: 'k5',
      tutorId: 't3',
      titulo: 'Matriz de consistencia',
      descripcion: 'Problema, objetivos, hipótesis y variables alineados.',
      publicada: inDays(-5, 9, 0),
      materiales: [{ id: 'a7', nombre: 'Ejemplo de matriz de consistencia.pdf', tipo: 'documento', tamano: 310_000 }],
      limite: inDays(6, 23, 59),
      estado: 'entregado',
      entregas: [{ id: 'e3', archivo: 'matriz-consistencia.docx', comentario: 'Ajustada con tu última sugerencia.', at: inDays(-2, 9, 15) }],
    },
  ])

  const observaciones = ref<Observacion[]>([
    {
      id: 'o1',
      tareaId: 'k1',
      tutorId: 't1',
      detalle: 'Falta justificar la validación cruzada frente a un simple hold-out (capítulo III).',
      at: inDays(-1, 11, 5),
      resuelta: false,
    },
    {
      id: 'o2',
      tareaId: 'k1',
      tutorId: 't1',
      detalle: 'La matriz de confusión no incluye precisión y recall de la clase minoritaria (capítulo IV).',
      at: inDays(-4, 16, 40),
      resuelta: false,
    },
    {
      id: 'o3',
      tareaId: 'k4',
      tutorId: 't2',
      detalle: 'Documenta las versiones de las librerías en un archivo requirements.',
      at: inDays(-7, 12, 0),
      resuelta: true,
    },
  ])

  const eventos = ref<Evento[]>([
    { id: 'v1', titulo: 'Reunión de seguimiento', detalle: 'Con Mg. Carla Meneses', at: inDays(1, 10, 0), tipo: 'reunion', lugar: 'Oficina de asesoría' },
    { id: 'v2', titulo: 'Entrega: Comparativa de modelos', detalle: 'Dr. Hernán Cáceres', at: inDays(2, 23, 59), tipo: 'entrega' },
    { id: 'v3', titulo: 'Entrega: Informe final · versión 2', detalle: 'Mg. Carla Meneses', at: inDays(4, 23, 59), tipo: 'entrega' },
    { id: 'v4', titulo: 'Revisión metodológica', detalle: 'Con Mg. Lucía Paredes', at: inDays(7, 15, 30), tipo: 'reunion', lugar: 'Aula virtual' },
    { id: 'v5', titulo: 'Cierre de informe final', detalle: 'Hito del periodo 2026-II', at: inDays(14, 23, 59), tipo: 'hito' },
    { id: 'v6', titulo: 'Designación de jurado', detalle: 'Hito del periodo 2026-II', at: inDays(21, 12, 0), tipo: 'hito' },
  ])

  /** Mi tesis (con tutores, jurado y última versión del informe). `null` si aún no tengo una registrada. */
  const tesis = ref<TesisApiCompleta | null>({
    id: 'demo-tesis',
    code: 'EXP-2026-0042',
    title: 'Modelo predictivo de deserción estudiantil con aprendizaje automático',
    line: 'Ciencia de datos',
    modality: 'tesis',
    status: 'en_desarrollo',
    period: periodo,
    createdAt: inDays(-120),
    updatedAt: inDays(-3),
    report: null,
    student: { id: 'demo-estudiante', name: 'Diego Mamani Peralta', email: 'diego.mamani@sistemas.edu.bo', studentCode: '2019-45088' },
    tutors: [],
    jury: [],
  })

  /** Versiones del informe final, de la más reciente a la más antigua. */
  const informes = ref<InformeApi[]>([])

  // Con backend no se muestra nada simulado: todo se carga de la API al iniciar sesión.
  if (backendEnabled) {
    tutores.value = []
    tareas.value = []
    observaciones.value = []
    eventos.value = []
    tesis.value = null
  }

  const cargando = ref(false)
  const errorCarga = ref('')

  // ── Lecturas derivadas ───────────────────────────────────────

  const tutorPorId = (id: string) => tutores.value.find((t) => t.id === id)
  const tareaPorId = (id: string) => tareas.value.find((t) => t.id === id)
  const tareasDeTutor = (tutorId: string) => tareas.value.filter((t) => t.tutorId === tutorId)
  const observacionesDeTutor = (tutorId: string) =>
    observaciones.value.filter((o) => o.tutorId === tutorId)

  const porLimite = (a: Tarea, b: Tarea) => new Date(a.limite).getTime() - new Date(b.limite).getTime()

  /** Lo que el estudiante aún debe entregar o corregir, lo más urgente primero. */
  const pendientes = computed(() =>
    tareas.value.filter((t) => t.estado === 'pendiente' || t.estado === 'observado').sort(porLimite),
  )

  const entregadas = computed(() =>
    tareas.value.filter((t) => t.estado === 'entregado' || t.estado === 'aprobado'),
  )

  const observacionesAbiertas = computed(() => observaciones.value.filter((o) => !o.resuelta))

  const proximosEventos = computed(() =>
    eventos.value
      .filter((e) => new Date(e.at).getTime() >= Date.now())
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
  )

  const avance = computed(() =>
    tareas.value.length
      ? Math.round((tareas.value.filter((t) => t.estado === 'aprobado').length / tareas.value.length) * 100)
      : 0,
  )

  // ── Carga desde la API ───────────────────────────────────────

  const cargoTutor: Record<string, string> = {
    asesor: 'Asesor principal',
    coasesor: 'Co-asesor',
    metodologo: 'Metodólogo',
  }

  /**
   * Tutores: los asignados a mi tesis (con cargo, área y correo) y, por si acaso, los docentes
   * que me crearon tareas sin ser tutores formales.
   */
  function armarTutores(origen: TareaApi[]) {
    const vistos = new Map<string, Tutor>()
    for (const t of tesis.value?.tutors ?? []) {
      vistos.set(t.id, { id: t.id, nombre: t.name, cargo: cargoTutor[t.role] ?? 'Tutor', area: t.area ?? '', email: t.email })
    }
    for (const t of origen) {
      if (!vistos.has(t.tutor.id)) {
        vistos.set(t.tutor.id, { id: t.tutor.id, nombre: t.tutor.name, cargo: 'Tutor', area: '', email: '' })
      }
    }
    tutores.value = [...vistos.values()]
  }

  /** Mi cronograma: reuniones, hitos, vencimientos de mis tareas y mi sustentación. */
  async function cargarAgenda() {
    if (!backendEnabled) return
    try {
      const { data } = await api.get<{ data: AgendaItemApi[] }>('/schedule', { params: rangoAgenda() })
      eventos.value = data.data.map<Evento>((i) => ({
        id: `${i.ref.type}-${i.id}`,
        titulo: i.title,
        detalle: i.detail,
        at: i.startsAt,
        tipo: i.kind,
        lugar: i.location ?? undefined,
      }))
    } catch {
      /* el panel sigue funcionando sin cronograma */
    }
  }

  /** Reemplaza una tarea (y sus observaciones) con lo que devuelve el detalle de la API. */
  function aplicarDetalle(detalle: TareaApi) {
    const nueva = aTarea(detalle)
    const i = tareas.value.findIndex((t) => t.id === nueva.id)
    if (i >= 0) {
      // Conserva las vistas previas ya descargadas de las imágenes.
      const urls = new Map((tareas.value[i].materiales ?? []).map((m) => [m.id, m.url]))
      nueva.materiales = (nueva.materiales ?? []).map((m) => ({ ...m, url: urls.get(m.id) }))
      tareas.value[i] = nueva
    } else {
      tareas.value.push(nueva)
    }
    observaciones.value = [
      ...observaciones.value.filter((o) => o.tareaId !== nueva.id),
      ...aObservaciones(detalle),
    ]
  }

  async function cargarTarea(id: string) {
    if (!backendEnabled) return
    const { data } = await api.get<TareaApi>(`/tasks/${id}`)
    aplicarDetalle(data)
  }

  let tareasApi: TareaApi[] = []

  async function cargarTareas() {
    if (!backendEnabled) return
    cargando.value = true
    errorCarga.value = ''
    try {
      const { data } = await api.get<{ data: TareaApi[] }>('/tasks', { params: { limit: 100 } })
      tareas.value = data.data.map(aTarea)
      observaciones.value = []
      tareasApi = data.data
      armarTutores(data.data)
      // El listado solo trae cuántas observaciones hay: se piden las de las tareas que las tienen.
      await Promise.all(data.data.filter((t) => t.openObservations > 0).map((t) => cargarTarea(t.id)))
    } catch {
      errorCarga.value = 'No pudimos cargar tus tareas. Inténtalo de nuevo.'
    } finally {
      cargando.value = false
    }
  }

  // ── Tesis e informe final ────────────────────────────────────

  const cargandoTesis = ref(false)
  const errorTesis = ref('')

  /** Mi tesis y las versiones de su informe final. */
  async function cargarTesis() {
    if (!backendEnabled) return
    cargandoTesis.value = true
    errorTesis.value = ''
    try {
      const { data } = await api.get<TesisApiCompleta>('/theses/mine')
      tesis.value = data
      armarTutores(tareasApi)
      informes.value = (await api.get<InformeApi[]>(`/theses/${data.id}/report`)).data
    } catch (error) {
      tesis.value = null
      informes.value = []
      // 404: el estudiante aún no tiene tesis registrada; no es un error de carga.
      if (!isAxiosError(error) || error.response?.status !== 404) {
        errorTesis.value = 'No pudimos cargar tu tesis. Inténtalo de nuevo.'
      }
    } finally {
      cargandoTesis.value = false
    }
  }

  /** Sube una nueva versión del informe final. */
  async function subirInforme(archivo: File, comentario: string) {
    if (!tesis.value) return
    if (!backendEnabled) {
      const version = (informes.value[0]?.version ?? 0) + 1
      const nuevo: InformeApi = {
        id: `inf-${Date.now()}`,
        version,
        originalName: archivo.name,
        mimeType: archivo.type,
        sizeBytes: archivo.size,
        comment: comentario,
        submittedAt: new Date().toISOString(),
      }
      informes.value = [nuevo, ...informes.value]
      tesis.value.report = { id: nuevo.id, version, originalName: nuevo.originalName, submittedAt: nuevo.submittedAt }
      return
    }
    const form = new FormData()
    form.append('file', archivo)
    if (comentario) form.append('comment', comentario)
    await api.post(`/theses/${tesis.value.id}/report`, form)
    await cargarTesis()
  }

  /** Descarga (con el token) una versión del informe final. */
  async function descargarInforme(informeId: string): Promise<Blob> {
    const { data } = await api.get<Blob>(`/theses/${tesis.value!.id}/report/${informeId}/file`, {
      responseType: 'blob',
    })
    return data
  }

  /** Vacía lo cargado (al cerrar sesión, para que no lo vea la siguiente persona). */
  function reiniciar() {
    if (!backendEnabled) return
    tutores.value = []
    tareas.value = []
    observaciones.value = []
    eventos.value = []
    tesis.value = null
    informes.value = []
    tareasApi = []
  }

  /** Descarga (con el token) un archivo de ayuda de la tarea. */
  async function descargarMaterial(tareaId: string, material: Material): Promise<Blob> {
    const { data } = await api.get<Blob>(`/tasks/${tareaId}/materials/${material.id}/file`, {
      responseType: 'blob',
    })
    return data
  }

  /** Baja las imágenes de ayuda para mostrarlas como vista previa (un `<img>` no envía el token). */
  async function cargarVistasPrevias(tareaId: string) {
    const tarea = tareaPorId(tareaId)
    if (!backendEnabled || !tarea) return
    await Promise.all(
      (tarea.materiales ?? [])
        .filter((m) => m.tipo === 'imagen' && !m.url)
        .map(async (m) => {
          try {
            m.url = URL.createObjectURL(await descargarMaterial(tareaId, m))
          } catch {
            /* sin vista previa: se muestra el icono */
          }
        }),
    )
  }

  // ── Acciones ─────────────────────────────────────────────────

  function entregar(tareaId: string, archivo: string, comentario: string) {
    const tarea = tareaPorId(tareaId)
    if (!tarea) return
    tarea.entregas.push({ id: `e-${Date.now()}`, archivo, comentario, at: new Date().toISOString() })
    tarea.estado = 'entregado'
  }

  /** Sube la entrega: a la API si hay backend; si no, la registra en los datos simulados. */
  async function entregarArchivo(tareaId: string, archivo: File, comentario: string) {
    if (!backendEnabled) {
      entregar(tareaId, archivo.name, comentario)
      return
    }
    const form = new FormData()
    form.append('file', archivo)
    if (comentario) form.append('comment', comentario)
    await api.post(`/tasks/${tareaId}/submissions`, form)
    await cargarTarea(tareaId)
  }

  async function resolverObservacion(id: string) {
    if (backendEnabled) await api.post(`/observations/${id}/resolve`)
    const obs = observaciones.value.find((o) => o.id === id)
    if (obs) obs.resuelta = true
  }

  return {
    periodo,
    tutores,
    tareas,
    observaciones,
    eventos,
    tutorPorId,
    tareaPorId,
    tareasDeTutor,
    observacionesDeTutor,
    pendientes,
    entregadas,
    observacionesAbiertas,
    proximosEventos,
    avance,
    cargando,
    errorCarga,
    cargarTareas,
    tesis,
    informes,
    cargandoTesis,
    errorTesis,
    cargarTesis,
    cargarAgenda,
    subirInforme,
    descargarInforme,
    cargarTarea,
    cargarVistasPrevias,
    descargarMaterial,
    reiniciar,
    entregar,
    entregarArchivo,
    resolverObservacion,
  }
})
