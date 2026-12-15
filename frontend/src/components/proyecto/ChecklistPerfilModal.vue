<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import {
  CHECKLIST_PERFIL,
  exigeSugerencia,
  sugerenciaValida,
  valorChecklistMeta,
  type ItemChecklistApi,
  type ValorChecklist,
} from '@/models/checklist-perfil'
import type { DictamenApi } from '@/models/documento.model'
import { UiAlert, UiButton, UiInput, UiModal, UiRadioGroup, UiTextarea, formatDate } from '@/ui'

const props = defineProps<{
  tema: string
  postulante: string
  /** Mi voto en la ronda anterior (si el perfil se devolvió): precarga el formulario. */
  previo?: DictamenApi | null
  enviando?: boolean
}>()

const emit = defineEmits<{
  enviar: [datos: { decision: 'aprobado' | 'observado'; comment: string; checklist: ItemChecklistApi[] }]
}>()

const open = defineModel<boolean>('open', { default: false })

const OPCIONES: ValorChecklist[] = ['tiene', 'corregir', 'no_tiene']

const valores = reactive<Record<string, ValorChecklist | null>>({})
const sugerencias = reactive<Record<string, string>>({})
const decision = ref<'aprobado' | 'observado' | null>(null)
const comentario = ref('')
const intentado = ref(false)

/** Componentes que en la ronda anterior se marcaron para corregir o como faltantes. */
const marcadosAntes = computed(
  () => new Set((props.previo?.checklist ?? []).filter((i) => i.valor !== 'tiene').map((i) => i.item)),
)

function reiniciar() {
  intentado.value = false
  decision.value = null
  comentario.value = ''
  const previo = new Map((props.previo?.checklist ?? []).map((i) => [i.item, i]))
  for (const c of CHECKLIST_PERFIL) {
    // Lo que ya estaba bien se mantiene; lo marcado antes se deja sin valorar para que se vuelva a mirar.
    const anterior = previo.get(c.id)
    valores[c.id] = anterior?.valor === 'tiene' ? 'tiene' : null
    sugerencias[c.id] = ''
  }
}

watch(open, (abierto) => abierto && reiniciar(), { immediate: true })

const valorados = computed(() => CHECKLIST_PERFIL.filter((c) => valores[c.id]).length)
const total = CHECKLIST_PERFIL.length

const pendientes = computed(() => CHECKLIST_PERFIL.filter((c) => valores[c.id] && valores[c.id] !== 'tiene').length)

/** Error de cada fila: sin valorar, o sin la sugerencia que exige su valoración. */
const errores = computed(() => {
  const resultado: Record<string, string> = {}
  for (const c of CHECKLIST_PERFIL) {
    const valor = valores[c.id]
    if (!valor) resultado[c.id] = 'Valora este componente'
    else if (exigeSugerencia(c.id, valor) && !sugerenciaValida(sugerencias[c.id] ?? '')) {
      resultado[c.id] = valor === 'corregir' ? 'Indica qué corregir' : 'Indica qué falta'
    }
  }
  return resultado
})

const errorDecision = computed(() => {
  if (!decision.value) return 'Elige si el tema queda aprobado o rechazado'
  if (decision.value === 'observado' && !pendientes.value && comentario.value.trim().length < 3) {
    return 'Para rechazar, marca qué corregir o escribe el motivo'
  }
  return ''
})

const marcarTodosTiene = () => {
  for (const c of CHECKLIST_PERFIL) if (!valores[c.id]) valores[c.id] = 'tiene'
}

function elegir(id: string, valor: ValorChecklist) {
  valores[id] = valor
  if (valor === 'tiene') sugerencias[id] = ''
}

