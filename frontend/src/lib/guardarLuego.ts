/**
 * Agenda un guardado para pasados unos instantes sin cambios, de modo que no se envíe cada tecla.
 * Cada `clave` tiene su propio temporizador: un cambio nuevo reemplaza al pendiente de esa clave.
 */
export function crearGuardadoDiferido(alFallar: (error: unknown) => void, esperaMs = 600) {
  const pendientes = new Map<string, ReturnType<typeof setTimeout>>()

  function guardarLuego(clave: string, guardar: () => Promise<unknown>) {
    clearTimeout(pendientes.get(clave))
    pendientes.set(
      clave,
      setTimeout(() => {
        pendientes.delete(clave)
        guardar().catch(alFallar)
      }, esperaMs),
    )
  }

  /** Descarta los guardados pendientes cuya clave empieza por `prefijo`. */
  function cancelarPendientes(prefijo: string) {
    for (const [clave, t] of pendientes) {
      if (!clave.startsWith(prefijo)) continue
      clearTimeout(t)
      pendientes.delete(clave)
    }
  }

  return { guardarLuego, cancelarPendientes }
}
