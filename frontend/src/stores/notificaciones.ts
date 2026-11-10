import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import type { BadgeTone, IconName } from '@/ui'

/** Notificación tal como la devuelve `GET /notifications`. */
export interface NotificacionApi {
  id: string
  kind: string
  title: string
  detail: string
  link: string | null
  createdAt: string
  readAt: string | null
}

/** Icono y color de cada tipo de aviso. */
export const avisoMeta: Record<string, { icon: IconName; tone: BadgeTone }> = {
  tarea: { icon: 'clipboard-list', tone: 'accent' },
  entrega: { icon: 'upload', tone: 'info' },
  revision: { icon: 'message-square', tone: 'warning' },
  asignacion: { icon: 'user-check', tone: 'primary' },
  jurado: { icon: 'scale', tone: 'violet' },
  informe: { icon: 'file-text', tone: 'primary' },
  sustentacion: { icon: 'calendar-check', tone: 'teal' },
  acta: { icon: 'award', tone: 'success' },
  reunion: { icon: 'users', tone: 'teal' },
  estado: { icon: 'workflow', tone: 'accent' },
  dictamen: { icon: 'award', tone: 'violet' },
}
export const avisoPorDefecto = { icon: 'bell' as IconName, tone: 'neutral' as BadgeTone }

const hace = (minutos: number) => new Date(Date.now() - minutos * 60_000).toISOString()

/** Cada cuánto se consultan avisos nuevos con la sesión abierta. */
const INTERVALO_MS = 60_000

export const useNotificacionesStore = defineStore('notificaciones', () => {
  const items = ref<NotificacionApi[]>(
    backendEnabled
      ? []
      : [
          { id: 'n1', kind: 'revision', title: 'Entrega con observaciones', detail: 'Capítulo III · Marco teórico', link: '/tareas', createdAt: hace(20), readAt: null },
          { id: 'n2', kind: 'sustentacion', title: 'Sustentación programada', detail: 'EXP-2026-0188 · 14 nov. 2026, 10:00 · Auditorio A', link: '/agenda', createdAt: hace(120), readAt: null },
          { id: 'n3', kind: 'reunion', title: 'Nueva reunión: Seguimiento', detail: 'Mañana, 10:00 · Oficina de asesoría', link: '/agenda', createdAt: hace(60 * 26), readAt: hace(60 * 20) },
        ],
  )
  const noLeidasApi = ref(0)
  const noLeidas = computed(() => (backendEnabled ? noLeidasApi.value : items.value.filter((n) => !n.readAt).length))

  let timer: number | undefined

  async function cargar() {
    if (!backendEnabled) return
    try {
      const { data } = await api.get<{ data: NotificacionApi[]; unread: number }>('/notifications', { params: { limit: 20 } })
      items.value = data.data
      noLeidasApi.value = data.unread
    } catch {
      /* sin avisos: la campana queda como estaba */
    }
  }

  /** Empieza a consultar avisos nuevos periódicamente (y cuando la pestaña vuelve a estar visible). */
  function iniciar() {
    if (!backendEnabled || timer !== undefined) return
    void cargar()
    timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void cargar()
    }, INTERVALO_MS)
    document.addEventListener('visibilitychange', alVolver)
  }

  function alVolver() {
    if (document.visibilityState === 'visible') void cargar()
  }

  function detener() {
    if (timer !== undefined) window.clearInterval(timer)
    timer = undefined
    document.removeEventListener('visibilitychange', alVolver)
    items.value = backendEnabled ? [] : items.value
    noLeidasApi.value = 0
  }

  async function marcarLeida(id: string) {
    const n = items.value.find((x) => x.id === id)
    if (!n || n.readAt) return
    n.readAt = new Date().toISOString()
    if (!backendEnabled) return
    noLeidasApi.value = Math.max(0, noLeidasApi.value - 1)
    try {
      await api.post(`/notifications/${id}/read`)
    } catch {
      /* se corrige en la próxima consulta */
    }
  }

  async function marcarTodas() {
    const ahora = new Date().toISOString()
    for (const n of items.value) n.readAt ??= ahora
    if (!backendEnabled) return
    noLeidasApi.value = 0
    try {
      await api.post('/notifications/read-all')
    } catch {
      void cargar()
    }
  }

  return { items, noLeidas, cargar, iniciar, detener, marcarLeida, marcarTodas }
})
