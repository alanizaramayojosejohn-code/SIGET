<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { avisoMeta, avisoPorDefecto, useNotificacionesStore, type NotificacionApi } from '@/stores/notificaciones'
import {
  UiAvatar,
  UiBadge,
  UiDropdown,
  UiIcon,
  UiIconButton,
  UiInput,
  UiLogo,
  UiThemeToggle,
  UiTooltip,
  cn,
  metaRol,
  type DropdownItem,
  formatRelative,
} from '@/ui'
import type { RolUsuario } from '@/models/usuario.model'
import type { NavSection } from '@/models/vistas.model'

const router = useRouter()
const auth = useAuthStore()

const nombreUsuario = computed(() => auth.user?.nombre ?? '')
const rolUsuario = computed(() => auth.user?.rol ?? 'administrador')
const correoUsuario = computed(() => auth.user?.correo ?? '')

const collapsed = ref(false)

/** Activo también en sus subrutas (p. ej. /tesis/123 marca «Tesis»). */
const route = useRoute()
const estaActivo = (to?: string) =>
  !!to && (route.path === to || (to !== `/${rolUsuario.value}` && route.path.startsWith(`${to}/`)))

/** El encabezado gana sombra solo cuando el contenido pasa por debajo. */
const scrolled = ref(false)
const alDesplazar = () => (scrolled.value = window.scrollY > 4)
onMounted(() => window.addEventListener('scroll', alDesplazar, { passive: true }))
onUnmounted(() => window.removeEventListener('scroll', alDesplazar))
const movilAbierto = ref(false)
const search = ref('')

const seccionesPorRol: NavSection[] = [
  {
    title: 'Principal',
    links: [
      { label: 'Panel', icon: 'layout-dashboard' },
      { label: 'Proyectos de grado', icon: 'book-open', to: '/tesis', roles: ['administrador'] },
      { label: 'Proyectos asignados', icon: 'book-open', to: '/tesis-asignadas', roles: ['jurado'] },
    ],
  },
  {
    title: 'Seguimiento',
    links: [
      { label: 'Mis estudiantes', icon: 'users', to: '/mis-estudiantes', roles: ['docente'] },
      { label: 'Mi proyecto', icon: 'file-text', to: '/mi-proyecto', roles: ['universitario'] },
      { label: 'Avances', icon: 'clipboard-list', to: '/tareas', roles: ['universitario'] },
      { label: 'Entregas', icon: 'clipboard-list', to: '/entregas', roles: ['docente'] },
      { label: 'Agenda', icon: 'calendar-check', to: '/agenda' },
      { label: 'Revisión', icon: 'inbox', to: '/revision', roles: ['docente'] },
    ],
  },
  {
    title: 'Tribunales',
    links: [
      { label: 'Designaciones', icon: 'scale', to: '/designaciones', roles: ['administrador'] },
      { label: 'Defensas', icon: 'calendar-check', to: '/gestion/sustentaciones', roles: ['administrador'] },
      { label: 'Defensas', icon: 'calendar-check', to: '/sustentaciones', roles: ['jurado'] },
      { label: 'Actas', icon: 'award', to: '/gestion/actas', roles: ['administrador'] },
    ],
  },
  {
    title: 'Administración',
    links: [
      { label: 'Usuarios y roles', icon: 'users', to: '/usuarios', roles: ['administrador'] },
      { label: 'Catálogos', icon: 'tag', to: '/catalogos', roles: ['administrador'] },
      { label: 'Reportes', icon: 'bar-chart', to: '/reportes', roles: ['administrador'] },
      { label: 'Auditoría', icon: 'history', to: '/auditoria', roles: ['administrador'] },
    ],
  },
]

const sections = computed<NavSection[]>(() =>
  seccionesPorRol
    .map((section) => ({
      ...section,
      links: section.links
        .filter((link) => !link.roles || link.roles.includes(rolUsuario.value))
        .map((link) => (link.label === 'Panel' ? { ...link, to: `/${rolUsuario.value}` } : link)),
    }))
    .filter((section) => section.links.length > 0),
)

