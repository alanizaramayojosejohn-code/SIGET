import { ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'

export interface OpcionesAsyncTask {
  /** Mensaje genérico si el error no trae uno propio. */
  mensajeError?: string
}

/**
 * Estado de una acción asíncrona de pantalla: expone `cargando` y `error` y evita
 * ejecuciones simultáneas. El `error` queda listo para mostrarse con `UiAlert`.
 */
export function useAsyncTask<T>(tarea: () => Promise<T>, opciones: OpcionesAsyncTask = {}) {
  const cargando = ref(false)
  const error = ref('')

  async function ejecutar(): Promise<T | undefined> {
    if (cargando.value) return undefined
    cargando.value = true
    error.value = ''
    try {
      return await tarea()
    } catch (e) {
      error.value = apiErrorMessage(e, opciones.mensajeError)
      return undefined
    } finally {
      cargando.value = false
    }
  }

  return { cargando, error, ejecutar }
}
