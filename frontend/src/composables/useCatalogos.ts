import { onMounted, ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import type { LineaApi, PeriodoApi } from '@/models/catalogo.model'
import {
  actualizarLinea,
  actualizarPeriodo,
  crearLinea,
  crearPeriodo,
  eliminarLinea,
  listarLineas,
  listarPeriodos,
} from '@/services/catalogos.service'

/** Catálogos académicos (líneas de investigación y periodos): carga inicial y operaciones. */
export function useCatalogos() {
  const lineas = ref<LineaApi[]>([])
  const periodos = ref<PeriodoApi[]>([])
  const cargando = ref(true)
  const errorCarga = ref('')

  async function cargar() {
    cargando.value = true
    errorCarga.value = ''
    try {
      const [l, p] = await Promise.all([listarLineas(), listarPeriodos()])
      lineas.value = l
      periodos.value = p
    } catch (error) {
      errorCarga.value = mensajeErrorApi(error, 'No pudimos cargar los catálogos.')
    } finally {
      cargando.value = false
    }
  }

  onMounted(cargar)

  return {
    lineas,
    periodos,
    cargando,
    errorCarga,
    cargar,
    crearLinea,
    actualizarLinea,
    eliminarLinea,
    crearPeriodo,
    actualizarPeriodo,
  }
}
