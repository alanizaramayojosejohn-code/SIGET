import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { asesorDe, type TesisApiCompleta } from '@/lib/tesis-api'
import { useEstudianteStore } from '@/stores/estudiante'
import { useToast, type BadgeTone, type IconName } from '@/ui'

/** Jurado de las cuentas simuladas: Dr. Raúl Ticona Flores. */
export const JURADO_NOMBRE = 'Dr. Raúl Ticona Flores'
/** Tesis de Diego Mamani: se enlaza con el store del estudiante. */
export const TESIS_VINCULADA = 'jt1'

export type Dictamen = 'aprobado' | 'observado' | 'desaprobado'
export type EvalEstado = 'pendiente' | 'en_evaluacion' | 'dictaminada'

export interface Criterio {
  id: string
  nombre: string
  /** Peso porcentual en la nota final (suman 100). */
  peso: number
}

export interface TesisAsignada {
  id: string
  codigo: string
  titulo: string
  estudiante: string
  asesor: string
  informe: { archivo: string; version: number; at: string }
  /** Id del informe en la API (para descargarlo); null en el modo demostración o sin informe. */
  informeId?: string | null
}

export interface ObservacionJurado {
  id: string
  detalle: string
  at: string
}

export interface Evaluacion {
  /** Nota 0–20 por criterio; null si aún no se califica. */
  notas: Record<string, number | null>
  observaciones: ObservacionJurado[]
  dictamen: Dictamen | null
  /** false cuando ya no se puede modificar (sin informe, fuera de la etapa de jurado o ya dictaminada). */
  editable?: boolean
}

/** Mi evaluación tal como la devuelve `GET /theses/:id/evaluation` y las acciones sobre ella. */
interface EvaluacionApi {
  report: { id: string; version: number; originalName: string } | null
  editable: boolean
  scores: Record<string, number>
  verdict: Dictamen | null
  observations: { id: string; detail: string; createdAt: string }[]
}

/** Elemento de `GET /evaluations/mine`. */
interface MiTesisApi {
  thesis: { id: string; code: string; title: string; student: { name: string } }
  report: { id: string; version: number; originalName: string } | null
}

/** Sustentación tal como la devuelve `GET /defenses`. */
interface SustentacionApi {
  id: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  status: 'programada' | 'realizada'
  thesis: { id: string }
  jury: { id: string; name: string; role: string }[]
  acta: {
    closed: boolean
    myScore?: number | null
    scores?: { jurorId: string; name: string; score: number | null }[]
  }
}

export interface Sustentacion {
  id: string
  tesisId: string
  at: string
  lugar: string
  modo: 'presencial' | 'virtual'
  /** Otros miembros del jurado (yo siempre participo). */
  colegas: string[]
  estado: 'programada' | 'realizada'
  /** Nota que cada miembro puso en el acta; `yo` es la mía. */
  acta: { yo: number | null; otros: Record<string, number> }
  cerrada: boolean
  /** Soy el presidente del jurado: puedo dar la sustentación por realizada. */
  presidente?: boolean
}

export const criterios: Criterio[] = [
  { id: 'c1', nombre: 'Planteamiento del problema', peso: 20 },
  { id: 'c2', nombre: 'Marco teórico', peso: 20 },
  { id: 'c3', nombre: 'Metodología', peso: 25 },
  { id: 'c4', nombre: 'Resultados y discusión', peso: 25 },
  { id: 'c5', nombre: 'Redacción y formato', peso: 10 },
]

export const dictamenMeta: Record<Dictamen, { label: string; tone: BadgeTone; icon: IconName }> = {
  aprobado: { label: 'Aprobado', tone: 'success', icon: 'check-circle' },
  observado: { label: 'Observado', tone: 'warning', icon: 'alert-triangle' },
  desaprobado: { label: 'Desaprobado', tone: 'danger', icon: 'x-circle' },
}

export const evalEstadoMeta: Record<EvalEstado, { label: string; tone: BadgeTone; icon: IconName }> = {
  pendiente: { label: 'Por evaluar', tone: 'neutral', icon: 'clock' },
  en_evaluacion: { label: 'En evaluación', tone: 'info', icon: 'pencil' },
  dictaminada: { label: 'Dictaminada', tone: 'success', icon: 'check-circle' },
}

