import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useToast, type BadgeTone, type IconName } from '@/ui'
import {
  criterios,
  type Dictamen,
  type EvalEstado,
  type Evaluacion,
  type EvaluacionApi,
  type Sustentacion,
  type TesisAsignada,
} from '@/models/jurado.model'
import {
  agregarObservacion as agregarObservacionApi,
  emitirDictamen,
  guardarNotas,
  listarMisEvaluaciones,
  obtenerEvaluacion,
  quitarObservacion as quitarObservacionApi,
} from '@/services/jurado/evaluaciones.service'
import {
  cerrarActa as cerrarActaApi,
  guardarNotaActa,
  listarDefensas,
  marcarRealizada as marcarRealizadaApi,
} from '@/services/jurado/defensas.service'
import { aEvaluacion, aSustentacion, aTesisAsignada } from '@/services/jurado/mappers'
import { descargarInforme as descargarInformeApi, listarTesis } from '@/services/tesis.service'

export type {
  Criterio,
  Dictamen,
  EvalEstado,
  Evaluacion,
  EvaluacionApi,
  MiTesisApi,
  ObservacionJurado,
  Sustentacion,
  SustentacionApi,
  TesisAsignada,
} from '@/models/jurado.model'
export { criterios } from '@/models/jurado.model'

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

export const useJuradoStore = defineStore('jurado', () => {
  const toast = useToast()

  const yoNombre = ref('')
  const yoId = ref('')
  const cargando = ref(false)
  const errorCarga = ref('')

  const tesis = ref<TesisAsignada[]>([])
  const evaluaciones = ref<Record<string, Evaluacion>>({})
  const sustentaciones = ref<Sustentacion[]>([])

  // ── Carga desde la API ───────────────────────────────────────

  /** Mis tesis como jurado, mis evaluaciones y mis sustentaciones. */
  async function cargar(yo?: { id?: string; name: string }) {
    if (yo) {
      yoId.value = yo.id ?? ''
      yoNombre.value = yo.name
    }
    cargando.value = true
    errorCarga.value = ''
    try {
      const [mias, tesisApi, defensas] = await Promise.all([
        listarMisEvaluaciones(),
        listarTesis(),
        listarDefensas(),
      ])

      const evals = await Promise.all(mias.map((m) => obtenerEvaluacion(m.thesis.id)))

      tesis.value = mias.map((m) => aTesisAsignada(m, tesisApi.find((x) => x.id === m.thesis.id)))
      evaluaciones.value = Object.fromEntries(mias.map((m, i) => [m.thesis.id, aEvaluacion(evals[i])]))

      const mios = new Set(mias.map((m) => m.thesis.id))
      sustentaciones.value = defensas
        .filter((d) => mios.has(d.thesis.id) && d.jury.some((j) => j.id === yoId.value))
        .map((d) => aSustentacion(d, yoId.value))
    } catch (error) {
      errorCarga.value = apiErrorMessage(error, 'No pudimos cargar tus tesis y defensas.')
    } finally {
      cargando.value = false
    }
  }

  /** Vacía lo cargado (al cerrar sesión, para que no lo vea la siguiente persona). */
  function reiniciar() {
    tesis.value = []
    evaluaciones.value = {}
    sustentaciones.value = []
  }

  /** Baja (con el token) la versión del informe que se evalúa. */
  async function descargarInforme(tesisId: string): Promise<Blob> {
    const informeId = tesis.value.find((t) => t.id === tesisId)?.informeId
    return descargarInformeApi(tesisId, informeId ?? '')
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

  /** Defensas realizadas cuya acta sigue abierta. */
  const actasPendientes = computed(() => sustentaciones.value.filter((s) => s.estado === 'realizada' && !s.cerrada))

  // ── Evaluación ───────────────────────────────────────────────

  const NOTA_APROBATORIA = 11

  function ponerNota(tesisId: string, criterioId: string, valor: number | null) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen || ev.editable === false) return
    ev.notas[criterioId] = valor === null ? null : Math.min(20, Math.max(0, valor))
    const nota = ev.notas[criterioId]
    if (nota !== null) {
      guardarLuego(`nota:${tesisId}:${criterioId}`, () =>
        guardarNotas(tesisId, { [criterioId]: aMedios(nota) }),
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
    const data = await agregarObservacionApi(tesisId, detalle.trim())
    aplicarObservaciones(tesisId, data)
  }

  async function quitarObservacion(tesisId: string, id: string) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen) return
    const data = await quitarObservacionApi(tesisId, id)
    aplicarObservaciones(tesisId, data)
  }

  const evaluacionCompleta = (tesisId: string) =>
    criterios.every((c) => evaluaciones.value[tesisId]?.notas[c.id] !== null)

  async function dictaminar(tesisId: string, dictamen: Dictamen) {
    const ev = evaluaciones.value[tesisId]
    if (!ev || ev.dictamen || !evaluacionCompleta(tesisId)) return
    // Las notas aún sin guardar deben llegar antes que el dictamen.
    cancelarPendientes(`nota:${tesisId}:`)
    const notas = Object.fromEntries(
      criterios.filter((c) => ev.notas[c.id] !== null).map((c) => [c.id, aMedios(ev.notas[c.id] as number)]),
    )
    await guardarNotas(tesisId, notas)
    const data = await emitirDictamen(tesisId, dictamen)
    evaluaciones.value[tesisId] = aEvaluacion(data)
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
    if (nota !== null) {
      guardarLuego(`acta:${id}`, () =>
        guardarNotaActa(id, aMedios(nota), s.acta.observacion),
      )
    }
  }

  /** Observaciones del jurado sobre la defensa; se guardan junto con la nota. */
  function ponerObservacionActa(id: string, texto: string) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.cerrada) return
    s.acta.observacion = texto.slice(0, 500)
    const nota = s.acta.yo
    if (nota !== null) {
      guardarLuego(`acta:${id}`, () => guardarNotaActa(id, aMedios(nota), s.acta.observacion))
    }
  }

  async function cerrarActa(id: string) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.cerrada || notaActa(s) === null) return
    cancelarPendientes(`acta:${id}`)
    await guardarNotaActa(id, aMedios(s.acta.yo as number), s.acta.observacion)
    const data = await cerrarActaApi(id)
    Object.assign(s, aSustentacion(data, yoId.value))
  }

  /** El presidente da la defensa por realizada, para que el jurado pueda poner sus notas. */
  async function marcarRealizada(id: string) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.estado !== 'programada') return
    const data = await marcarRealizadaApi(id)
    Object.assign(s, aSustentacion(data, yoId.value))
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
    ponerObservacionActa,
    cerrarActa,
    actas,
  }
})
