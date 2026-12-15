import { computed, ref, type Ref } from 'vue'
import { listarCarreras } from '@/services/catalogos.service'
import type { CarreraApi } from '@/models/catalogo.model'
import type { SelectOption } from '@/ui'

const carreras = ref<CarreraApi[]>([])
let carga: Promise<void> | null = null

/** Carga el catálogo una sola vez por sesión; si falla, se reintenta en la siguiente llamada. */
function cargarCarreras(): Promise<void> {
  carga ??= listarCarreras()
    .then((datos) => {
      carreras.value = datos
    })
    .catch(() => {
      carga = null
    })
  return carga
}

/** Carreras y menciones del catálogo, listas para usar como opciones de un select. */
export function useCarreras() {
  void cargarCarreras()

  const opcionesCarrera = computed<SelectOption[]>(() => [
    { value: '', label: 'Sin carrera' },
    ...carreras.value.map((c) => ({ value: c.nombre, label: c.nombre })),
  ])

  /** Menciones de la carrera elegida (vacío si no hay carrera). */
  function opcionesMencion(carrera: Ref<string | number | null>) {
    return computed<SelectOption[]>(() => {
      const elegida = carreras.value.find((c) => c.nombre === carrera.value)
      if (!elegida) return []
      return [{ value: '', label: 'Sin mención' }, ...elegida.menciones.map((m) => ({ value: m.nombre, label: m.nombre }))]
    })
  }

  return { carreras, opcionesCarrera, opcionesMencion }
}