function inDays(days: number, hour = 12, minute = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

export const useJuradoStore = defineStore('jurado', () => {
  const est = useEstudianteStore()
  const toast = useToast()

  /** Nombre del jurado con sesión (en el modo demostración, el de la cuenta simulada). */
  const yoNombre = ref(JURADO_NOMBRE)
  const yoId = ref('')
  const cargando = ref(false)
  const errorCarga = ref('')

  const tesis = ref<TesisAsignada[]>([
    {
      id: TESIS_VINCULADA,
      codigo: 'EXP-2026-0191',
      titulo: 'Modelo predictivo de deserción universitaria mediante aprendizaje supervisado',
      estudiante: 'Diego Mamani Peralta',
      asesor: 'Mg. Carla Meneses Villar',
      informe: { archivo: 'informe-final-v2.pdf', version: 2, at: inDays(-1, 10, 30) },
    },
    {
      id: 'jt2',
      codigo: 'EXP-2026-0188',
      titulo: 'Arquitectura de microservicios para la interoperabilidad de los sistemas académicos',
      estudiante: 'Mariana Huanca Ccama',
      asesor: 'Dr. Edwin Quispe Mamani',
      informe: { archivo: 'informe-huanca-v1.pdf', version: 1, at: inDays(-5, 17, 0) },
    },
    {
      id: 'jt3',
      codigo: 'EXP-2026-0184',
      titulo: 'Optimización de consultas SQL en sistemas académicos de alta concurrencia',
      estudiante: 'Jorge Luna Apaza',
      asesor: 'Dr. Raúl Ticona Flores',
      informe: { archivo: 'informe-luna-v3.pdf', version: 3, at: inDays(-18, 12, 0) },
    },
    {
      id: 'jt4',
      codigo: 'EXP-2026-0171',
      titulo: 'Segmentación de estudiantes por desempeño académico con agrupamiento difuso',
      estudiante: 'Melisa Gutiérrez Pacho',
      asesor: 'Dr. Hernán Cáceres Loayza',
      informe: { archivo: 'informe-gutierrez-v2.pdf', version: 2, at: inDays(-50, 9, 0) },
    },
    {
      id: 'jt5',
      codigo: 'EXP-2026-0176',
      titulo: 'Tablero analítico para el seguimiento de indicadores de titulación',
      estudiante: 'Jhonatan Arapa Yupanqui',
      asesor: 'Mg. Carla Meneses Villar',
      informe: { archivo: 'informe-arapa-v2.pdf', version: 2, at: inDays(-70, 9, 0) },
    },
  ])

  const vacia = (): Evaluacion => ({
    notas: Object.fromEntries(criterios.map((c) => [c.id, null])),
    observaciones: [],
    dictamen: null,
  })

  const llena = (notas: number[], dictamen: Dictamen): Evaluacion => ({
    notas: Object.fromEntries(criterios.map((c, i) => [c.id, notas[i]])),
    observaciones: [],
    dictamen,
  })

  const evaluaciones = ref<Record<string, Evaluacion>>({
    jt1: vacia(),
    jt2: {
      notas: { c1: 15, c2: 14, c3: null, c4: null, c5: null },
      observaciones: [
        { id: 'jo1', detalle: 'El objetivo general no se relaciona con la hipótesis planteada.', at: inDays(-1, 18, 0) },
      ],
      dictamen: null,
    },
    jt3: llena([16, 15, 16, 15, 14], 'aprobado'),
    jt4: llena([15, 16, 15, 16, 15], 'aprobado'),
    jt5: llena([14, 15, 14, 15, 16], 'aprobado'),
  })

  const sustentaciones = ref<Sustentacion[]>([
    {
      id: 's1', tesisId: 'jt3', at: inDays(6, 10, 0), lugar: 'Auditorio A — Pabellón de Sistemas', modo: 'presencial',
      colegas: ['Dra. Sofía Ninaja Apaza', 'Dr. Edwin Quispe Mamani'], estado: 'programada',
      acta: { yo: null, otros: {} }, cerrada: false,
    },
    {
      id: 's2', tesisId: 'jt4', at: inDays(-21, 12, 45), lugar: 'Sala de grados — Biblioteca central', modo: 'presencial',
      colegas: ['Dra. Sofía Ninaja Apaza', 'Dr. Hernán Cáceres Loayza'], estado: 'realizada',
      acta: { yo: null, otros: { 'Dra. Sofía Ninaja Apaza': 16, 'Dr. Hernán Cáceres Loayza': 15 } }, cerrada: false,
    },
    {
      id: 's3', tesisId: 'jt5', at: inDays(-40, 11, 0), lugar: 'Aula virtual — Zoom institucional', modo: 'virtual',
      colegas: ['Mg. Lucía Paredes Rojas', 'Dr. Hernán Cáceres Loayza'], estado: 'realizada',
      acta: { yo: 15, otros: { 'Mg. Lucía Paredes Rojas': 14, 'Dr. Hernán Cáceres Loayza': 16 } }, cerrada: true,
    },
  ])

  // Con backend no se muestra nada simulado: todo se carga de la API al iniciar sesión.
  if (backendEnabled) {
    tesis.value = []
    evaluaciones.value = {}
    sustentaciones.value = []
  }

  // ── Carga desde la API ───────────────────────────────────────

  const aEvaluacion = (e: EvaluacionApi): Evaluacion => ({
    notas: Object.fromEntries(criterios.map((c) => [c.id, e.scores[c.id] ?? null])),
    observaciones: e.observations.map((o) => ({ id: o.id, detalle: o.detail, at: o.createdAt })),
    dictamen: e.verdict,
    editable: e.editable,
  })

  function aSustentacion(d: SustentacionApi): Sustentacion {
    const otros = (d.acta.scores ?? []).filter((x) => x.jurorId !== yoId.value && x.score !== null)
    return {
      id: d.id,
      tesisId: d.thesis.id,
      at: d.startsAt,
      lugar: d.place,
      modo: d.mode,
      colegas: d.jury.filter((j) => j.id !== yoId.value).map((j) => j.name),
      estado: d.status,
      acta: {
        yo: d.acta.myScore ?? null,
        otros: Object.fromEntries(otros.map((x) => [x.name, x.score as number])),
      },
      cerrada: d.acta.closed,
      presidente: d.jury.some((j) => j.id === yoId.value && j.role === 'presidente'),
    }
  }

  /** Mis tesis como jurado, mis evaluaciones y mis sustentaciones. */
  async function cargar(yo?: { id?: string; name: string }) {
    if (!backendEnabled) return
    if (yo) {
      yoId.value = yo.id ?? ''
      yoNombre.value = yo.name
    }
    cargando.value = true
    errorCarga.value = ''
    try {
      const [mias, tesisApi, defensas] = await Promise.all([
        api.get<MiTesisApi[]>('/evaluations/mine').then((r) => r.data),
        listarTodo<TesisApiCompleta>('/theses'),
        listarTodo<SustentacionApi>('/defenses'),
      ])

      const evals = await Promise.all(
        mias.map((m) => api.get<EvaluacionApi>(`/theses/${m.thesis.id}/evaluation`).then((r) => r.data)),
      )

      tesis.value = mias.map((m) => {
        const t = tesisApi.find((x) => x.id === m.thesis.id)
        return {
          id: m.thesis.id,
          codigo: m.thesis.code,
          titulo: m.thesis.title,
          estudiante: m.thesis.student.name,
          asesor: (t && asesorDe(t)?.name) ?? 'Sin asesor',
          informe: {
            archivo: m.report?.originalName ?? 'Sin informe',
            version: m.report?.version ?? 0,
            at: t?.report?.submittedAt ?? t?.updatedAt ?? new Date().toISOString(),
          },
          informeId: m.report?.id ?? null,
        }
      })
      evaluaciones.value = Object.fromEntries(mias.map((m, i) => [m.thesis.id, aEvaluacion(evals[i])]))

      const mios = new Set(mias.map((m) => m.thesis.id))
      sustentaciones.value = defensas
        .filter((d) => mios.has(d.thesis.id) && d.jury.some((j) => j.id === yoId.value))
        .map(aSustentacion)
    } catch (error) {
      errorCarga.value = apiErrorMessage(error, 'No pudimos cargar tus tesis y sustentaciones.')
    } finally {
      cargando.value = false
    }
  }

  /** Vacía lo cargado (al cerrar sesión, para que no lo vea la siguiente persona). */
  function reiniciar() {
    if (!backendEnabled) return
    tesis.value = []
    evaluaciones.value = {}
    sustentaciones.value = []
  }

  /** Baja (con el token) la versión del informe que se evalúa. */
  async function descargarInforme(tesisId: string): Promise<Blob> {
    const informeId = tesis.value.find((t) => t.id === tesisId)?.informeId
    const { data } = await api.get<Blob>(`/theses/${tesisId}/report/${informeId}/file`, { responseType: 'blob' })
    return data
  }

  /** Guarda en la API pasados unos instantes sin cambios, para no enviar cada tecla. */
  const pendientes = new Map<string, ReturnType<typeof setTimeout>>()
  function guardarLuego(clave: string, guardar: () => Promise<unknown>) {
    clearTimeout(pendientes.get(clave))
    pendientes.set(
      clave,
      setTimeout(() => {
        pendientes.delete(clave)
        guardar().catch((error) =>
          toast.error('No se pudo guardar la nota', { description: apiErrorMessage(error), icon: 'x-circle' }),
        )
      }, 600),
    )
  }

  function cancelarPendientes(prefijo: string) {
    for (const [clave, t] of pendientes) {
      if (!clave.startsWith(prefijo)) continue
      clearTimeout(t)
      pendientes.delete(clave)
    }
  }

  /** Redondea a pasos de 0,5, como exige la API. */
  const aMedios = (n: number) => Math.round(n * 2) / 2

  // ── Lecturas derivadas ───────────────────────────────────────

  const tesisPorId = (id: string) => tesis.value.find((t) => t.id === id)
  const sustentacionPorId = (id: string) => sustentaciones.value.find((s) => s.id === id)
  const sustentacionDeTesis = (tesisId: string) => sustentaciones.value.find((s) => s.tesisId === tesisId)

  /** Promedio ponderado (0–20) de las notas ya puestas; null si no hay ninguna. */
  function notaDe(tesisId: string): number | null {
    const ev = evaluaciones.value[tesisId]
    if (!ev) return null
    const puestas = criterios.filter((c) => ev.notas[c.id] !== null)
    if (!puestas.length) return null
    const peso = puestas.reduce((s, c) => s + c.peso, 0)
    const suma = puestas.reduce((s, c) => s + (ev.notas[c.id] as number) * c.peso, 0)
    return Math.round((suma / peso) * 10) / 10
  }

  function estadoEval(tesisId: string): EvalEstado {
    const ev = evaluaciones.value[tesisId]
    if (!ev) return 'pendiente'
    if (ev.dictamen) return 'dictaminada'
    const avance = criterios.some((c) => ev.notas[c.id] !== null) || ev.observaciones.length > 0
    return avance ? 'en_evaluacion' : 'pendiente'
  }

  const porEvaluar = computed(() => tesis.value.filter((t) => estadoEval(t.id) !== 'dictaminada'))

  const proximasSustentaciones = computed(() =>
    sustentaciones.value
      .filter((s) => s.estado === 'programada')
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
  )

  /** Sustentaciones realizadas cuya acta sigue abierta. */
  const actasPendientes = computed(() => sustentaciones.value.filter((s) => s.estado === 'realizada' && !s.cerrada))

  // ── Evaluación ───────────────────────────────────────────────

  const NOTA_APROBATORIA = 11

  function ponerNota(tesisId: string, criterioId: string, valor: number | null) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen || ev.editable === false) return
    ev.notas[criterioId] = valor === null ? null : Math.min(20, Math.max(0, valor))
    const nota = ev.notas[criterioId]
    if (backendEnabled && nota !== null) {
      guardarLuego(`nota:${tesisId}:${criterioId}`, () =>
        api.put(`/theses/${tesisId}/evaluation/scores`, { scores: { [criterioId]: aMedios(nota) } }),
      )
    }
  }

  /** Refleja las observaciones que devolvió la API (las notas en edición no se tocan). */
  function aplicarObservaciones(tesisId: string, e: EvaluacionApi) {
    const ev = evaluaciones.value[tesisId]
    if (ev) ev.observaciones = aEvaluacion(e).observaciones
  }

  async function agregarObservacion(tesisId: string, detalle: string) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen || !detalle.trim()) return
    if (backendEnabled) {
      const { data } = await api.post<EvaluacionApi>(`/theses/${tesisId}/evaluation/observations`, {
        detail: detalle.trim(),
      })
      aplicarObservaciones(tesisId, data)
      return
    }
    ev.observaciones.unshift({ id: `jo-${Date.now()}`, detalle: detalle.trim(), at: new Date().toISOString() })
  }

  async function quitarObservacion(tesisId: string, id: string) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen) return
    if (backendEnabled) {
      const { data } = await api.delete<EvaluacionApi>(`/theses/${tesisId}/evaluation/observations/${id}`)
      aplicarObservaciones(tesisId, data)
      return
    }
    ev.observaciones = ev.observaciones.filter((o) => o.id !== id)
  }

  const evaluacionCompleta = (tesisId: string) =>
    criterios.every((c) => evaluaciones.value[tesisId]?.notas[c.id] !== null)

  async function dictaminar(tesisId: string, dictamen: Dictamen) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen || !evaluacionCompleta(tesisId)) return
    if (backendEnabled) {
      // Las notas aún sin guardar deben llegar antes que el dictamen.
      cancelarPendientes(`nota:${tesisId}:`)
      const notas = Object.fromEntries(
        criterios.filter((c) => ev.notas[c.id] !== null).map((c) => [c.id, aMedios(ev.notas[c.id] as number)]),
      )
      await api.put(`/theses/${tesisId}/evaluation/scores`, { scores: notas })
      const { data } = await api.post<EvaluacionApi>(`/theses/${tesisId}/evaluation/verdict`, { verdict: dictamen })
      evaluaciones.value[tesisId] = aEvaluacion(data)
      return
    }
    ev.dictamen = dictamen
    // El estudiante vinculado ve en su cronograma que el informe fue aprobado.
    if (tesisId === TESIS_VINCULADA && dictamen === 'aprobado') {
      est.eventos.push({
        id: `ev-dictamen-${tesisId}`,
        titulo: 'Informe aprobado por el jurado',
        detalle: 'Sustentación por programar',
        at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
        tipo: 'hito',
      })
    }
  }

  // ── Actas ────────────────────────────────────────────────────

  /** Nota final del acta: promedio de los miembros; null hasta que todos hayan calificado. */
  function notaActa(s: Sustentacion): number | null {
    if (s.acta.yo === null) return null
    const notas = [s.acta.yo, ...Object.values(s.acta.otros)]
    if (notas.length < s.colegas.length + 1) return null
    return Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10
  }

  function ponerNotaActa(id: string, valor: number | null) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.cerrada) return
    s.acta.yo = valor === null ? null : Math.min(20, Math.max(0, valor))
    const nota = s.acta.yo
    if (backendEnabled && nota !== null) {
      guardarLuego(`acta:${id}`, () => api.put(`/defenses/${id}/score`, { score: aMedios(nota) }))
    }
  }

  async function cerrarActa(id: string) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.cerrada || notaActa(s) === null) return
    if (backendEnabled) {
      cancelarPendientes(`acta:${id}`)
      await api.put(`/defenses/${id}/score`, { score: aMedios(s.acta.yo as number) })
      const { data } = await api.post<SustentacionApi>(`/defenses/${id}/close`)
      Object.assign(s, aSustentacion(data))
      return
    }
    s.cerrada = true
  }

  /** El presidente da la sustentación por realizada, para que el jurado pueda poner sus notas. */
  async function marcarRealizada(id: string) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.estado !== 'programada') return
    if (backendEnabled) {
      const { data } = await api.post<SustentacionApi>(`/defenses/${id}/hold`)
      Object.assign(s, aSustentacion(data))
      return
    }
    s.estado = 'realizada'
  }

  const actas = computed(() =>
    sustentaciones.value
      .filter((s) => s.estado === 'realizada')
      .sort((a, b) => Number(a.cerrada) - Number(b.cerrada) || new Date(b.at).getTime() - new Date(a.at).getTime()),
  )

  return {
    yoNombre,
    cargando,
    errorCarga,
    cargar,
    reiniciar,
    descargarInforme,
    marcarRealizada,
    tesis,
    evaluaciones,
    sustentaciones,
    tesisPorId,
    sustentacionPorId,
    sustentacionDeTesis,
    notaDe,
    estadoEval,
    porEvaluar,
    proximasSustentaciones,
    actasPendientes,
    NOTA_APROBATORIA,
    ponerNota,
    agregarObservacion,
    quitarObservacion,
    evaluacionCompleta,
    dictaminar,
    notaActa,
    ponerNotaActa,
    cerrarActa,
    actas,
  }
})
