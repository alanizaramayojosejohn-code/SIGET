<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ErrorApp, mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { useAsesorStore } from '@/stores/asesor'
import type { Maestra } from '@/models/asesor.model'
import type { Material } from '@/models/estudiante.model'
import {
  UiAvatar,
  UiButton,
  UiCheckbox,
  UiFileDrop,
  UiIcon,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiProgress,
  UiTable,
  UiTextarea,
  UiTooltip,
  cn,
  formatBytes,
  formatDate,
  formatRelative,
  useToast,
  type TableColumn,
} from '@/ui'

const toast = useToast()
const route = useRoute()
const router = useRouter()
const store = useAsesorStore()
const { maestras, estudiantes } = storeToRefs(store)

const ordenadas = computed(() =>
  [...maestras.value].sort((a, b) => new Date(b.limite).getTime() - new Date(a.limite).getTime()),
)

function vencida(m: Maestra) {
  return new Date(m.limite).getTime() < Date.now()
}

/** Cómo va cada estudiante en cada entrega. */
const estados = computed(() => Object.fromEntries(ordenadas.value.map((m) => [m.id, store.estadoEntregaDe(m.id)])))

const columns: TableColumn[] = [
  { key: 'titulo', label: 'Entrega', width: '16rem' },
  { key: 'limite', label: 'Límite', width: '12rem' },
  { key: 'avance', label: 'Cumplimiento', width: '12rem' },
  { key: 'seguimiento', label: 'Seguimiento', hideOnMobile: true },
  { key: 'actions', label: '', width: '6.5rem', align: 'right' },
]

const grupos = [
  { key: 'atrasados', label: 'Atrasado', icono: 'alert-triangle', clase: 'text-danger' },
  { key: 'faltan', label: 'Falta', icono: 'clock', clase: 'text-text-subtle' },
  { key: 'entregaron', label: 'Entregó', icono: 'check-circle', clase: 'text-success' },
] as const

// ── Formulario (crear / editar) ──────────────────────────────

const formAbierto = ref(false)
const editando = ref<Maestra | null>(null)
const titulo = ref('')
const descripcion = ref('')
const fecha = ref('')
const seleccion = ref<(string | number)[]>([])
/** Material ya adjunto (al editar) y archivos nuevos por subir. */
const materiales = ref<Material[]>([])
const nuevos = ref<File[]>([])

const guardando = ref(false)

function quitarMaterial(id: string) {
  materiales.value = materiales.value.filter((m) => m.id !== id)
}

const valido = computed(() => titulo.value.trim() && fecha.value && seleccion.value.length)

