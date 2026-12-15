import { onBeforeUnmount, ref } from 'vue'

interface Opciones {
  /** Clave de localStorage para recordar el ancho entre visitas. */
  clave: string
  inicial: number
  min: number
  max: number
}

/**
 * Ancho (px) de un panel lateral derecho redimensionable con un divisor.
 * Arrastrar hacia la izquierda ensancha el panel; con teclado, las flechas lo ajustan.
 */
export function usePanelRedimensionable({ clave, inicial, min, max }: Opciones) {
  const limitar = (n: number) => Math.min(max, Math.max(min, Math.round(n)))

  const guardado = Number(localStorage.getItem(clave))
  const ancho = ref(guardado ? limitar(guardado) : inicial)
  const arrastrando = ref(false)

  let inicioX = 0
  let anchoInicial = 0

  function mover(e: PointerEvent) {
    ancho.value = limitar(anchoInicial + (inicioX - e.clientX))
  }

  function soltar() {
    arrastrando.value = false
    window.removeEventListener('pointermove', mover)
    window.removeEventListener('pointerup', soltar)
    localStorage.setItem(clave, String(ancho.value))
  }

  function empezar(e: PointerEvent) {
    e.preventDefault()
    arrastrando.value = true
    inicioX = e.clientX
    anchoInicial = ancho.value
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  function teclado(e: KeyboardEvent) {
    const paso = e.shiftKey ? 48 : 16
    if (e.key === 'ArrowLeft') ancho.value = limitar(ancho.value + paso)
    else if (e.key === 'ArrowRight') ancho.value = limitar(ancho.value - paso)
    else if (e.key === 'Home') ancho.value = inicial
    else return
    e.preventDefault()
    localStorage.setItem(clave, String(ancho.value))
  }

  onBeforeUnmount(() => {
    window.removeEventListener('pointermove', mover)
    window.removeEventListener('pointerup', soltar)
  })

  return { ancho, arrastrando, empezar, teclado, min, max }
}
