import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/panel',
  },
  {
    path: '/panel',
    name: 'panel',
    component: () => import('@/views/PanelView.vue'),
    meta: { title: 'Panel' },
  },
  {
    path: '/tesis',
    name: 'tesis',
    component: () => import('@/views/TesisListView.vue'),
    meta: { title: 'Tesis' },
  },
  {
    path: '/usuarios',
    name: 'usuarios',
    component: () => import('@/views/UsuariosView.vue'),
    meta: { title: 'Usuarios y roles' },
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

router.afterEach((to) => {
  const title = to.meta.title as string | undefined
  document.title = title ? `${title} · SIGET` : 'SIGET · Sistema de Gestión de Tesis'
})

export default router
