import type { AsesorCargaApi, TesisApiCompleta } from '@/models/tesis.model'
import { onMounted, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import type { DefensaReporteApi } from '@/models/vistas.model'
import { listarDefensasGestion } from '@/services/defensas.service'
import { listarTesis } from '@/services/tesis.service'
import { listarCargaDocente } from '@/services/usuarios.service'

/** Datos base de los reportes: tesis, sustentaciones y carga docente. */
export function useReportesDatos() {
  const tesis = ref<TesisApiCompleta[]>([])
  const defensas = ref<DefensaReporteApi[]>([])
  const asesores = ref<AsesorCargaApi[]>([])
  const cargando = ref(true)
  const errorCarga = ref('')

  async function cargar() {
    cargando.value = true
    errorCarga.value = ''
    try {
      const [t, d, a] = await Promise.all([listarTesis(), listarDefensasGestion(), listarCargaDocente()])
      tesis.value = t
      defensas.value = d
      asesores.value = a.datos
    } catch (error) {
      errorCarga.value = apiErrorMessage(error, 'No pudimos cargar los datos de los reportes.')
    } finally {
      cargando.value = false
    }
  }

  onMounted(cargar)

  return { tesis, defensas, asesores, cargando, errorCarga, cargar }
}
