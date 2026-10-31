import { readonly, ref } from 'vue'
import type { IconName } from './icons'

export type ToastTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral'

export interface Toast {
  id: number
  title: string
  description?: string
  tone: ToastTone
  icon?: IconName
  /** Milisegundos antes de cerrarse; 0 lo deja fijo */
  duration: number
  action?: { label: string; onClick: () => void }
}

export type ToastOptions = Partial<Omit<Toast, 'id' | 'title'>>

const toasts = ref<Toast[]>([])
let seq = 0

function push(title: string, options: ToastOptions = {}): number {
  const id = ++seq
  const toast: Toast = {
    id,
    title,
    tone: options.tone ?? 'neutral',
    duration: options.duration ?? 4500,
    description: options.description,
    icon: options.icon,
    action: options.action,
  }

  toasts.value = [...toasts.value, toast]

  if (toast.duration > 0) {
    setTimeout(() => dismiss(id), toast.duration)
  }
  return id
}

function dismiss(id: number) {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}

function clear() {
  toasts.value = []
}

/**
 * Notificaciones efímeras. Uso:
 *   const toast = useToast()
 *   toast.success('Propuesta enviada', { description: 'El asesor fue notificado.' })
 */
export function useToast() {
  return {
    toasts: readonly(toasts),
    show: push,
    info: (title: string, o: ToastOptions = {}) => push(title, { ...o, tone: 'info' }),
    success: (title: string, o: ToastOptions = {}) => push(title, { ...o, tone: 'success' }),
    warning: (title: string, o: ToastOptions = {}) => push(title, { ...o, tone: 'warning' }),
    error: (title: string, o: ToastOptions = {}) => push(title, { ...o, tone: 'danger' }),
    dismiss,
    clear,
  }
}
