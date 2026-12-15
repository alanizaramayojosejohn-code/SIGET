<script setup lang="ts">
import { computed, ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import type { ModalidadApi, TesisApiCompleta } from '@/models/tesis.model'
import { modalidadLabel } from '@/models/tesis.mapper'
import { useLineasActivas } from '@/composables/useLineasActivas'
import { useEstudianteStore } from '@/stores/estudiante'
import { UiButton, UiInput, UiSelect, UiTextarea, useToast, type SelectOption } from '@/ui'

/**
 * Formulario del tema del proyecto de grado. Sin `tema` registra uno nuevo (y eso crea el
 * proyecto); con `tema` corrige el existente mientras no esté aprobado.
 */
const props = defineProps<{ tema?: TesisApiCompleta | null }>()
const emit = defineEmits<{ guardado: []; cancelar: [] }>()

const store = useEstudianteStore()
const toast = useToast()

const titulo = ref<string | number | null>(props.tema?.titulo ?? '')
const descripcion = ref(props.tema?.descripcion ?? '')
const linea = ref<string | number | null>(props.tema?.linea ?? null)
const modalidad = ref<string | number | null>(props.tema?.modalidad ?? 'tesis')

const { lineas } = useLineasActivas()
const guardando = ref(false)
const intentado = ref(false)

const modalidades: ModalidadApi[] = ['tesis', 'trabajo_investigacion', 'suficiencia_profesional']
const opcionesModalidad: SelectOption[] = modalidades.map((m) => ({ value: m, label: modalidadLabel[m] }))
const opcionesLinea = computed<SelectOption[]>(() => lineas.value.map((l) => ({ value: l.nombre, label: l.nombre })))

const errores = computed(() => ({
  titulo: String(titulo.value ?? '').trim().length < 5 ? 'El título debe tener al menos 5 caracteres' : '',
  descripcion: descripcion.value.trim().length < 10 ? 'Describe el tema en al menos 10 caracteres' : '',
  linea: String(linea.value ?? '').trim().length < 2 ? 'Indica la línea de investigación' : '',
}))
const valido = computed(() => !errores.value.titulo && !errores.value.descripcion && !errores.value.linea)

async function guardar() {
  intentado.value = true
  if (!valido.value || guardando.value) return
  guardando.value = true
  try {
    const datos = {
      titulo: String(titulo.value).trim(),
      descripcion: descripcion.value.trim(),
      linea: String(linea.value).trim(),
      modalidad: modalidad.value as ModalidadApi,
    }
    if (props.tema) {
      await store.corregirTema(datos)
      toast.success('Tema actualizado', { description: 'Vuelve a quedar en revisión.', icon: 'check-circle' })
    } else {
      await store.registrarTema(datos)
      toast.success('Tema registrado', { description: 'Tu proyecto de grado ya está creado.', icon: 'check-circle' })
    }
    emit('guardado')
  } catch (error) {
    toast.error('No se pudo guardar el tema', { description: mensajeErrorApi(error) })
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <form class="flex flex-col gap-4" novalidate @submit.prevent="guardar">
    <UiInput
      v-model="titulo"
      label="Título del tema"
      required
      :maxlength="500"
      :error="intentado ? errores.titulo : ''"
    />
    <div class="grid gap-4 sm:grid-cols-2">
      <UiSelect
        v-if="opcionesLinea.length"
        v-model="linea"
        label="Línea de investigación"
        required
        :options="opcionesLinea"
        :error="intentado ? errores.linea : ''"
      />
      <UiInput
        v-else
        v-model="linea"
        label="Línea de investigación"
        required
        :maxlength="120"
        :error="intentado ? errores.linea : ''"
      />
      <UiSelect v-model="modalidad" label="Modalidad" required :options="opcionesModalidad" />
    </div>
    <UiTextarea
      v-model="descripcion"
      label="Descripción"
      hint="Qué problema abordas y qué esperas lograr. Es lo que verá tu asesor y, después, el administrador al designar tribunales."
      required
      :rows="5"
      :maxlength="3000"
      :error="intentado ? errores.descripcion : ''"
    />
    <div class="flex flex-wrap gap-2">
      <UiButton type="submit" icon="check" :loading="guardando">
        {{ tema ? 'Guardar y reenviar' : 'Registrar tema' }}
      </UiButton>
      <UiButton v-if="tema" variant="ghost" type="button" @click="emit('cancelar')">Cancelar</UiButton>
    </div>
  </form>
</template>
