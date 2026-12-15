<script setup lang="ts">
import ImportEstudiantesModal from '@/components/ImportEstudiantesModal.vue'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiCheckbox,
  UiDropdown,
  UiEmptyState,
  UiIcon,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiPagination,
  UiProgress,
  UiSelect,
  UiStatCard,
  UiStatusBadge,
  UiTable,
  UiTabs,
  UiTooltip,
  formatDateTime,
  formatRelative,
  metaRol,
} from '@/ui'
import type { FilaUsuario } from '@/models/vistas.model'
import { useUsuarios } from '@/composables/admin/useUsuarios'

const {
  rows,
  loading,
  errorDeCarga,
  cargarUsuarios,
  scope,
  search,
  status,
  area,
  tabs,
  opcionesEstado,
  opcionesArea,
  hayFiltros,
  limpiarFiltros,
  filtered,
  page,
  perPage,
  paged,
  selected,
  stats,
  columns,
  metaEstado,
  tonoCarga,
  esUsuarioActual,
  alternarActivo,
  bulkDeactivate,
  perfilAbierto,
  profile,
  tesisPerfil,
  nombrePerfil,
  correoPerfil,
  correoPerfilBloqueado,
  errorCorreoPerfil,
  rolPerfil,
  codigoPerfil,
  areaPerfil,
  carreraPerfil,
  mencionPerfil,
  rolesExtraPerfil,
  opcionesMencionPerfil,
  opcionesRolExtraPerfil,
  errorCodigoPerfil,
  guardandoPerfil,
  puedeGuardarPerfil,
  abrirPerfil,
  guardarPerfil,
  alternarActivoPerfil,
  importacionAbierta,
  creacionAbierta,
  guardandoNuevo,
  nombreNuevo,
  correoNuevo,
  rolNuevo,
  codigoNuevo,
  areaNueva,
  carreraNueva,
  mencionNueva,
  rolesExtraNuevo,
  opcionesCarrera,
  opcionesMencionNueva,
  opcionesRolExtraNuevo,
  opcionesRol,
  errorCorreoNuevo,
  errorCodigoNuevo,
  puedeCrear,
  abrirCreacion,
  guardarCreacion,
  menuExportar,
  exportarUsuarios,
  alExportar,
  crumbs,
} = useUsuarios()
</script>


