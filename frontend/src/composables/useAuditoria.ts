import { computed, ref, watch } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import type { AuditoriaApi } from '@/lib/historial'
import { listarAuditoria } from '@/services/auditoria.service'

const POR_PAGINA = 25

/** Bitácora de auditoría: filtros por entidad y acción con carga paginada. */
export function useAuditoria() {
  const entidad = ref<string | number | null>('')
  const accion = ref<string | number | null>('')
  const pagina = ref(1)

  const filas = ref<AuditoriaApi[]>([])
  const total = ref(0)
  const cargando = ref(false)
  const errorCarga = ref('')

  async function cargar() {
    errorCarga.value = ''
    cargando.value = true
    try {
      const data = await listarAuditoria({
        pagina: pagina.value,
        limite: POR_PAGINA,
        ...(entidad.value ? { entidad: String(entidad.value) } : {}),
        ...(accion.value ? { accion: accion.value as AuditoriaApi['accion'] } : {}),
      })
      filas.value = data.elementos
      total.value = data.total
    } catch (error) {
      errorCarga.value = mensajeErrorApi(error, 'No pudimos cargar la auditoría.')
    } finally {
      cargando.value = false
    }
  }

  watch([entidad, accion], () => {
    if (pagina.value !== 1) pagina.value = 1
    else cargar()
  })
  watch(pagina, cargar, { immediate: true })

  const hayFiltros = computed(() => Boolean(entidad.value || accion.value))
  function limpiar() {
    entidad.value = ''
    accion.value = ''
  }

  return { POR_PAGINA, entidad, accion, pagina, filas, total, cargando, errorCarga, hayFiltros, cargar, limpiar }
}
