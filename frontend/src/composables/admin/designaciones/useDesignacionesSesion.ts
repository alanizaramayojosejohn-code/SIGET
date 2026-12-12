import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import type { TimelineItem } from '@/ui'

/** Historial y contador de las designaciones hechas en esta sesión. */
export function useDesignacionesSesion() {
  const auth = useAuthStore()

  const actor = computed(() => auth.user?.name ?? 'Coordinación')
  const sessionCount = ref(0)

  // ── Historial ──────────────────────────────────────────────

  const history = ref<TimelineItem[]>([])

  return { actor, sessionCount, history }
}

export type DesignacionesSesion = ReturnType<typeof useDesignacionesSesion>
