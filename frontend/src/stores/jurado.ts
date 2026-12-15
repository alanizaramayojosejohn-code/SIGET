import { aSustentacion, aTesisAsignada } from '@/models/jurado.mapper'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { NOTA_APROBATORIA, ordenarProximas } from '@/lib/notas'
import type { DocumentoApi, TesisDocumentosApi, TipoDocumento } from '@/models/documento.model'
import type { Sustentacion, TesisAsignada } from '@/models/jurado.model'
import { obtenerDocumentos } from '@/services/documentos.service'
import {
  calificarDefensa,
  listarDefensas,
  marcarRealizada as marcarRealizadaApi,
} from '@/services/jurado/defensas.service'
import { listarTesis } from '@/services/tesis.service'

/** Algo que debo votar: una etapa de un proyecto que está con el tribunal y a la que aún no voté. */
export interface PorVotar {
  tesis: TesisAsignada
  tipo: TipoDocumento
  documento: DocumentoApi
}

export const useJuradoStore = defineStore('jurado', () => {
  const yoNombre = ref('')
  const yoId = ref('')
  const cargando = ref(false)
  const errorCarga = ref('')

  /** Proyectos en los que soy tribunal. */
  const tesis = ref<TesisAsignada[]>([])
  /** Perfil y proyecto de cada uno (por id de tesis), con los votos del tribunal. */
  const documentos = ref<Record<string, TesisDocumentosApi>>({})
  const sustentaciones = ref<Sustentacion[]>([])

  // ── Carga desde la API ───────────────────────────────────────

  /** Mis proyectos como tribunal, sus documentos y mis sustentaciones. */
  async function cargar(yo?: { id?: string; nombre: string }) {
    if (yo) {
      yoId.value = yo.id ?? ''
      yoNombre.value = yo.nombre
    }
    cargando.value = true
    errorCarga.value = ''
    try {
      const [todas, defensas] = await Promise.all([listarTesis(), listarDefensas()])
      const mias = todas.filter((t) => t.jurado.some((j) => j.id === yoId.value))
      tesis.value = mias.map(aTesisAsignada)

      const respuestas = await Promise.allSettled(mias.map((t) => obtenerDocumentos(t.id)))
      documentos.value = Object.fromEntries(
        respuestas.flatMap((r, i) => (r.status === 'fulfilled' ? [[mias[i].id, r.value] as const] : [])),
      )

      const ids = new Set(mias.map((t) => t.id))
      sustentaciones.value = defensas
        .filter((d) => ids.has(d.tesis.id) && d.jurado.some((j) => j.id === yoId.value))
        .map((d) => aSustentacion(d, yoId.value))
    } catch (error) {
      errorCarga.value = mensajeErrorApi(error, 'No pudimos cargar tus proyectos y defensas.')
    } finally {
      cargando.value = false
    }
  }

  /** Vacía lo cargado (al cerrar sesión, para que no lo vea la siguiente persona). */
  function reiniciar() {
    tesis.value = []
    documentos.value = {}
    sustentaciones.value = []
  }

  // ── Lecturas derivadas ───────────────────────────────────────

  const tesisPorId = (id: string) => tesis.value.find((t) => t.id === id)
  const sustentacionPorId = (id: string) => sustentaciones.value.find((s) => s.id === id)
  const sustentacionDeTesis = (tesisId: string) => sustentaciones.value.find((s) => s.tesisId === tesisId)

  const yaVote = (doc: DocumentoApi) => doc.jurado.dictamenes.some((d) => d.actor.id === yoId.value)

  /** Etapas que están con el tribunal y en las que aún no voté, la más antigua primero. */
  const porVotar = computed<PorVotar[]>(() =>
    tesis.value
      .flatMap((t) =>
        ([documentos.value[t.id]?.perfil, documentos.value[t.id]?.proyecto] as (DocumentoApi | null | undefined)[])
          .filter((d): d is DocumentoApi => !!d && d.estado === 'en_revision_jurado' && !yaVote(d))
          .map((documento) => ({ tesis: t, tipo: documento.tipo, documento })),
      )
      .sort((a, b) => new Date(a.documento.actualizadoEn).getTime() - new Date(b.documento.actualizadoEn).getTime()),
  )

  /** Cuántas etapas de este proyecto esperan mi voto. */
  const porVotarDe = (tesisId: string) => porVotar.value.filter((p) => p.tesis.id === tesisId).length

  const proximasSustentaciones = computed(() => ordenarProximas(sustentaciones.value))

  // ── Actas ────────────────────────────────────────────────────

  /** Registra la calificación final (0–100) con sus observaciones; con eso el acta queda cerrada. */
  async function calificarActa(id: string, nota: number, observaciones: string) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.cerrada) return
    const data = await calificarDefensa(id, nota, observaciones.trim())
    Object.assign(s, aSustentacion(data, yoId.value))
  }

  /** Cualquier miembro del tribunal da la defensa por realizada, para poder calificarla. */
  async function marcarRealizada(id: string) {
    const s = sustentaciones.value.find((x) => x.id === id)
    if (!s || s.estado !== 'programada') return
    const data = await marcarRealizadaApi(id)
    Object.assign(s, aSustentacion(data, yoId.value))
  }

  return {
    yoNombre,
    cargando,
    errorCarga,
    cargar,
    reiniciar,
    marcarRealizada,
    tesis,
    documentos,
    sustentaciones,
    tesisPorId,
    sustentacionPorId,
    sustentacionDeTesis,
    yaVote,
    porVotar,
    porVotarDe,
    proximasSustentaciones,
    NOTA_APROBATORIA,
    calificarActa,
  }
})
