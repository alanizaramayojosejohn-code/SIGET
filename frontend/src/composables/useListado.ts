import { computed, onMounted, ref, watch, type Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'

export interface OpcionesListado<T> {
  /** Obtiene la lista desde el service correspondiente. */
  cargar: () => Promise<T[]>
  /** ¿El elemento coincide con el término de búsqueda? Sin esto, el buscador no filtra. */
  coincide?: (item: T, termino: string) => boolean
  /** Filtros de la vista. Es una función para que reaccione a sus `ref`s. */
  filtrar?: () => (item: T) => boolean
  /** Comparador de orden. Es una función para que reaccione al criterio elegido. */
  ordenar?: () => ((a: T, b: T) => number) | null
  porPagina?: number
  mensajeError?: string
}

/**
 * Carga, búsqueda, filtros y paginación de un listado. Reúne el patrón que hoy repiten
 * las vistas grandes para que la vista solo se ocupe de presentar.
 */
export function useListado<T>(opciones: OpcionesListado<T>) {
  const items = ref([]) as Ref<T[]>
  const cargando = ref(false)
  const error = ref('')
  const busqueda = ref('')
  const pagina = ref(1)
  const porPagina = opciones.porPagina ?? 10

  const filtrados = computed(() => {
    const termino = busqueda.value.trim().toLowerCase()
    const extra = opciones.filtrar?.()

    return items.value.filter((item) => {
      if (extra && !extra(item)) return false
      if (!termino) return true
      return opciones.coincide ? opciones.coincide(item, termino) : false
    })
  })

  const ordenados = computed(() => {
    const comparar = opciones.ordenar?.()
    return comparar ? [...filtrados.value].sort(comparar) : filtrados.value
  })

  const total = computed(() => filtrados.value.length)
  const paginas = computed(() => Math.max(1, Math.ceil(total.value / porPagina)))
  const paginados = computed(() =>
    ordenados.value.slice((pagina.value - 1) * porPagina, pagina.value * porPagina),
  )

  watch(busqueda, () => {
    pagina.value = 1
  })

  watch(paginas, (ultima) => {
    if (pagina.value > ultima) pagina.value = ultima
  })

  /** `silencioso` refresca sin mostrar el estado de carga (por ejemplo, tras guardar). */
  async function cargar(silencioso = false) {
    if (!silencioso) cargando.value = true
    error.value = ''
    try {
      items.value = await opciones.cargar()
    } catch (e) {
      error.value = apiErrorMessage(e, opciones.mensajeError)
    } finally {
      if (!silencioso) cargando.value = false
    }
  }

  onMounted(() => {
    void cargar()
  })

  return { items, cargando, error, busqueda, pagina, porPagina, filtrados, ordenados, total, paginas, paginados, cargar }
}
