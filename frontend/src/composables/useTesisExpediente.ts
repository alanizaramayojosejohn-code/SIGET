import { ref, type Ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import type { TesisApiCompleta } from '@/models/tesis.model'
import { obtenerTesis } from '@/services/tesis.service'
import { useToast } from '@/ui'

/** Tesis abierta en un expediente: carga con aviso de error y refresco silencioso. */
export function useTesisExpediente(tesisId: Ref<string>) {
  const toast = useToast()
  const tesis = ref<TesisApiCompleta | null>(null)
  const cargandoTesis = ref(false)

  /** Carga la tesis; `extra` corre en paralelo (p. ej. los documentos de la etapa). */
  async function cargarTesis(extra: Promise<unknown> = Promise.resolve()) {
    cargandoTesis.value = true
    try {
      const [detalle] = await Promise.all([obtenerTesis(tesisId.value), extra])
      tesis.value = detalle
    } catch (error) {
      toast.error('No se pudo abrir el expediente', { description: mensajeErrorApi(error) })
    } finally {
      cargandoTesis.value = false
    }
  }

  async function refrescarTesis() {
    try {
      tesis.value = await obtenerTesis(tesisId.value)
    } catch {
      /* el estado se actualizará en la próxima visita */
    }
  }

  return { tesis, cargandoTesis, cargarTesis, refrescarTesis }
}
