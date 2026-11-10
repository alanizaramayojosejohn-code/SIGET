import type { Directive } from 'vue'

type Spotlit = HTMLElement & { __spotlight?: () => void }

/**
 * `v-spotlight`: guarda la posición del cursor dentro del elemento en `--mx` / `--my` para que
 * la utilidad CSS `spotlight` dibuje una luz que lo sigue. Escribe como mucho una vez por cuadro
 * y no hace nada con un puntero táctil o con el movimiento reducido activado.
 */
export const vSpotlight: Directive<Spotlit> = {
  mounted(el) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const r = el.getBoundingClientRect()
        el.style.setProperty('--mx', `${e.clientX - r.left}px`)
        el.style.setProperty('--my', `${e.clientY - r.top}px`)
      })
    }
    el.addEventListener('pointermove', move, { passive: true })
    el.__spotlight = () => {
      el.removeEventListener('pointermove', move)
      cancelAnimationFrame(frame)
    }
  },
  unmounted(el) {
    el.__spotlight?.()
  },
}