async function enviar() {
  intentado.value = true
  const primerError = CHECKLIST_PERFIL.find((c) => errores.value[c.id])
  if (primerError) {
    await nextTick()
    document.getElementById(`chk-${primerError.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return
  }
  if (errorDecision.value || !decision.value) return
  emit('enviar', {
    decision: decision.value,
    comment: comentario.value.trim(),
    checklist: CHECKLIST_PERFIL.map((c) => ({
      item: c.id,
      valor: valores[c.id] as ValorChecklist,
      sugerencia: (sugerencias[c.id] ?? '').trim(),
    })),
  })
}

const tonoBoton: Record<ValorChecklist, string> = {
  tiene: 'bg-success-soft text-success-soft-fg ring-success/40',
  corregir: 'bg-warning-soft text-warning-soft-fg ring-warning/40',
  no_tiene: 'bg-danger-soft text-danger-soft-fg ring-danger/40',
}

const opcionesDecision = [
  { value: 'aprobado', label: 'Tema aprobado', icon: 'check-circle' as const, hint: 'El perfil queda aprobado y se habilita el proyecto.' },
  {
    value: 'observado',
    label: 'Rechazado',
    icon: 'x-circle' as const,
    hint: 'Se devuelve al estudiante, que debe subir una nueva versión.',
  },
]

const hoy = formatDate(new Date().toISOString())
</script>

<template>
  <UiModal
    v-model:open="open"
    size="xl"
    icon="clipboard-list"
    title="Evaluación del perfil"
    description="Formulario de evaluación de un perfil · Taller de Graduación I"
    persistent
  >
    <div class="flex flex-col gap-5">
      <dl class="grid gap-x-6 gap-y-2 rounded-xl border border-border bg-surface-2 p-3.5 text-[13px] sm:grid-cols-[auto_1fr]">
        <dt class="font-semibold text-text">Tema</dt>
        <dd class="text-text-muted">{{ tema }}</dd>
        <dt class="font-semibold text-text">Postulante</dt>
        <dd class="text-text-muted">{{ postulante }}</dd>
        <dt class="font-semibold text-text">Fecha</dt>
        <dd class="text-text-muted">{{ hoy }}</dd>
      </dl>

      <UiAlert v-if="previo" tone="info" icon="history" title="Este perfil ya lo evaluaste antes">
        Lo que estaba bien se mantiene. Vuelve a valorar los componentes que marcaste para corregir.
      </UiAlert>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-[12.5px] text-text-muted">
          <span class="font-semibold text-text">{{ valorados }}/{{ total }}</span> componentes valorados
          <template v-if="pendientes"> · {{ pendientes }} con observaciones</template>
        </p>
        <UiButton variant="ghost" size="sm" icon="check" @click="marcarTodosTiene">Marcar el resto como «Tiene»</UiButton>
      </div>

      <ul class="flex flex-col divide-y divide-border-subtle rounded-xl border border-border">
        <template v-for="(c, i) in CHECKLIST_PERFIL" :key="c.id">
          <li
            v-if="c.grupo && c.grupo !== CHECKLIST_PERFIL[i - 1]?.grupo"
            class="bg-surface-2 px-3.5 py-2 text-[12.5px] font-semibold text-text"
          >
            {{ c.grupo }}
          </li>
          <li :id="`chk-${c.id}`" class="flex flex-col gap-2 px-3.5 py-2.5" :class="c.grupo && 'pl-6'">
            <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span class="min-w-0 text-[13.5px] text-text">
                {{ c.label }}
                <span v-if="marcadosAntes.has(c.id)" class="ml-1.5 rounded-md bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning-soft-fg">
                  Lo marcaste antes
                </span>
              </span>
              <div role="radiogroup" :aria-label="c.label" class="flex shrink-0 gap-1.5">
                <button
                  v-for="op in OPCIONES"
                  :key="op"
                  type="button"
                  role="radio"
                  :aria-checked="valores[c.id] === op"
                  class="rounded-lg px-2.5 py-1 text-[12.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  :class="
                    valores[c.id] === op
                      ? `${tonoBoton[op]} ring-1`
                      : 'bg-surface-3 text-text-muted hover:text-text'
                  "
                  @click="elegir(c.id, op)"
                >
                  {{ valorChecklistMeta[op].label }}
                </button>
              </div>
            </div>
            <UiInput
              v-if="valores[c.id] && valores[c.id] !== 'tiene'"
              v-model="sugerencias[c.id]"
              size="sm"
              :maxlength="500"
              :placeholder="valores[c.id] === 'corregir' ? 'Qué debe corregir' : c.opcional ? 'Sugerencia (opcional)' : 'Qué debe incluir'"
              :error="intentado ? errores[c.id] : undefined"
            />
            <p v-else-if="intentado && errores[c.id]" class="text-[12px] text-danger">{{ errores[c.id] }}</p>
          </li>
        </template>
      </ul>

      <div class="flex flex-col gap-4 rounded-xl border border-border bg-surface p-3.5">
        <UiRadioGroup
          v-model="decision"
          label="Resultado de la evaluación"
          variant="cards"
          :columns="2"
          :options="opcionesDecision"
          :error="intentado ? errorDecision : undefined"
          required
        />
        <UiTextarea
          v-model="comentario"
          label="Observaciones generales"
          hint="Opcional. Obligatorio solo si rechazas el tema sin marcar componentes."
          :rows="2"
          :maxlength="1000"
        />
      </div>
    </div>

    <template #footer>
      <UiButton variant="secondary" :disabled="enviando" @click="open = false">Cancelar</UiButton>
      <UiButton icon="send" :loading="enviando" @click="enviar">Registrar evaluación</UiButton>
    </template>
  </UiModal>
</template>
