import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import type { RolUsuario } from '@/ui'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    /** No requiere sesión iniciada; oculta el AppShell (sidebar/header). */
    public?: boolean
    /** Requiere sesión pero se muestra sin el AppShell (p. ej. cambio de contraseña). */
    bare?: boolean
    /** Panel propio de este rol: solo accesible si coincide con el rol de la sesión. */
    role?: RolUsuario
    /** Pantalla compartida por varios roles: solo accesible para los que se listan. */
    roles?: RolUsuario[]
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
    path: '/elegir-rol',
    name: 'elegir-rol',
    component: () => import('@/views/ElegirRolView.vue'),
    meta: { title: 'Elegir rol', bare: true },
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
    meta: { title: 'Panel del tribunal', role: 'jurado' },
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
    meta: { title: 'Proyectos de grado', roles: ['administrador'] },
  },
  {
    path: '/tesis/:id',
    name: 'tesis-detalle',
    component: () => import('@/views/TesisDetalleView.vue'),
    meta: { title: 'Expediente', roles: ['docente', 'jurado', 'administrador'] },
  },
  {
    path: '/tesis/:id/documentos',
    name: 'documentos-etapa',
    component: () => import('@/views/DocumentosEtapaView.vue'),
    meta: { title: 'Documentos de etapa', roles: ['jurado', 'administrador'] },
  },
  {
    path: '/gestion/sustentaciones',
    name: 'gestion-sustentaciones',
    component: () => import('@/views/SustentacionesGestionView.vue'),
    meta: { title: 'Defensas', roles: ['administrador'] },
  },
  {
    path: '/gestion/actas',
    name: 'gestion-actas',
    component: () => import('@/views/SustentacionesGestionView.vue'),
    meta: { title: 'Actas', roles: ['administrador'] },
  },
  {
    path: '/designaciones',
    name: 'designaciones',
    component: () => import('@/views/DesignacionesView.vue'),
    meta: { title: 'Designaciones', role: 'administrador' },
  },
  {
    // La vista Cronograma se fusionó en Defensas: se conserva la URL antigua y el `?tesis`.
    path: '/cronograma',
    redirect: (to) => ({ path: '/gestion/sustentaciones', query: to.query }),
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
    meta: { title: 'Avances', role: 'universitario' },
  },
  {
    path: '/tareas/:id',
    name: 'tarea-detalle',
    component: () => import('@/views/TareaDetalleView.vue'),
    meta: { title: 'Detalle de la tarea', role: 'universitario' },
  },
  {
    path: '/mi-proyecto',
    name: 'mi-proyecto',
    component: () => import('@/views/MiProyectoView.vue'),
    meta: { title: 'Mi proyecto', role: 'universitario' },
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
    meta: { title: 'Proyectos asignados', role: 'jurado' },
  },
  {
    path: '/sustentaciones',
    name: 'sustentaciones',
    component: () => import('@/views/SustentacionesJuradoView.vue'),
    meta: { title: 'Defensas', role: 'jurado' },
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
    meta: { title: 'Usuarios y roles', roles: ['administrador'] },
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
    meta: { title: 'Sistema de diseño', roles: ['administrador'] },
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
    if (auth.estaAutenticado && to.name === 'login') return { path: auth.homePath }
    return true
  }

  if (!auth.estaAutenticado) return { path: '/login' }

  // Con contraseña provisional solo se puede cambiarla; después, esa pantalla ya no tiene sentido.
  const pending = Boolean(auth.user!.debeCambiarPassword)
  if (pending && to.name !== 'cambiar-clave') return { name: 'cambiar-clave' }
  if (!pending && to.name === 'cambiar-clave') return { path: auth.homePath }

  // Con varios roles, nada se abre hasta elegir con cuál se actúa; con uno solo, el selector sobra.
  if (auth.requiereElegirRol && to.name !== 'elegir-rol') return { name: 'elegir-rol' }
  if (!auth.requiereElegirRol && to.name === 'elegir-rol' && auth.user!.roles.length < 2) return { path: auth.homePath }

  // El panel de cada rol solo es visible para la sesión de ese mismo rol.
  if (to.meta.role && to.meta.role !== auth.user!.rol) return { path: `/${auth.user!.rol}` }
  // Las pantallas compartidas solo se abren a los roles que las usan (p. ej. el estudiante no ve el cronograma).
  if (to.meta.roles && !to.meta.roles.includes(auth.user!.rol)) return { path: `/${auth.user!.rol}` }

  return true
})

router.afterEach((to) => {
  const title = to.meta.title
  document.title = title ? `${title} · SIGET` : 'SIGET · Sistema de Gestión de Tesis'
})

export default router