const role = computed(() => metaRol[rolUsuario.value])

/** Otros roles de la cuenta, para cambiar sin cerrar sesión. */
const otrosRoles = computed(() => (auth.user?.roles ?? []).filter((r) => r !== rolUsuario.value))

const menuUsuario = computed<DropdownItem[]>(() => [
  { header: 'Sesión' },
  { label: 'Mi perfil', icon: 'user', value: 'profile' },
  { label: 'Preferencias', icon: 'settings', value: 'profile' },
  ...(otrosRoles.value.length
    ? [
        { divider: true },
        { header: 'Cambiar de rol' },
        ...otrosRoles.value.map((r) => ({
          label: `Ingresar como ${metaRol[r].label.toLowerCase()}`,
          icon: metaRol[r].icon,
          value: `switch:${r}`,
        })),
      ]
    : []),
  { divider: true },
  { label: 'Cerrar sesión', icon: 'log-out', danger: true, value: 'logout' },
])

async function alElegirMenuUsuario(item: DropdownItem) {
  const value = String(item.value ?? '')
  if (value.startsWith('switch:')) {
    await auth.elegirRol(value.slice(7) as RolUsuario)
    router.push(auth.homePath)
    return
  }
  if (item.value === 'profile') router.push('/perfil')
  if (item.value === 'logout') {
    auth.logout()
    router.push('/login')
  }
}

// ── Notificaciones ─────────────────────────────────────────
const avisos = useNotificacionesStore()
const bell = ref<{ close: () => void } | null>(null)

onMounted(() => avisos.iniciar())
onUnmounted(() => avisos.detener())

function abrirAviso(n: NotificacionApi) {
  void avisos.marcarLeida(n.id)
  bell.value?.close()
  if (n.enlace) router.push(n.enlace)
}
</script>

