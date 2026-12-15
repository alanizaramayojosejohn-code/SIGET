<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DocumentosEtapa from '@/components/proyecto/DocumentosEtapa.vue'
import { UiPageHeader } from '@/ui'

const route = useRoute()
const tesisId = computed(() => String(route.params.id))
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Documentos de etapa"
      description="Perfil y proyecto: versiones, observaciones y dictámenes del tutor y del tribunal."
      icon="file-text"
    />
    <DocumentosEtapa :key="tesisId" :tesis-id="tesisId" />
  </div>
</template>
