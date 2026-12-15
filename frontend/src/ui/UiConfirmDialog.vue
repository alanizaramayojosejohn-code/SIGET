<script setup lang="ts">
import { computed } from 'vue'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'
import { confirmState } from './useConfirm'

const open = computed({
  get: () => confirmState.value !== null,
  set: (value) => {
    if (!value) responder(false)
  },
})

function responder(ok: boolean) {
  const actual = confirmState.value
  if (!actual) return
  confirmState.value = null
  actual.resolve(ok)
}

const tone = computed(() => confirmState.value?.tone ?? 'danger')
</script>

<template>
  <UiModal
    v-model:open="open"
    :title="confirmState?.title"
    :description="confirmState?.description"
    :icon="confirmState?.icon ?? 'alert-triangle'"
    :tone="tone"
    size="sm"
    centered
    top
  >
    <template #footer>
      <UiButton variant="ghost" @click="responder(false)">{{ confirmState?.cancelLabel ?? 'Cancelar' }}</UiButton>
      <UiButton :variant="tone === 'danger' ? 'danger' : 'primary'" @click="responder(true)">
        {{ confirmState?.confirmLabel ?? 'Confirmar' }}
      </UiButton>
    </template>
  </UiModal>
</template>
