import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useEstudianteStore } from '@/stores/estudiante'
import type { BadgeTone, IconName } from '@/ui'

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
    if (!ev || ev.dictamen) return
    ev.notas[criterioId] = valor === null ? null : Math.min(20, Math.max(0, valor))
  }

  function agregarObservacion(tesisId: string, detalle: string) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen || !detalle.trim()) return
    ev.observaciones.unshift({ id: `jo-${Date.now()}`, detalle: detalle.trim(), at: new Date().toISOString() })
  }

  function quitarObservacion(tesisId: string, id: string) {
    const ev = evaluaciones.value[tesisId]
    if (ev && !ev.dictamen) ev.observaciones = ev.observaciones.filter((o) => o.id !== id)
  }

  const evaluacionCompleta = (tesisId: string) =>
    criterios.every((c) => evaluaciones.value[tesisId]?.notas[c.id] !== null)

  function dictaminar(tesisId: string, dictamen: Dictamen) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen || !evaluacionCompleta(tesisId)) return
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
  }

  function cerrarActa(id: string) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.cerrada || notaActa(s) === null) return
    s.cerrada = true
  }

  const actas = computed(() =>
    sustentaciones.value
      .filter((s) => s.estado === 'realizada')
      .sort((a, b) => Number(a.cerrada) - Number(b.cerrada) || new Date(b.at).getTime() - new Date(a.at).getTime()),
  )

  return {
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
