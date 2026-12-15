import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { BadgeTone, IconName } from '@/ui'
import type { NotificacionApi } from '@/models/notificacion.model'
import {
  listarNotificaciones,
  marcarNotificacionLeida,
  marcarTodasLeidas,
} from '@/services/notificaciones.service'

export type { NotificacionApi } from '@/models/notificacion.model'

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

/** Cada cuánto se consultan avisos nuevos con la sesión abierta. */
const INTERVALO_MS = 60_000

export const useNotificacionesStore = defineStore('notificaciones', () => {
  const items = ref<NotificacionApi[]>([])
  const noLeidasApi = ref(0)
  const noLeidas = computed(() => noLeidasApi.value)

  let timer: number | undefined

  async function cargar() {
    try {
      const data = await listarNotificaciones()
      items.value = data.datos
      noLeidasApi.value = data.noLeidas
    } catch {
      /* sin avisos: la campana queda como estaba */
    }
  }

  /** Empieza a consultar avisos nuevos periódicamente (y cuando la pestaña vuelve a estar visible). */
  function iniciar() {
    if (timer !== undefined) return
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
    items.value = []
    noLeidasApi.value = 0
  }

  async function marcarLeida(id: string) {
    const n = items.value.find((x) => x.id === id)
    if (!n || n.leidaEn) return
    n.leidaEn = new Date().toISOString()
    noLeidasApi.value = Math.max(0, noLeidasApi.value - 1)
    try {
      await marcarNotificacionLeida(id)
    } catch {
      /* se corrige en la próxima consulta */
    }
  }

  async function marcarTodas() {
    const ahora = new Date().toISOString()
    for (const n of items.value) n.leidaEn ??= ahora
    noLeidasApi.value = 0
    try {
      await marcarTodasLeidas()
    } catch {
      void cargar()
    }
  }

  return { items, noLeidas, cargar, iniciar, detener, marcarLeida, marcarTodas }
})
