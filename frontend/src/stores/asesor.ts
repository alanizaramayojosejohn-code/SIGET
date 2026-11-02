import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useEstudianteStore, type Observacion, type Tarea } from '@/stores/estudiante'
import type { ThesisStatus } from '@/ui'

/** El asesor de las cuentas simuladas es Mg. Carla Meneses (tutor «t1» del estudiante). */
export const ASESOR_TUTOR_ID = 't1'
/** Diego Mamani: sus datos viven en el store del estudiante, así ambos roles ven lo mismo. */
export const ESTUDIANTE_VINCULADO = 'e1'

export interface Estudiante {
  id: string
  nombre: string
  codigo: string
  tesis: string
  etapa: ThesisStatus
}

/** Entrega que el asesor crea y asigna a uno o varios estudiantes. */
export interface Maestra {
  id: string
  titulo: string
  descripcion: string
  limite: string
  estudianteIds: string[]
}

/** Tarea concreta de un estudiante (una entrega maestra por estudiante). */
export interface Asignacion {
  estudianteId: string
  tarea: Tarea
}

export interface EventoAsesor {
  id: string
  titulo: string
  detalle: string
  at: string
  tipo: 'entrega' | 'reunion' | 'hito'
}


function inDays(days: number, hour = 12, minute = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

type TareaLocal = Tarea & { estudianteId: string }

export const useAsesorStore = defineStore('asesor', () => {
  const est = useEstudianteStore()

  const estudiantes = ref<Estudiante[]>([
    {
      id: ESTUDIANTE_VINCULADO,
      nombre: 'Diego Mamani Peralta',
      codigo: '2019-45088',
      tesis: 'Modelo predictivo de deserción universitaria mediante aprendizaje supervisado',
      etapa: 'en_revision',
    },
    {
      id: 'e2',
      nombre: 'Sebastián Rojas Inquilla',
      codigo: '2019-45120',
      tesis: 'Clasificación de incidencias de mesa de ayuda con procesamiento de lenguaje natural',
      etapa: 'en_desarrollo',
    },
    {
      id: 'e3',
      nombre: 'Mariana Huanca Ccama',
      codigo: '2018-44873',
      tesis: 'Arquitectura de microservicios para la interoperabilidad de sistemas académicos',
      etapa: 'en_desarrollo',
    },
    {
      id: 'e4',
      nombre: 'Jhonatan Arapa Yupanqui',
      codigo: '2019-45301',
      tesis: 'Tablero analítico para el seguimiento de indicadores de titulación',
      etapa: 'tema_aprobado',
    },
    {
      id: 'e5',
      nombre: 'Noelia Quispe Huanca',
      codigo: '2020-46017',
      tesis: 'Plataforma de becas y bienestar estudiantil con firma digital',
      etapa: 'propuesta',
    },
  ])

  const maestras = ref<Maestra[]>([
    {
      id: 'm1',
      titulo: 'Informe final · versión 2',
      descripcion: 'Incluye la corrección de los capítulos III y IV con las métricas por clase.',
      limite: inDays(4, 23, 59),
      estudianteIds: ['e1', 'e2'],
    },
    {
      id: 'm2',
      titulo: 'Resumen ejecutivo',
      descripcion: 'Una página con problema, método y resultados principales.',
      limite: inDays(9, 23, 59),
      estudianteIds: ['e1'],
    },
    {
      id: 'm3',
      titulo: 'Capítulo I · Marco teórico',
      descripcion: 'Antecedentes, bases teóricas y definición de términos.',
      limite: inDays(5, 23, 59),
      estudianteIds: ['e2', 'e3', 'e4'],
    },
    {
      id: 'm4',
      titulo: 'Plan de tesis',
      descripcion: 'Problema, objetivos, justificación y cronograma tentativo.',
      limite: inDays(-2, 23, 59),
      estudianteIds: ['e4', 'e5'],
    },
  ])

  /** Tareas de los demás estudiantes; las de Diego se leen del store del estudiante. */
  const tareasLocales = ref<TareaLocal[]>([
    {
      id: 'l1', estudianteId: 'e2', maestraId: 'm1', tutorId: ASESOR_TUTOR_ID,
      titulo: 'Informe final · versión 2', descripcion: '', limite: inDays(4, 23, 59), estado: 'entregado',
      entregas: [{ id: 'le1', archivo: 'informe-rojas-v2.pdf', comentario: 'Incluye los ajustes del capítulo II.', at: inDays(-1, 9, 40) }],
    },
    {
      id: 'l2', estudianteId: 'e2', maestraId: 'm3', tutorId: ASESOR_TUTOR_ID,
      titulo: 'Capítulo I · Marco teórico', descripcion: '', limite: inDays(5, 23, 59), estado: 'aprobado',
      entregas: [{ id: 'le2', archivo: 'capitulo1-rojas.docx', comentario: '', at: inDays(-6, 18, 0) }],
    },
    {
      id: 'l3', estudianteId: 'e3', maestraId: 'm3', tutorId: ASESOR_TUTOR_ID,
      titulo: 'Capítulo I · Marco teórico', descripcion: '', limite: inDays(5, 23, 59), estado: 'entregado',
      entregas: [{ id: 'le3', archivo: 'marco-teorico-huanca.pdf', comentario: 'Pendiente revisar las citas.', at: inDays(-2, 20, 10) }],
    },
    {
      id: 'l4', estudianteId: 'e4', maestraId: 'm3', tutorId: ASESOR_TUTOR_ID,
      titulo: 'Capítulo I · Marco teórico', descripcion: '', limite: inDays(5, 23, 59), estado: 'pendiente', entregas: [],
    },
    {
      id: 'l5', estudianteId: 'e4', maestraId: 'm4', tutorId: ASESOR_TUTOR_ID,
      titulo: 'Plan de tesis', descripcion: '', limite: inDays(-2, 23, 59), estado: 'pendiente', entregas: [],
    },
    {
      id: 'l6', estudianteId: 'e5', maestraId: 'm4', tutorId: ASESOR_TUTOR_ID,
      titulo: 'Plan de tesis', descripcion: '', limite: inDays(-2, 23, 59), estado: 'observado',
      entregas: [{ id: 'le4', archivo: 'plan-tesis-quispe.docx', comentario: '', at: inDays(-5, 11, 0) }],
    },
  ])

  const observacionesLocales = ref<Observacion[]>([
    {
      id: 'lo1', tareaId: 'l6', tutorId: ASESOR_TUTOR_ID,
      detalle: 'Los objetivos específicos no son medibles; reformúlalos con verbos de acción.',
      at: inDays(-3, 15, 20), resuelta: false,
    },
  ])

  const eventosFijos = ref<EventoAsesor[]>([
    { id: 'ev1', titulo: 'Reunión con Diego Mamani', detalle: 'Seguimiento del informe final', at: inDays(1, 10, 0), tipo: 'reunion' },
    { id: 'ev2', titulo: 'Reunión con Mariana Huanca', detalle: 'Revisión del marco teórico', at: inDays(3, 16, 0), tipo: 'reunion' },
    { id: 'ev3', titulo: 'Cierre de informes finales', detalle: 'Hito del periodo 2026-II', at: inDays(14, 23, 59), tipo: 'hito' },
  ])

  // ── Lecturas derivadas ───────────────────────────────────────

  const estudiantePorId = (id: string) => estudiantes.value.find((e) => e.id === id)

  const asignaciones = computed<Asignacion[]>(() => [
    ...est.tareas
      .filter((t) => t.tutorId === ASESOR_TUTOR_ID)
      .map((tarea) => ({ estudianteId: ESTUDIANTE_VINCULADO, tarea })),
    ...tareasLocales.value.map((tarea) => ({ estudianteId: tarea.estudianteId, tarea })),
  ])

  const asignacionesDe = (estudianteId: string) =>
    asignaciones.value.filter((a) => a.estudianteId === estudianteId)

  const ultimaEntrega = (t: Tarea) => t.entregas[t.entregas.length - 1]

  /** Entregas esperando revisión, la más antigua primero. */
  const porRevisar = computed(() =>
    asignaciones.value
      .filter((a) => a.tarea.estado === 'entregado' && ultimaEntrega(a.tarea))
      .sort((a, b) => new Date(ultimaEntrega(a.tarea).at).getTime() - new Date(ultimaEntrega(b.tarea).at).getTime()),
  )

  /** Tareas vencidas que el estudiante aún no entrega. */
  const vencidas = computed(() =>
    asignaciones.value.filter(
      (a) => (a.tarea.estado === 'pendiente' || a.tarea.estado === 'observado') && new Date(a.tarea.limite).getTime() < Date.now(),
    ),
  )

  const observacionesDe = (estudianteId: string): Observacion[] => {
    const ids = new Set(asignacionesDe(estudianteId).map((a) => a.tarea.id))
    return [...est.observaciones, ...observacionesLocales.value]
      .filter((o) => ids.has(o.tareaId))
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  }

  const avanceDe = (estudianteId: string) => {
    const lista = asignacionesDe(estudianteId)
    return lista.length ? Math.round((lista.filter((a) => a.tarea.estado === 'aprobado').length / lista.length) * 100) : 0
  }

  const porRevisarDe = (estudianteId: string) => porRevisar.value.filter((a) => a.estudianteId === estudianteId).length

  const proximosEventos = computed(() =>
    [
      ...eventosFijos.value,
      ...maestras.value.map<EventoAsesor>((m) => ({
        id: `em-${m.id}`,
        titulo: `Vence: ${m.titulo}`,
        detalle: `${m.estudianteIds.length} estudiante${m.estudianteIds.length === 1 ? '' : 's'}`,
        at: m.limite,
        tipo: 'entrega',
      })),
    ]
      .filter((e) => new Date(e.at).getTime() >= Date.now())
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
  )

  // ── Entregas del asesor (crear · editar · eliminar) ──────────

  type DatosMaestra = Omit<Maestra, 'id'>

  function instanciar(m: Maestra, estudianteId: string) {
    const tarea: Tarea = {
      id: `${estudianteId}-${m.id}`,
      tutorId: ASESOR_TUTOR_ID,
      maestraId: m.id,
      titulo: m.titulo,
      descripcion: m.descripcion,
      limite: m.limite,
      estado: 'pendiente',
      entregas: [],
    }
    if (estudianteId === ESTUDIANTE_VINCULADO) {
      est.tareas.push(tarea)
      est.eventos.push({
        id: `ev-${tarea.id}`,
        titulo: `Entrega: ${m.titulo}`,
        detalle: 'Mg. Carla Meneses',
        at: m.limite,
        tipo: 'entrega',
      })
    } else {
      tareasLocales.value.push({ ...tarea, estudianteId })
    }
  }

  function quitarInstancia(maestraId: string, estudianteId: string) {
    if (estudianteId === ESTUDIANTE_VINCULADO) {
      const t = est.tareas.find((x) => x.maestraId === maestraId)
      est.tareas = est.tareas.filter((x) => x.maestraId !== maestraId)
      if (t) est.eventos = est.eventos.filter((e) => e.id !== `ev-${t.id}`)
    } else {
      tareasLocales.value = tareasLocales.value.filter(
        (x) => !(x.maestraId === maestraId && x.estudianteId === estudianteId),
      )
    }
  }

  function crearMaestra(datos: DatosMaestra) {
    const m: Maestra = { ...datos, id: `m-${Date.now()}` }
    maestras.value.unshift(m)
    m.estudianteIds.forEach((id) => instanciar(m, id))
    return m
  }

  function editarMaestra(id: string, datos: DatosMaestra) {
    const m = maestras.value.find((x) => x.id === id)
    if (!m) return
    const anteriores = m.estudianteIds
    Object.assign(m, datos)

    anteriores.filter((e) => !datos.estudianteIds.includes(e)).forEach((e) => quitarInstancia(id, e))
    datos.estudianteIds.filter((e) => !anteriores.includes(e)).forEach((e) => instanciar(m, e))

    // Las tareas que se conservan reciben los nuevos datos.
    for (const { tarea } of asignaciones.value.filter((a) => a.tarea.maestraId === id)) {
      tarea.titulo = datos.titulo
      tarea.descripcion = datos.descripcion
      tarea.limite = datos.limite
    }
    const evento = est.eventos.find((e) => e.id === `ev-${ESTUDIANTE_VINCULADO}-${id}`)
    if (evento) {
      evento.titulo = `Entrega: ${datos.titulo}`
      evento.at = datos.limite
    }
  }

  function eliminarMaestra(id: string) {
    const m = maestras.value.find((x) => x.id === id)
    if (!m) return
    m.estudianteIds.forEach((e) => quitarInstancia(id, e))
    maestras.value = maestras.value.filter((x) => x.id !== id)
  }

  /** Cuántos estudiantes ya entregaron esta entrega maestra. */
  function entregadosDe(id: string) {
    return asignaciones.value.filter((a) => a.tarea.maestraId === id && a.tarea.entregas.length > 0).length
  }

  // ── Revisión de entregas ─────────────────────────────────────

  function aprobar(a: Asignacion) {
    a.tarea.estado = 'aprobado'
  }

  function observar(a: Asignacion, detalle: string) {
    a.tarea.estado = 'observado'
    const obs: Observacion = {
      id: `o-${Date.now()}`,
      tareaId: a.tarea.id,
      tutorId: ASESOR_TUTOR_ID,
      detalle,
      at: new Date().toISOString(),
      resuelta: false,
    }
    if (a.estudianteId === ESTUDIANTE_VINCULADO) est.observaciones.unshift(obs)
    else observacionesLocales.value.unshift(obs)
  }

  /** Entregas ya revisadas (aprobadas u observadas), la más reciente primero. */
  const revisadas = computed(() =>
    asignaciones.value
      .filter((a) => (a.tarea.estado === 'aprobado' || a.tarea.estado === 'observado') && a.tarea.entregas.length)
      .sort((a, b) => new Date(ultimaEntrega(b.tarea).at).getTime() - new Date(ultimaEntrega(a.tarea).at).getTime()),
  )

  return {
    estudiantes,
    maestras,
    tareasLocales,
    observacionesLocales,
    estudiantePorId,
    asignaciones,
    asignacionesDe,
    ultimaEntrega,
    porRevisar,
    vencidas,
    observacionesDe,
    avanceDe,
    porRevisarDe,
    proximosEventos,
    crearMaestra,
    editarMaestra,
    eliminarMaestra,
    entregadosDe,
    aprobar,
    observar,
    revisadas,
  }
})
