import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import type { UserRole } from '@/ui'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    /** No requiere sesión iniciada; oculta el AppShell (sidebar/header). */
    public?: boolean
    /** Requiere sesión pero se muestra sin el AppShell (p. ej. cambio de contraseña). */
    bare?: boolean
    /** Panel propio de este rol: solo accesible si coincide con el rol de la sesión. */
    role?: UserRole
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/login',
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { title: 'Iniciar sesión', public: true },
  },
  {
    path: '/cambiar-clave',
    name: 'cambiar-clave',
    component: () => import('@/views/ChangePasswordView.vue'),
    meta: { title: 'Cambiar contraseña', bare: true },
  },
  {
    path: '/universitario',
    name: 'panel-universitario',
    component: () => import('@/views/PanelEstudianteView.vue'),
    meta: { title: 'Mi tesis', role: 'universitario' },
  },
  {
    path: '/docente',
    name: 'panel-docente',
    component: () => import('@/views/PanelAsesorView.vue'),
    meta: { title: 'Panel del asesor', role: 'docente' },
  },
  {
    path: '/jurado',
    name: 'panel-jurado',
    component: () => import('@/views/PanelJuradoView.vue'),
    meta: { title: 'Panel del jurado', role: 'jurado' },
  },
  {
    path: '/administrador',
    name: 'panel-administrador',
    component: () => import('@/views/PanelAdministradorView.vue'),
    meta: { title: 'Panel', role: 'administrador' },
  },
  {
    path: '/tesis',
    name: 'tesis',
    component: () => import('@/views/TesisListView.vue'),
    meta: { title: 'Tesis' },
  },
  {
    path: '/tesis/:id',
    name: 'tesis-detalle',
    component: () => import('@/views/TesisDetalleView.vue'),
    meta: { title: 'Expediente' },
  },
  {
    path: '/tesis/:id/documentos',
    name: 'documentos-etapa',
    component: () => import('@/views/DocumentosEtapaView.vue'),
    meta: { title: 'Documentos de etapa' },
  },
  {
    path: '/gestion/sustentaciones',
    name: 'gestion-sustentaciones',
    component: () => import('@/views/SustentacionesGestionView.vue'),
    meta: { title: 'Defensas' },
  },
  {
    path: '/gestion/actas',
    name: 'gestion-actas',
    component: () => import('@/views/SustentacionesGestionView.vue'),
    meta: { title: 'Actas' },
  },
  {
    path: '/designaciones',
    name: 'designaciones',
    component: () => import('@/views/DesignacionesView.vue'),
    meta: { title: 'Designaciones' },
  },
  {
    path: '/cronograma',
    name: 'cronograma',
    component: () => import('@/views/CronogramaView.vue'),
    meta: { title: 'Cronograma' },
  },
  {
    path: '/agenda',
    name: 'agenda',
    component: () => import('@/views/AgendaView.vue'),
    meta: { title: 'Agenda' },
  },
  {
    path: '/tareas',
    name: 'tareas',
    component: () => import('@/views/TareasEstudianteView.vue'),
    meta: { title: 'Mis tareas', role: 'universitario' },
  },
  {
    path: '/tareas/:id',
    name: 'tarea-detalle',
    component: () => import('@/views/TareaDetalleView.vue'),
    meta: { title: 'Detalle de la tarea', role: 'universitario' },
  },
  {
    path: '/informe-final',
    name: 'informe-final',
    component: () => import('@/views/InformeFinalView.vue'),
    meta: { title: 'Informe final', role: 'universitario' },
  },
  {
    path: '/tutores',
    name: 'tutores',
    component: () => import('@/views/TutoresView.vue'),
    meta: { title: 'Mis tutores', role: 'universitario' },
  },
  {
    path: '/tutores/:id',
    name: 'tutor-panel',
    component: () => import('@/views/TutorPanelView.vue'),
    meta: { title: 'Panel del tutor', role: 'universitario' },
  },
  {
    path: '/mis-estudiantes',
    name: 'mis-estudiantes',
    component: () => import('@/views/EstudiantesAsesorView.vue'),
    meta: { title: 'Mis estudiantes', role: 'docente' },
  },
  {
    path: '/mis-estudiantes/:id',
    name: 'estudiante-panel',
    component: () => import('@/views/EstudiantePanelAsesorView.vue'),
    meta: { title: 'Panel del estudiante', role: 'docente' },
  },
  {
    path: '/tesis-asignadas',
    name: 'tesis-asignadas',
    component: () => import('@/views/TesisJuradoView.vue'),
    meta: { title: 'Tesis asignadas', role: 'jurado' },
  },
  {
    path: '/evaluaciones/:id',
    name: 'evaluacion',
    component: () => import('@/views/EvaluacionJuradoView.vue'),
    meta: { title: 'Evaluación', role: 'jurado' },
  },
  {
    path: '/sustentaciones',
    name: 'sustentaciones',
    component: () => import('@/views/SustentacionesJuradoView.vue'),
    meta: { title: 'Defensas', role: 'jurado' },
  },
  {
    path: '/actas',
    name: 'actas',
    component: () => import('@/views/ActasJuradoView.vue'),
    meta: { title: 'Actas', role: 'jurado' },
  },
  {
    path: '/entregas',
    name: 'entregas',
    component: () => import('@/views/TareasAsesorView.vue'),
    meta: { title: 'Entregas', role: 'docente' },
  },
  {
    path: '/revision',
    name: 'revision',
    component: () => import('@/views/RevisionView.vue'),
    meta: { title: 'Revisión', role: 'docente' },
  },
  {
    path: '/usuarios',
    name: 'usuarios',
    component: () => import('@/views/UsuariosView.vue'),
    meta: { title: 'Usuarios y roles' },
  },
  {
    path: '/reportes',
    name: 'reportes',
    component: () => import('@/views/ReportesView.vue'),
    meta: { title: 'Reportes', role: 'administrador' },
  },
  {
    path: '/catalogos',
    name: 'catalogos',
    component: () => import('@/views/CatalogosView.vue'),
    meta: { title: 'Catálogos', role: 'administrador' },
  },
  {
    path: '/auditoria',
    name: 'auditoria',
    component: () => import('@/views/AuditoriaView.vue'),
    meta: { title: 'Auditoría', role: 'administrador' },
  },
  {
    path: '/perfil',
    name: 'perfil',
    component: () => import('@/views/PerfilView.vue'),
    meta: { title: 'Mi perfil' },
  },
  {
    path: '/ui',
    name: 'ui-showcase',
    component: () => import('@/views/ShowcaseView.vue'),
    meta: { title: 'Sistema de diseño' },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.init()

  if (to.meta.public) {
    if (auth.isAuthenticated && to.name === 'login') return { path: `/${auth.user!.role}` }
    return true
  }

  if (!auth.isAuthenticated) return { path: '/login' }

  // Con contraseña provisional solo se puede cambiarla; después, esa pantalla ya no tiene sentido.
  const pending = Boolean(auth.user!.mustChangePassword)
  if (pending && to.name !== 'cambiar-clave') return { name: 'cambiar-clave' }
  if (!pending && to.name === 'cambiar-clave') return { path: `/${auth.user!.role}` }

  // El panel de cada rol solo es visible para la sesión de ese mismo rol.
  if (to.meta.role && to.meta.role !== auth.user!.role) return { path: `/${auth.user!.role}` }

  return true
})

router.afterEach((to) => {
  const title = to.meta.title
  document.title = title ? `${title} · SIGET` : 'SIGET · Sistema de Gestión de Tesis'
})

export default router
