import { ref } from 'vue'
import type { IconName } from './icons'

export interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  /** `danger` para acciones destructivas; `primary` para confirmaciones normales. */
  tone?: 'danger' | 'primary' | 'warning'
  icon?: IconName
}

interface ConfirmState extends ConfirmOptions {
  resolve: (ok: boolean) => void
}

/** Diálogo pendiente (uno a la vez); lo pinta `UiConfirmDialog`, montado una vez en `App.vue`. */
export const confirmState = ref<ConfirmState | null>(null)

/** Pide confirmación al usuario: resuelve `true` si acepta y `false` si cancela o cierra. */
export function confirmar(options: ConfirmOptions): Promise<boolean> {
  // Si ya había uno abierto, se cancela para no dejar la promesa colgada.
  confirmState.value?.resolve(false)
  return new Promise<boolean>((resolve) => {
    confirmState.value = { ...options, resolve }
  })
}

export function useConfirm() {
  return { confirmar }
}