<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Usuarios y roles"
      description="Estudiantes, docentes y personal con acceso a SIGET, con su rol y estado de cuenta."
      icon="users"
      :breadcrumbs="crumbs"
    >
      <template #meta>
        <UiBadge tone="outline" icon="users">{{ rows.length }} usuarios</UiBadge>
      </template>

      <template #actions>
        <UiDropdown align="end" :items="menuExportar" label="Exportar" @select="alExportar">
          <template #trigger>
            <UiButton variant="secondary" icon="download" icon-right="chevron-down">
              Exportar
            </UiButton>
          </template>
        </UiDropdown>

        <UiButton variant="secondary" icon="upload" @click="importacionAbierta = true">
          Importar estudiantes
        </UiButton>

        <UiButton icon="user-plus" @click="abrirCreacion">Nuevo usuario</UiButton>
      </template>
    </UiPageHeader>

    <UiAlert v-if="errorDeCarga" tone="danger" title="No se pudo cargar">
      {{ errorDeCarga }}
      <template #actions>
        <UiButton size="sm" variant="secondary" icon="refresh-cw" @click="cargarUsuarios()">Reintentar</UiButton>
      </template>
    </UiAlert>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard
        v-for="stat in stats"
        :key="stat.label"
        :label="stat.label"
        :value="stat.value"
        :icon="stat.icon"
        :tone="stat.tone"
        :hint="stat.hint"
      />
    </section>

    <!-- ── Filtros ──────────────────────────────────────── -->
    <UiCard padding="sm">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div class="lg:max-w-xs lg:flex-1">
          <UiInput
            v-model="search"
            placeholder="Buscar por nombre, correo o código…"
            icon="search"
            size="sm"
            clearable
          />
        </div>

        <div class="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <UiSelect v-model="status" :options="opcionesEstado" size="sm" icon="filter" />
          <UiSelect v-model="area" :options="opcionesArea" size="sm" icon="tag" />
        </div>

        <UiButton
          v-if="hayFiltros"
          variant="ghost"
          size="sm"
          icon="x"
          class="shrink-0"
          @click="limpiarFiltros"
        >
          Limpiar
        </UiButton>
      </div>
    </UiCard>

    <!-- ── Alcance ──────────────────────────────────────── -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <UiTabs v-model="scope" :items="tabs" variant="pills" size="sm" />

      <p class="shrink-0 text-[12.5px] text-text-muted">
        <span class="font-semibold tabular-nums text-text">{{ filtered.length }}</span>
        usuario{{ filtered.length === 1 ? '' : 's' }} según los filtros
      </p>
    </div>

    <!-- ── Selección múltiple ───────────────────────────── -->
    <Transition name="fade">
      <div
        v-if="selected.length"
        class="flex flex-wrap items-center gap-3 rounded-xl border border-accent/25 bg-accent-soft px-4 py-2.5"
      >
        <UiIcon name="list-checks" :size="16" class="text-accent-soft-fg" />
        <p class="flex-1 text-[13px] font-medium text-accent-soft-fg">
          {{ selected.length }} usuario{{ selected.length === 1 ? '' : 's' }} seleccionado{{
            selected.length === 1 ? '' : 's'
          }}
        </p>

        <UiButton size="xs" variant="secondary" icon="lock" @click="bulkDeactivate">
          Desactivar
        </UiButton>
        <UiButton size="xs" variant="secondary" icon="download" @click="exportarUsuarios(rows.filter((r) => selected.includes(r.id)), 'xlsx')">
          Exportar
        </UiButton>
        <UiButton size="xs" variant="ghost" icon="x" @click="selected = []">
          Quitar selección
        </UiButton>
      </div>
    </Transition>

    <!-- ── Tabla ────────────────────────────────────────── -->
    <UiTable
      v-model:selected="selected"
      :columns="columns"
      :rows="paged"
      :loading="loading"
      selectable
      fixed
      min-width="68rem"
      @row-click="(row: FilaUsuario) => abrirPerfil(row)"
    >
      <template #cell-name="{ row }">
        <div class="flex items-center gap-2.5">
          <UiAvatar :name="row.name" size="sm" />
          <div class="min-w-0">
            <p class="flex items-center gap-1.5 truncate text-[13px] font-medium text-text">
              {{ row.name }}
              <UiBadge v-if="esUsuarioActual(row)" tone="outline" size="sm">Tú</UiBadge>
            </p>
            <p class="truncate text-[11.5px] text-text-subtle">{{ row.email }}</p>
          </div>
        </div>
      </template>

      <template #cell-role="{ row }">
        <div class="flex flex-wrap items-center gap-1">
          <UiBadge :tone="metaRol[row.role].tone" :icon="metaRol[row.role].icon" size="sm">
            {{ metaRol[row.role].label }}
          </UiBadge>
          <UiTooltip
            v-for="extra in row.rolesSecundarios"
            :key="extra"
            :content="`También ${metaRol[extra].label.toLowerCase()}`"
          >
            <UiBadge tone="outline" :icon="metaRol[extra].icon" size="sm" class="size-5 justify-center px-0!" />
          </UiTooltip>
        </div>
      </template>

      <template #cell-area="{ row }">
        <p class="truncate text-[12.5px] text-text-muted">{{ row.area }}</p>
        <p v-if="row.code" class="font-mono text-[10.5px] text-text-subtle">{{ row.code }}</p>
      </template>

      <template #cell-status="{ row }">
        <UiBadge :tone="metaEstado[row.status].tone" :icon="metaEstado[row.status].icon" size="sm">
          {{ metaEstado[row.status].label }}
        </UiBadge>
      </template>

      <template #cell-load="{ row }">
        <div v-if="row.capacity" class="flex flex-col gap-1">
          <UiProgress :value="row.load" :max="row.capacity" size="xs" :tone="tonoCarga(row)" />
          <span class="text-[11px] tabular-nums text-text-muted">{{ row.load }} / {{ row.capacity }}</span>
        </div>
        <span v-else-if="row.role === 'universitario'" class="text-[11.5px] text-text-muted">
          1 expediente
        </span>
        <span v-else class="text-[11.5px] text-text-subtle">—</span>
      </template>

      <template #cell-lastAccess="{ row }">
        <span
          v-if="row.lastAccess"
          class="text-[12px] text-text-muted"
          :title="formatDateTime(row.lastAccess)"
        >
          {{ formatRelative(row.lastAccess) }}
        </span>
        <span v-else class="text-[11.5px] text-text-subtle">Sin acceso</span>
      </template>

      <template #cell-actions="{ row }">
        <div class="flex items-center justify-end gap-1" @click.stop>
          <UiTooltip content="Editar usuario">
            <UiIconButton icon="pencil" label="Editar usuario" size="sm" @click="abrirPerfil(row)" />
          </UiTooltip>
          <UiTooltip v-if="!esUsuarioActual(row)" :content="row.status === 'inactivo' ? 'Activar cuenta' : 'Desactivar cuenta'">
            <UiIconButton
              :icon="row.status === 'inactivo' ? 'user-check' : 'user-x'"
              :label="row.status === 'inactivo' ? 'Activar cuenta' : 'Desactivar cuenta'"
              size="sm"
              @click="alternarActivo(row)"
            />
          </UiTooltip>
        </div>
      </template>

      <template #empty>
        <UiEmptyState
          icon="search"
          title="Ningún usuario coincide"
          description="Prueba con otros filtros o limpia la búsqueda."
        >
          <UiButton v-if="hayFiltros" size="sm" variant="secondary" icon="x" @click="limpiarFiltros">
            Limpiar filtros
          </UiButton>
        </UiEmptyState>
      </template>

      <template #footer>
        <UiPagination v-model="page" :total="filtered.length" :per-page="perPage" />
      </template>
    </UiTable>

    <ImportEstudiantesModal v-model:open="importacionAbierta" @done="cargarUsuarios(true)" />

    <!-- ── Perfil del usuario ───────────────────────────── -->
    <UiModal v-model:open="perfilAbierto" title="Editar usuario" icon="pencil" size="lg">
      <div v-if="profile" class="flex flex-col gap-6">
        <div class="flex items-center gap-3">
          <UiAvatar :name="profile.name" size="lg" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-[15px] font-semibold text-text">{{ profile.name }}</p>
            <p class="truncate text-[12.5px] text-text-muted">{{ profile.email }}</p>
            <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
              <UiBadge :tone="metaRol[profile.role].tone" :icon="metaRol[profile.role].icon" size="sm">
                {{ metaRol[profile.role].label }}
              </UiBadge>
              <UiBadge :tone="metaEstado[profile.status].tone" :icon="metaEstado[profile.status].icon" size="sm">
                {{ metaEstado[profile.status].label }}
              </UiBadge>
              <UiBadge v-if="esUsuarioActual(profile)" tone="primary" size="sm">Tú</UiBadge>
            </div>
          </div>
        </div>

        <dl class="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-2 p-3.5 text-[12.5px]">
          <div>
            <dt class="text-text-subtle">Último acceso</dt>
            <dd class="mt-0.5 font-medium text-text">
              {{ profile.lastAccess ? formatRelative(profile.lastAccess) : 'Sin acceso' }}
            </dd>
          </div>
          <div>
            <dt class="text-text-subtle">Cuenta creada</dt>
            <dd class="mt-0.5 font-medium text-text">
              {{ profile.createdAt ? formatDateTime(profile.createdAt) : '—' }}
            </dd>
          </div>
          <div v-if="profile.capacity">
            <dt class="text-text-subtle">Carga como asesor</dt>
            <dd class="mt-0.5 font-medium text-text">{{ profile.load }} / {{ profile.capacity }}</dd>
          </div>
        </dl>

        <section class="flex flex-col gap-4">
          <h3 class="text-[12px] font-semibold tracking-wide text-text-subtle uppercase">Datos</h3>
          <UiInput v-model="nombrePerfil" label="Nombre completo" required />
          <UiInput
            v-model="correoPerfil"
            type="email"
            label="Correo institucional"
            :disabled="correoPerfilBloqueado"
            :error="errorCorreoPerfil"
            :hint="correoPerfilBloqueado ? 'La cuenta ya inició sesión: el correo no se puede cambiar.' : undefined"
          />
          <UiSelect
            v-model="rolPerfil"
            label="Rol"
            :options="opcionesRol"
            :disabled="esUsuarioActual(profile)"
            :hint="esUsuarioActual(profile) ? 'No puedes cambiar tu propio rol.' : undefined"
          />
          <UiInput
            v-if="rolPerfil === 'universitario'"
            v-model="codigoPerfil"
            label="Código universitario"
            placeholder="2019-45088"
            :error="errorCodigoPerfil"
          />
          <UiInput v-else v-model="areaPerfil" label="Área o especialidad" placeholder="Ingeniería de software" />
          <template v-if="rolPerfil === 'universitario'">
            <UiSelect v-model="carreraPerfil" label="Carrera" :options="opcionesCarrera" />
            <UiSelect
              v-model="mencionPerfil"
              label="Mención"
              :options="opcionesMencionPerfil"
              :disabled="!carreraPerfil"
              :hint="carreraPerfil ? undefined : 'Elige primero la carrera.'"
            />
          </template>
          <fieldset v-if="rolPerfil !== 'universitario'" class="flex flex-col gap-2">
            <legend class="mb-1 text-[13px] font-medium text-text">Roles adicionales</legend>
            <UiCheckbox
              v-for="opt in opcionesRolExtraPerfil"
              :key="opt.value"
              v-model="rolesExtraPerfil"
              :value="opt.value"
              :label="opt.label"
            />
            <p class="text-[12px] text-text-subtle">Por ejemplo, un docente que además integra tribunales.</p>
          </fieldset>
        </section>

        <section class="flex flex-col gap-3">
          <h3 class="text-[12px] font-semibold tracking-wide text-text-subtle uppercase">Expedientes</h3>
          <ul v-if="tesisPerfil.length" class="flex flex-col gap-2">
            <li
              v-for="t in tesisPerfil"
              :key="t.id"
              class="rounded-xl border border-border bg-surface-2 p-3"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-[11px] font-semibold text-text-muted">{{ t.codigo }}</span>
                <UiStatusBadge :status="t.estado" size="sm" />
              </div>
              <p class="mt-1 line-clamp-2 text-[12.5px] leading-snug text-text">{{ t.titulo }}</p>
              <p class="mt-1 text-[11.5px] text-text-subtle">{{ t.relation }}</p>
            </li>
          </ul>
          <p v-else class="text-[12.5px] text-text-muted">Todavía no participa en ningún expediente.</p>
        </section>
      </div>

      <template #footer>
        <UiButton
          v-if="profile && !esUsuarioActual(profile)"
          :variant="profile.status === 'inactivo' ? 'secondary' : 'danger-soft'"
          :icon="profile.status === 'inactivo' ? 'check-circle' : 'lock'"
          @click="alternarActivoPerfil"
        >
          {{ profile.status === 'inactivo' ? 'Activar cuenta' : 'Desactivar cuenta' }}
        </UiButton>
        <span class="flex-1" />
        <UiButton variant="ghost" @click="perfilAbierto = false">Cerrar</UiButton>
        <UiButton icon="check" :loading="guardandoPerfil" :disabled="!puedeGuardarPerfil" @click="guardarPerfil">
          Guardar cambios
        </UiButton>
      </template>
    </UiModal>

    <!-- ── Modal: nuevo usuario ─────────────────────────── -->
    <UiModal
      v-model:open="creacionAbierta"
      title="Nuevo usuario"
      description="Registra a la persona con su rol. Al ingresar con este correo institucional, su cuenta quedará enlazada."
      icon="user-plus"
      size="md"
    >
      <div class="flex flex-col gap-4">
        <UiInput v-model="nombreNuevo" label="Nombre completo" required placeholder="Diego Mamani Peralta" />
        <UiInput
          v-model="correoNuevo"
          type="email"
          label="Correo institucional"
          required
          placeholder="nombre.apellido@sistemas.edu.bo"
          :error="errorCorreoNuevo"
        />
        <UiSelect v-model="rolNuevo" label="Rol" required :options="opcionesRol" />
        <UiInput
          v-if="rolNuevo === 'universitario'"
          v-model="codigoNuevo"
          label="Código universitario"
          placeholder="2019-45088"
          :error="errorCodigoNuevo"
          hint="Formato AAAA-NNNNN. Opcional."
        />
        <UiInput
          v-if="rolNuevo !== 'universitario'"
          v-model="areaNueva"
          label="Área o especialidad"
          placeholder="Ingeniería de software"
        />
        <template v-if="rolNuevo === 'universitario'">
          <UiSelect v-model="carreraNueva" label="Carrera" :options="opcionesCarrera" />
          <UiSelect
            v-model="mencionNueva"
            label="Mención"
            :options="opcionesMencionNueva"
            :disabled="!carreraNueva"
            :hint="carreraNueva ? undefined : 'Elige primero la carrera.'"
          />
        </template>
        <fieldset v-if="rolNuevo !== 'universitario'" class="flex flex-col gap-2">
          <legend class="mb-1 text-[13px] font-medium text-text">Roles adicionales</legend>
          <UiCheckbox
            v-for="opt in opcionesRolExtraNuevo"
            :key="opt.value"
            v-model="rolesExtraNuevo"
            :value="opt.value"
            :label="opt.label"
          />
          <p class="text-[12px] text-text-subtle">Por ejemplo, un docente que además integra tribunales.</p>
        </fieldset>
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="creacionAbierta = false">Cancelar</UiButton>
        <UiButton icon="check" :loading="guardandoNuevo" :disabled="!puedeCrear" @click="guardarCreacion">
          Crear usuario
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