<template>
  <div class="bg-ambient flex min-h-dvh">
    <!-- ── Barra lateral ──────────────────────────────── -->
    <aside
      :class="
        cn(
          'fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-border bg-surface/85 backdrop-blur-xl transition-[width,transform] duration-300 ease-[var(--ease-snap)]',
          'lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0',
          collapsed ? 'w-[72px]' : 'w-[264px]',
          movilAbierto ? 'translate-x-0 shadow-xl' : '-translate-x-full',
        )
      "
    >
      <div
        :class="
          cn(
            'flex h-16 shrink-0 items-center border-b border-border-subtle',
            collapsed ? 'justify-center px-3' : 'justify-between px-4',
          )
        "
      >
        <UiLogo :variant="collapsed ? 'mark' : 'full'" size="md" />
        <UiIconButton
          v-if="!collapsed"
          icon="panel-left"
          label="Contraer menú"
          size="sm"
          class="hidden lg:inline-flex"
          @click="collapsed = true"
        />
      </div>

      <nav class="flex-1 overflow-y-auto px-3 py-4">
        <div v-for="section in sections" :key="section.title" class="mb-5 last:mb-0">
          <p
            v-if="!collapsed"
            class="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-[0.08em] text-text-subtle uppercase"
          >
            {{ section.title }}
          </p>
          <div v-else class="mx-auto mb-2 h-px w-6 bg-border" />

          <ul class="flex flex-col gap-0.5">
            <li v-for="link in section.links" :key="link.label">
              <UiTooltip v-if="collapsed" :content="link.label" side="right">
                <component
                  :is="link.to ? 'router-link' : 'button'"
                  :to="link.to"
                  type="button"
                  :class="
                    cn(
                      'relative grid size-11 place-items-center rounded-xl transition-colors',
                      estaActivo(link.to)
                        ? 'bg-primary-soft text-primary-soft-fg'
                        : 'text-text-muted hover:bg-surface-3 hover:text-text',
                    )
                  "
                >
                  <UiIcon :name="link.icon" :size="18" />
                  <span
                    v-if="link.badge"
                    class="absolute top-1.5 right-1.5 size-2 rounded-full bg-danger ring-2 ring-surface"
                  />
                </component>
              </UiTooltip>

              <component
                v-else
                :is="link.to ? 'router-link' : 'button'"
                :to="link.to"
                type="button"
                :class="
                  cn(
                    'group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-[13.5px] font-medium transition-[background-color,color,box-shadow] duration-200',
                    estaActivo(link.to)
                      ? 'bg-gradient-to-r from-primary-soft to-accent-soft/60 text-primary-soft-fg shadow-[inset_0_0_0_1px_rgb(from_var(--accent)_r_g_b/0.12)]'
                      : 'text-text-muted hover:bg-surface-3 hover:text-text',
                  )
                "
              >
                <Transition
                  enter-active-class="transition-[transform,opacity] duration-300 ease-[var(--ease-premium)]"
                  enter-from-class="scale-y-0 opacity-0"
                >
                  <span
                    v-if="estaActivo(link.to)"
                    class="absolute inset-y-2 left-0 w-1 origin-center rounded-full bg-gradient-to-b from-accent to-primary shadow-[0_0_10px_rgb(from_var(--accent)_r_g_b/0.6)]"
                  />
                </Transition>
                <UiIcon
                  :name="link.icon"
                  :size="17"
                  :class="
                    cn(
                      'shrink-0 transition-transform duration-300 ease-[var(--ease-premium)] group-hover:translate-x-0.5',
                      estaActivo(link.to) && 'text-accent',
                    )
                  "
                />
                <span class="flex-1 truncate text-left">{{ link.label }}</span>
                <UiBadge v-if="link.badge" tone="danger" size="sm">{{ link.badge }}</UiBadge>
              </component>
            </li>
          </ul>
        </div>
      </nav>

      <div :class="cn('shrink-0 border-t border-border-subtle p-3', collapsed && 'px-2')">
        <button
          v-if="collapsed"
          type="button"
          class="mx-auto grid size-10 place-items-center rounded-xl text-text-muted transition-colors hover:bg-surface-3 hover:text-text"
          title="Expandir menú"
          @click="collapsed = false"
        >
          <UiIcon name="chevrons-right" :size="17" />
        </button>

        <div
          v-else
          class="flex items-center gap-2.5 rounded-xl bg-surface-2 p-2.5 ring-1 ring-border-subtle"
        >
          <UiAvatar :name="nombreUsuario" size="sm" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-[12.5px] font-semibold text-text">{{ nombreUsuario }}</p>
            <p class="truncate text-[11px] text-text-subtle">{{ role.label }}</p>
          </div>
        </div>
      </div>
    </aside>

    <!-- Velo para móvil -->
    <Transition name="fade">
      <div
        v-if="movilAbierto"
        class="fixed inset-0 z-30 bg-overlay backdrop-blur-[2px] lg:hidden"
        @click="movilAbierto = false"
      />
    </Transition>

    <!-- ── Contenido ──────────────────────────────────── -->
    <div class="flex min-w-0 flex-1 flex-col">
      <header
        :class="
          cn(
            'glass sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 border-b px-4 transition-[box-shadow,border-color] duration-300 sm:px-6',
            scrolled ? 'border-border shadow-[0_8px_24px_-16px_rgb(var(--shadow-color)/0.35)]' : 'border-transparent',
          )
        "
      >
        <UiIconButton
          icon="menu"
          label="Abrir menú"
          class="lg:hidden"
          @click="movilAbierto = true"
        />

        <div class="hidden w-full max-w-sm md:block">
          <UiInput
            v-model="search"
            placeholder="Buscar tesis, estudiante o expediente…"
            icon="search"
            size="sm"
          >
            <template #suffix>
              <kbd
                class="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-text-subtle"
              >
                Ctrl K
              </kbd>
            </template>
          </UiInput>
        </div>

        <div class="flex flex-1 items-center justify-end gap-1">
          <UiIconButton icon="search" label="Buscar" class="md:hidden" />

          <UiDropdown ref="bell" align="end" width="w-[22rem]" label="Notificaciones">
            <template #trigger>
              <button
                type="button"
                class="relative grid size-9.5 place-items-center rounded-lg text-text-muted transition-colors hover:bg-surface-3 hover:text-text"
                :aria-label="avisos.noLeidas ? `Notificaciones: ${avisos.noLeidas} sin leer` : 'Notificaciones'"
              >
                <UiIcon name="bell" :size="17" />
                <span
                  v-if="avisos.noLeidas"
                  class="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[9.5px] leading-4 font-bold text-white ring-2 ring-surface"
                >
                  {{ avisos.noLeidas > 9 ? '9+' : avisos.noLeidas }}
                </span>
              </button>
            </template>

            <div class="flex items-center justify-between px-2.5 py-2">
              <p class="text-[13px] font-semibold text-text">Notificaciones</p>
              <button
                v-if="avisos.noLeidas"
                type="button"
                class="text-[11.5px] font-medium text-accent hover:underline"
                @click="avisos.marcarTodas()"
              >
                Marcar como leídas
              </button>
            </div>
            <div class="my-1 h-px bg-border-subtle" />

            <ul v-if="avisos.items.length" class="flex max-h-80 flex-col gap-0.5 overflow-y-auto">
              <li v-for="n in avisos.items" :key="n.id">
                <button
                  type="button"
                  :class="[
                    'flex w-full gap-2.5 rounded-lg p-2.5 text-left transition-colors hover:bg-surface-3',
                    !n.leidaEn && 'bg-accent-soft/40',
                  ]"
                  @click="abrirAviso(n)"
                >
                  <UiBadge
                    :tone="(avisoMeta[n.tipo] ?? avisoPorDefecto).tone"
                    size="sm"
                    class="mt-0.5 size-6 justify-center px-0!"
                  >
                    <UiIcon :name="(avisoMeta[n.tipo] ?? avisoPorDefecto).icon" :size="12" />
                  </UiBadge>
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center gap-1.5 text-[12.5px] font-semibold text-text">
                      <span class="min-w-0 flex-1">{{ n.titulo }}</span>
                      <span v-if="!n.leidaEn" class="size-1.5 shrink-0 rounded-full bg-accent" aria-label="Sin leer" />
                    </span>
                    <span v-if="n.detalle" class="mt-0.5 block text-[11.5px] leading-relaxed text-text-muted">
                      {{ n.detalle }}
                    </span>
                    <span class="mt-1 block text-[10.5px] text-text-subtle">{{ formatRelative(n.creadoEn) }}</span>
                  </span>
                </button>
              </li>
            </ul>
            <p v-else class="px-2.5 py-6 text-center text-[12.5px] text-text-subtle">No tienes notificaciones.</p>
          </UiDropdown>

          <UiThemeToggle />

          <span class="mx-1 h-6 w-px bg-border" />

          <UiDropdown align="end" :items="menuUsuario" label="Cuenta" @select="alElegirMenuUsuario">
            <template #trigger>
              <button
                type="button"
                class="flex items-center gap-2 rounded-xl py-1 pr-2 pl-1 transition-colors hover:bg-surface-3"
              >
                <UiAvatar :name="nombreUsuario" size="sm" />
                <span class="hidden min-w-0 text-left sm:block">
                  <span class="block max-w-[10rem] truncate text-[12.5px] font-semibold text-text">
                    {{ nombreUsuario }}
                  </span>
                  <span class="block text-[11px] text-text-subtle">{{ role.label }}</span>
                </span>
                <UiIcon name="chevron-down" :size="14" class="text-text-subtle" />
              </button>
            </template>
          </UiDropdown>
        </div>
      </header>

      <main class="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div class="mx-auto w-full max-w-[90rem]">
          <slot />
        </div>
      </main>

      <footer class="border-t border-border px-4 py-4 sm:px-6 lg:px-8">
        <div
          class="mx-auto flex w-full max-w-[90rem] flex-col items-center justify-between gap-2 text-[11.5px] text-text-subtle sm:flex-row"
        >
          <p>SIGET · Sistema de Gestión de Proyectos de Grado — Escuela Profesional de Ingeniería de Sistemas</p>
          <p>{{ correoUsuario }}</p>
        </div>
      </footer>
    </div>
  </div>
</template>
