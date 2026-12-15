import { computed, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import type { Crumb, IconName, TabItem } from '@/ui'
import { columnasAsesor, columnasJurado } from './designaciones/designaciones.utils'
import { useAsignarAsesor } from './designaciones/useAsignarAsesor'
import { useAsignarTutorLote } from './designaciones/useAsignarTutorLote'
import { useDesignacionesDatos } from './designaciones/useDesignacionesDatos'
import { useDesignacionesSesion } from './designaciones/useDesignacionesSesion'
import { useDesignarJurado } from './designaciones/useDesignarJurado'

/**
 * Designaciones: asigna asesores a propuestas nuevas y designa jurados a los expedientes
 * con informe listo, con la carga docente y el historial de la sesión.
 */
export function useDesignaciones() {
  const auth = useAuthStore()

  const datos = useDesignacionesDatos()
  const { advisors, jurors, capacity, withoutQuota, asesoresPendientes, juradosPendientes, estudiantesAsignacion } = datos

  // Historial y contador de hoy: salen de la Auditoría. Se leen cuando ya hay códigos de tesis para rotularlos.
  const sesion = useDesignacionesSesion(datos.codigosTesis)
  const { history, cantidadSesiones } = sesion
  watch(
    () => datos.loading.value,
    (cargando) => {
      if (!cargando) void sesion.cargarRecientes()
    },
    { immediate: true },
  )

  /** Lo comparten los modales de asesor y de jurado: solo uno guarda a la vez. */
  const saving = ref(false)

  const asesor = useAsignarAsesor({ ...sesion, advisors, asesoresPendientes, saving })
  const lote = useAsignarTutorLote({
    ...sesion,
    advisors,
    asesoresPendientes,
    estudiantesAsignacion,
    opcionesAsesor: asesor.opcionesAsesor,
  })
  const jurado = useDesignarJurado({ ...sesion, jurors, juradosPendientes, saving })

  // ── Alcance ────────────────────────────────────────────────

  type Scope = 'asesores' | 'jurados'
  const scope = ref<Scope>('asesores')

  const tabs = computed<TabItem[]>(() => [
    { value: 'asesores', label: 'Asesores', icon: 'user-check', count: asesoresPendientes.value.length },
    { value: 'jurados', label: 'Jurados', icon: 'scale', count: juradosPendientes.value.length },
  ])

  const stats = computed(() => [
    {
      label: 'Propuestas sin asesor',
      value: asesoresPendientes.value.length,
      icon: 'user-plus' as IconName,
      tone: asesoresPendientes.value.length ? 'warning' as const : 'neutral' as const,
    },
    {
      label: 'Expedientes sin jurado',
      value: juradosPendientes.value.length,
      icon: 'scale' as IconName,
      tone: juradosPendientes.value.length ? 'warning' as const : 'neutral' as const,
    },
    {
      label: 'Docentes sin cupo',
      value: withoutQuota.value,
      icon: 'user-check' as IconName,
      tone: withoutQuota.value ? 'danger' as const : 'neutral' as const,
      hint: `Tope de ${capacity.value} tesis por docente`,
    },
    {
      label: 'Designaciones de hoy',
      hint: 'Según Auditoría',
      value: cantidadSesiones.value,
      icon: 'check-circle' as IconName,
      tone: 'success' as const,
    },
  ])

  const crumbs = computed<Crumb[]>(() => [
    { label: 'Panel', to: `/${auth.user?.rol ?? 'administrador'}`, icon: 'layout-dashboard' },
    { label: 'Designaciones' },
  ])

  return {
    capacity,
    asesoresPendientes,
    juradosPendientes,
    loading: datos.loading,
    errorDeCarga: datos.errorDeCarga,
    scope,
    tabs,
    stats,
    history,
    saving,
    ...asesor,
    ...lote,
    ...jurado,
    columnasAsesor,
    columnasJurado,
    crumbs,
  }
}
