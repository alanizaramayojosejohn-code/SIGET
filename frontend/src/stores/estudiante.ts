import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { BadgeTone, IconName } from '@/ui'

export type TareaEstado = 'pendiente' | 'entregado' | 'observado' | 'aprobado'
export type EventoTipo = 'entrega' | 'reunion' | 'hito'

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

export interface Tarea {
  id: string
  tutorId: string
  /** Entrega maestra del asesor de la que nace esta tarea. */
  maestraId?: string
  titulo: string
  descripcion: string
  /** Fecha límite fijada por el tutor. */
  limite: string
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
      email: 'carla.meneses@siget.edu.pe',
    },
    {
      id: 't2',
      nombre: 'Dr. Hernán Cáceres Loayza',
      cargo: 'Co-asesor',
      area: 'Aprendizaje automático',
      email: 'hernan.caceres@siget.edu.pe',
    },
    {
      id: 't3',
      nombre: 'Mg. Lucía Paredes Rojas',
      cargo: 'Metodóloga',
      area: 'Metodología de la investigación',
      email: 'lucia.paredes@siget.edu.pe',
    },
  ])

  const tareas = ref<Tarea[]>([
    {
      id: 'k1',
      tutorId: 't1',
      maestraId: 'm1',
      titulo: 'Informe final · versión 2',
      descripcion: 'Incluye la corrección de los capítulos III y IV con las métricas por clase.',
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
      limite: inDays(9, 23, 59),
      estado: 'pendiente',
      entregas: [],
    },
    {
      id: 'k3',
      tutorId: 't2',
      titulo: 'Comparativa de modelos',
      descripcion: 'Tabla con exactitud, precisión y recall de los tres modelos evaluados.',
      limite: inDays(2, 23, 59),
      estado: 'pendiente',
      entregas: [],
    },
    {
      id: 'k4',
      tutorId: 't2',
      titulo: 'Código y notebook reproducible',
      descripcion: 'Repositorio comprimido con instrucciones para reproducir los experimentos.',
      limite: inDays(-6, 23, 59),
      estado: 'aprobado',
      entregas: [{ id: 'e2', archivo: 'notebook-experimentos.zip', comentario: '', at: inDays(-8, 16, 0) }],
    },
    {
      id: 'k5',
      tutorId: 't3',
      titulo: 'Matriz de consistencia',
      descripcion: 'Problema, objetivos, hipótesis y variables alineados.',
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

  // ── Acciones ─────────────────────────────────────────────────

  function entregar(tareaId: string, archivo: string, comentario: string) {
    const tarea = tareaPorId(tareaId)
    if (!tarea) return
    tarea.entregas.push({ id: `e-${Date.now()}`, archivo, comentario, at: new Date().toISOString() })
    tarea.estado = 'entregado'
  }

  function resolverObservacion(id: string) {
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
    entregar,
    resolverObservacion,
  }
})
