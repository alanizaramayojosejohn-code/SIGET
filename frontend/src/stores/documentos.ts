import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ItemChecklistApi } from '@/models/checklist-perfil'
import type { DocumentoApi, TesisDocumentosApi, TipoDocumento } from '@/models/documento.model'
import {
  actualizarObservacion as actualizarObservacionApi,
  crearObservacion as crearObservacionApi,
  descargarAvance as descargarAvanceApi,
  dictaminarJurado as dictaminarJuradoApi,
  enviarAlJurado as enviarAlJuradoApi,
  listarAvances as listarAvancesApi,
  obtenerDocumentos,
  revisarAvance as revisarAvanceApi,
  enviarEtapa as enviarEtapaApi,
  subirAvance as subirAvanceApi,
} from '@/services/documentos.service'

/** Documentos de etapa de una tesis: perfil, proyecto, avances y dictámenes. */
export const useDocumentosStore = defineStore('documentos', () => {
  const documentos = ref<TesisDocumentosApi | null>(null)
  const cargando = ref(false)
  const error = ref('')

  const perfil = computed(() => documentos.value?.perfil ?? null)
  const proyecto = computed(() => documentos.value?.proyecto ?? null)

  /** Etapa que el estudiante puede trabajar ahora mismo. */
  const etapaActiva = computed<TipoDocumento | null>(() =>
    documentos.value?.fase === 'proyecto' || documentos.value?.fase === 'perfil'
      ? documentos.value.fase
      : null,
  )

  const documentoDe = (tipo: TipoDocumento): DocumentoApi | null =>
    tipo === 'perfil' ? perfil.value : proyecto.value

  async function cargar(tesisId: string) {
    cargando.value = true
    error.value = ''
    try {
      documentos.value = await obtenerDocumentos(tesisId)
    } catch {
      error.value = 'No pudimos cargar los documentos de la tesis.'
    } finally {
      cargando.value = false
    }
  }

  async function refrescar(tesisId: string) {
    documentos.value = await obtenerDocumentos(tesisId)
  }

  function aplicar(data: TesisDocumentosApi) {
    documentos.value = data
  }

  async function listarAvances(tesisId: string, tipo: TipoDocumento) {
    return listarAvancesApi(tesisId, tipo)
  }

  async function subir(
    tesisId: string,
    tipo: TipoDocumento,
    archivo: File,
    comentario: string,
    tareaId?: string,
  ) {
    const avance = await subirAvanceApi(tesisId, tipo, archivo, comentario, tareaId)
    await refrescar(tesisId)
    return avance
  }

  /** Envía formalmente un avance (ya aprobado por el tutor) a los tribunales. */
  async function enviarEtapa(tesisId: string, tipo: TipoDocumento, avanceId: string) {
    aplicar(await enviarEtapaApi(tesisId, tipo, avanceId))
  }

  async function enviarAlJurado(tesisId: string, tipo: TipoDocumento) {
    aplicar(await enviarAlJuradoApi(tesisId, tipo))
  }

  async function dictaminarJurado(
    tesisId: string,
    tipo: TipoDocumento,
    decision: 'aprobado' | 'observado',
    comment: string,
    checklist?: ItemChecklistApi[],
  ) {
    const respuesta = await dictaminarJuradoApi(tesisId, tipo, decision, comment, checklist)
    aplicar(respuesta.documentos)
    return respuesta.resultado
  }

  async function descargarAvance(avanceId: string) {
    return descargarAvanceApi(avanceId)
  }


  async function observar(
    tesisId: string,
    avanceId: string,
    datos: Parameters<typeof crearObservacionApi>[1],
  ) {
    const observacion = await crearObservacionApi(avanceId, datos)
    await refrescar(tesisId)
    return observacion
  }

  async function actualizarObservacion(
    tesisId: string,
    id: string,
    accion: Parameters<typeof actualizarObservacionApi>[1],
    comment = '',
  ) {
    const observacion = await actualizarObservacionApi(id, accion, comment)
    await refrescar(tesisId)
    return observacion
  }

  async function revisarAvance(
    tesisId: string,
    avanceId: string,
    decision: 'revisado' | 'observado',
    comment = '',
  ) {
    const avance = await revisarAvanceApi(avanceId, decision, comment)
    await refrescar(tesisId)
    return avance
  }

  function reiniciar() {
    documentos.value = null
    error.value = ''
  }

  return {
    documentos,
    perfil,
    proyecto,
    etapaActiva,
    cargando,
    error,
    cargar,
    refrescar,
    listarAvances,
    documentoDe,
    subir,
    enviarEtapa,
    enviarAlJurado,
    dictaminarJurado,
    descargarAvance,
    observar,
    actualizarObservacion,
    revisarAvance,
    reiniciar,
  }
})
