import { computed, ref, type Ref } from 'vue'
import { aLineaDeTiempo, type AuditoriaApi } from '@/lib/historial'
import { listarAuditoria } from '@/services/auditoria.service'
import { useAuthStore } from '@/stores/auth'
import type { TimelineItem } from '@/ui'

const RECIENTES = 10

/**
 * Designaciones recientes y contador de hoy. Se leen de la Auditoría (altas de tutores y de
 * miembros del tribunal), así que sobreviven a recargar la página y a otros administradores.
 */
export function useDesignacionesSesion(codigosTesis: Ref<Map<string, string>>) {
  const auth = useAuthStore()

  const actor = computed(() => auth.user?.nombre ?? 'Coordinación')
  const cantidadSesiones = ref(0)
  const history = ref<TimelineItem[]>([])

  const esHoy = (iso: string) => new Date(iso).toDateString() === new Date().toDateString()

  /** Antepone el código del expediente para que cada fila diga a qué tesis corresponde. */
  function rotular(entrada: AuditoriaApi, item: TimelineItem): TimelineItem {
    const codigo = entrada.tesisId ? codigosTesis.value.get(entrada.tesisId) : undefined
    if (!codigo) return item
    return { ...item, title: `${item.title} · ${codigo}` }
  }

  /** Vuelve a leer la auditoría; si falla, conserva lo que ya se mostraba. */
  async function cargarRecientes() {
    try {
      const [tutores, jurado] = await Promise.all([
        listarAuditoria({ entidad: 'tesis_tutores', accion: 'crear', limite: 20 }),
        listarAuditoria({ entidad: 'miembros_jurado', accion: 'crear', limite: 30 }),
      ])
      const entradas = [...tutores.elementos, ...jurado.elementos].sort((a, b) => b.en.localeCompare(a.en))
      cantidadSesiones.value = entradas.filter((e) => esHoy(e.en)).length
      const recientes = entradas.slice(0, RECIENTES)
      const lineas = aLineaDeTiempo(recientes)
      history.value = lineas.map((item, i) => rotular(recientes[i], item))
    } catch {
      /* el historial es informativo: no bloquea la pantalla */
    }
  }

  return { actor, cantidadSesiones, history, cargarRecientes }
}

export type DesignacionesSesion = ReturnType<typeof useDesignacionesSesion>
