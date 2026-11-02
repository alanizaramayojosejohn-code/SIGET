<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAsesorStore, type Maestra } from '@/stores/asesor'
import {
  UiAvatar,
  UiButton,
  UiCard,
  UiCheckbox,
  UiEmptyState,
  UiIcon,
  UiInput,
  UiModal,
  UiPageHeader,
  UiProgress,
  UiTextarea,
  cn,
  formatDate,
  formatRelative,
  useToast,
} from '@/ui'

const toast = useToast()
const store = useAsesorStore()
const { maestras, estudiantes } = storeToRefs(store)

const ordenadas = computed(() =>
  [...maestras.value].sort((a, b) => new Date(b.limite).getTime() - new Date(a.limite).getTime()),
)

function vencida(m: Maestra) {
  return new Date(m.limite).getTime() < Date.now()
}

// ── Formulario (crear / editar) ──────────────────────────────

const formAbierto = ref(false)
const editando = ref<Maestra | null>(null)
const titulo = ref('')
const descripcion = ref('')
const fecha = ref('')
const seleccion = ref<(string | number)[]>([])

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
  formAbierto.value = true
}

function todos() {
  seleccion.value =
    seleccion.value.length === estudiantes.value.length ? [] : estudiantes.value.map((e) => e.id)
}

function guardar() {
  if (!valido.value) return
  const datos = {
    titulo: titulo.value.trim(),
    descripcion: descripcion.value.trim(),
    limite: new Date(`${fecha.value}T23:59:00`).toISOString(),
    estudianteIds: seleccion.value.map(String),
  }
  if (editando.value) {
    store.editarMaestra(editando.value.id, datos)
    toast.success('Entrega actualizada', { description: datos.titulo, icon: 'check-circle' })
  } else {
    store.crearMaestra(datos)
    toast.success('Entrega creada', {
      description: `Asignada a ${datos.estudianteIds.length} estudiante${datos.estudianteIds.length === 1 ? '' : 's'}.`,
      icon: 'check-circle',
    })
  }
  formAbierto.value = false
}

// ── Eliminar ─────────────────────────────────────────────────

const eliminando = ref<Maestra | null>(null)
const confirmarAbierto = computed({
  get: () => eliminando.value !== null,
  set: (v) => {
    if (!v) eliminando.value = null
  },
})

function eliminar() {
  if (!eliminando.value) return
  store.eliminarMaestra(eliminando.value.id)
  toast.success('Entrega eliminada', { description: eliminando.value.titulo, icon: 'trash' })
  eliminando.value = null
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

    <ul v-if="ordenadas.length" class="grid gap-4 md:grid-cols-2">
      <li v-for="m in ordenadas" :key="m.id" class="min-w-0">
        <UiCard class="h-full">
          <h2 class="text-[15px] font-semibold text-text">{{ m.titulo }}</h2>
          <p v-if="m.descripcion" class="mt-1.5 text-[13px] leading-relaxed text-text-muted">{{ m.descripcion }}</p>

          <p :class="cn('mt-3 flex items-center gap-2 text-[12.5px]', vencida(m) ? 'text-danger' : 'text-text-subtle')">
            <UiIcon name="clock" :size="14" />
            {{ vencida(m) ? 'Venció' : 'Límite' }} {{ formatDate(m.limite) }} · {{ formatRelative(m.limite) }}
          </p>

          <div class="mt-4 flex items-center gap-1.5">
            <UiAvatar
              v-for="id in m.estudianteIds.slice(0, 4)"
              :key="id"
              :name="store.estudiantePorId(id)?.nombre"
              size="xs"
            />
            <span v-if="m.estudianteIds.length > 4" class="text-[11.5px] text-text-subtle">
              +{{ m.estudianteIds.length - 4 }}
            </span>
          </div>

          <div class="mt-3">
            <UiProgress
              :value="store.entregadosDe(m.id)"
              :max="m.estudianteIds.length"
              size="xs"
              tone="accent"
              :label="`${store.entregadosDe(m.id)} de ${m.estudianteIds.length} entregaron`"
            />
          </div>

          <template #footer>
            <span class="flex-1" />
            <UiButton variant="ghost" size="sm" icon="pencil" @click="abrirForm(m)">Editar</UiButton>
            <UiButton variant="danger-soft" size="sm" icon="trash" @click="eliminando = m">Eliminar</UiButton>
          </template>
        </UiCard>
      </li>
    </ul>
    <UiEmptyState
      v-else
      bordered
      icon="clipboard-list"
      title="Aún no creas entregas"
      description="Crea la primera y asígnala a tus estudiantes."
    />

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
        <UiButton :icon="editando ? 'save' : 'plus'" :disabled="!valido" @click="guardar">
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
