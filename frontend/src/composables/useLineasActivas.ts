import { onMounted, ref } from 'vue'
import type { LineaApi } from '@/models/catalogo.model'
import { listarLineas } from '@/services/catalogos.service'

/** Líneas de investigación activas para elegir en un formulario; vacío si el catálogo no responde. */
export function useLineasActivas() {
  const lineas = ref<LineaApi[]>([])

  onMounted(async () => {
    try {
      lineas.value = await listarLineas({ activo: true })
    } catch {
      lineas.value = []
    }
  })

  return { lineas }
}