function aFechaInput(iso: string) {
  const d = new Date(iso)
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mes}-${dia}`
}

function abrirForm(m?: Maestra) {
  editando.value = m ?? null
  titulo.value = m?.titulo ?? ''
  descripcion.value = m?.descripcion ?? ''
  fecha.value = m ? aFechaInput(m.limite) : ''
  seleccion.value = m ? [...m.estudianteIds] : []
  materiales.value = m?.materiales ? [...m.materiales] : []
  nuevos.value = []
  formAbierto.value = true
}

function todos() {
  seleccion.value =
    seleccion.value.length === estudiantes.value.length ? [] : estudiantes.value.map((e) => e.id)
}

async function guardar() {
  if (!valido.value || guardando.value) return
  const datos = {
    titulo: titulo.value.trim(),
    descripcion: descripcion.value.trim(),
    limite: new Date(`${fecha.value}T23:59:00`).toISOString(),
    estudianteIds: seleccion.value.map(String),
    materiales: [...materiales.value],
  }
  guardando.value = true
  try {
    if (editando.value) {
      await store.editarMaestra(editando.value.id, datos, nuevos.value)
      toast.success('Entrega actualizada', { description: datos.titulo, icon: 'check-circle' })
    } else {
      await store.crearMaestra(datos, nuevos.value)
      toast.success('Entrega creada', {
        description: `Asignada a ${datos.estudianteIds.length} estudiante${datos.estudianteIds.length === 1 ? '' : 's'}.`,
        icon: 'check-circle',
      })
    }
    formAbierto.value = false
  } catch (error) {
    toast.error('No se pudo guardar', { description: mensajeErrorApi(error) })
    // Si la entrega se guardó y solo falló algún archivo, el formulario ya no tiene nada pendiente.
    if (error instanceof ErrorApp) formAbierto.value = false
  } finally {
    guardando.value = false
  }
}

// Desde el Panel se llega con ?nueva=1 para programar una entrega directamente.
onMounted(() => {
  if (route.query.nueva === undefined) return
  abrirForm()
  router.replace({ query: {} })
})

// ── Eliminar ─────────────────────────────────────────────────

const eliminando = ref<Maestra | null>(null)
const confirmarAbierto = computed({
  get: () => eliminando.value !== null,
  set: (v) => {
    if (!v) eliminando.value = null
  },
})

async function eliminar() {
  if (!eliminando.value) return
  const { id, titulo } = eliminando.value
  try {
    await store.eliminarMaestra(id)
    toast.success('Entrega eliminada', { description: titulo, icon: 'trash' })
  } catch (error) {
    toast.error('No se pudo eliminar', { description: mensajeErrorApi(error) })
  } finally {
    eliminando.value = null
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Entregas"
      description="Crea las entregas que tus estudiantes deben presentar y sigue quién ya cumplió."
      icon="clipboard-list"
    >
      <template #actions>
        <UiButton icon="plus" class="max-sm:w-full" @click="abrirForm()">Nueva entrega</UiButton>
      </template>
    </UiPageHeader>

    <UiTable
      :columns="columns"
      :rows="ordenadas"
      fixed
      min-width="62rem"
      empty-icon="clipboard-list"
      empty-title="Aún no creas entregas"
      empty-description="Crea la primera y asígnala a tus estudiantes."
      @row-click="(m: Maestra) => abrirForm(m)"
    >
      <template #cell-titulo="{ row }">
        <p class="truncate text-[13px] font-medium text-text">{{ row.titulo }}</p>
        <p v-if="row.descripcion" class="line-clamp-1 text-[11.5px] text-text-subtle">{{ row.descripcion }}</p>
      </template>

      <template #cell-limite="{ row }">
        <p :class="cn('text-[12.5px]', vencida(row) ? 'text-danger' : 'text-text')">
          {{ vencida(row) ? 'Venció' : 'Límite' }} {{ formatDate(row.limite) }}
        </p>
        <p class="text-[11.5px] text-text-subtle">{{ formatRelative(row.limite) }}</p>
      </template>

      <template #cell-avance="{ row }">
        <UiProgress
          :value="store.entregadosDe(row.id)"
          :max="row.estudianteIds.length"
          size="xs"
          tone="accent"
          :label="`${store.entregadosDe(row.id)} de ${row.estudianteIds.length}`"
        />
      </template>

      <template #cell-seguimiento="{ row }">
        <div class="flex flex-col gap-1.5">
          <template v-for="g in grupos" :key="g.key">
            <div v-if="estados[row.id]?.[g.key].length" class="flex flex-wrap items-center gap-1.5">
              <span :class="cn('flex w-24 shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-wide', g.clase)">
                <UiIcon :name="g.icono" :size="12" />{{ g.label }} · {{ estados[row.id][g.key].length }}
              </span>
              <RouterLink
                v-for="e in estados[row.id][g.key]"
                :key="e.id"
                :to="{ name: 'estudiante-panel', params: { id: e.id } }"
                class="flex items-center gap-1.5 rounded-full border border-border bg-surface-2 py-0.5 pr-2.5 pl-0.5 text-[11.5px] text-text transition-colors hover:border-border-strong"
                @click.stop
              >
                <UiAvatar :name="e.nombre" size="xs" />
                {{ e.nombre }}
              </RouterLink>
            </div>
          </template>
        </div>
      </template>

      <template #cell-actions="{ row }">
        <div class="flex items-center justify-end gap-1">
          <UiTooltip content="Editar entrega">
            <UiIconButton icon="pencil" label="Editar entrega" size="sm" @click="abrirForm(row)" />
          </UiTooltip>
          <UiTooltip content="Eliminar entrega">
            <UiIconButton icon="trash" label="Eliminar entrega" size="sm" class="hover:text-danger" @click="eliminando = row" />
          </UiTooltip>
        </div>
      </template>
    </UiTable>

    <!-- ── Crear / editar ──────────────────────────────── -->
    <UiModal
      v-model:open="formAbierto"
      :title="editando ? 'Editar entrega' : 'Nueva entrega'"
      icon="clipboard-list"
      size="md"
    >
      <div class="flex flex-col gap-5">
        <UiInput v-model="titulo" label="Título" required placeholder="Ej. Capítulo II · Metodología" />
        <UiTextarea v-model="descripcion" label="Indicaciones" :rows="3" hint="Opcional." />
        <UiInput v-model="fecha" type="date" label="Fecha límite" required />

        <div class="flex flex-col gap-3">
          <ul v-if="materiales.length" class="flex flex-col gap-2">
            <li
              v-for="m in materiales"
              :key="m.id"
              class="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5"
            >
              <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-fg">
                <UiIcon :name="m.tipo === 'imagen' ? 'image' : 'file-text'" :size="16" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-[13px] font-medium text-text">{{ m.nombre }}</p>
                <p class="text-[11.5px] text-text-subtle">{{ formatBytes(m.tamano) }}</p>
              </div>
              <UiIconButton
                icon="trash"
                label="Quitar material"
                size="sm"
                variant="ghost"
                class="hover:text-danger"
                @click="quitarMaterial(m.id)"
              />
            </li>
          </ul>
          <UiFileDrop
            v-model="nuevos"
            multiple
            label="Material de ayuda"
            hint="Opcional. Guías, plantillas o imágenes de ejemplo para el estudiante."
            accept=".pdf,.docx,.pptx,.xlsx,.zip,.png,.jpg,.jpeg,.webp"
          />
        </div>

        <div>
          <div class="mb-2 flex items-center justify-between">
            <p class="text-[13px] font-medium text-text">Estudiantes <span class="text-danger">*</span></p>
            <UiButton variant="link" size="xs" @click="todos">
              {{ seleccion.length === estudiantes.length ? 'Quitar todos' : 'Seleccionar todos' }}
            </UiButton>
          </div>
          <ul class="flex flex-col gap-1 rounded-xl border border-border bg-surface-2 p-2">
            <li v-for="e in estudiantes" :key="e.id" class="rounded-lg px-2 py-2.5">
              <UiCheckbox v-model="seleccion" :value="e.id" :label="e.nombre" />
            </li>
          </ul>
        </div>
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="formAbierto = false">Cancelar</UiButton>
        <UiButton :icon="editando ? 'save' : 'plus'" :disabled="!valido" :loading="guardando" @click="guardar">
          {{ editando ? 'Guardar' : 'Crear' }}
        </UiButton>
      </template>
    </UiModal>

    <!-- ── Confirmar eliminación ───────────────────────── -->
    <UiModal
      v-model:open="confirmarAbierto"
      title="¿Eliminar esta entrega?"
      :description="eliminando?.titulo"
      icon="trash"
      tone="danger"
      size="sm"
    >
      <p class="text-[13px] text-text-muted">
        Se quitará de la lista de cada estudiante, junto con lo que hayan entregado.
      </p>
      <template #footer>
        <UiButton variant="ghost" @click="eliminando = null">Cancelar</UiButton>
        <UiButton variant="danger" icon="trash" @click="eliminar">Eliminar</UiButton>
      </template>
    </UiModal>
  </div>
</template>
