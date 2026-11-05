import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

/** `true` si el usuario pidió reducir el movimiento: las gráficas se dibujan sin animar. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/**
 * Se vuelve `true` justo después del primer pintado, para que las marcas crezcan desde cero
 * mediante una transición CSS. Con movimiento reducido es `true` desde el inicio.
 */
export function useReveal(): Ref<boolean> {
  const revealed = ref(prefersReducedMotion())
  onMounted(() => {
    if (revealed.value) return
    // Dos fotogramas: el primero pinta el estado inicial (alto/largo 0) y el segundo dispara la transición.
    requestAnimationFrame(() => requestAnimationFrame(() => (revealed.value = true)))
  })
  return revealed
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

/** Cifra que cuenta hasta su valor (y vuelve a contar cuando cambia). */
export function useCountUp(source: Ref<number>, duration = 900): Ref<number> {
  const shown = ref(prefersReducedMotion() ? source.value : 0)
  let frame = 0

  function animate(from: number, to: number) {
    cancelAnimationFrame(frame)
    if (prefersReducedMotion() || from === to) {
      shown.value = to
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      shown.value = from + (to - from) * easeOutCubic(t)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  onMounted(() => animate(shown.value, source.value))
  watch(source, (to) => animate(shown.value, to))
  onBeforeUnmount(() => cancelAnimationFrame(frame))
  return shown
}
