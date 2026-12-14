<script setup lang="ts">
import { estadoObservacionMeta, type ObservacionDocumentoApi } from '@/models/documento.model'
import { UiBadge, UiEmptyState, UiIcon, formatDateTime, formatRelative } from '@/ui'

/** Observaciones de solo lectura sobre una versión. */
defineProps<{ observaciones: ObservacionDocumentoApi[]; vacio?: string }>()
</script>

<template>
  <ul v-if="observaciones.length" class="flex flex-col gap-3">
    <li v-for="o in observaciones" :key="o.id" class="rounded-lg border border-border-subtle bg-surface-2 p-3">
      <div class="flex flex-wrap items-center gap-2">
        <UiBadge size="sm" :tone="estadoObservacionMeta[o.status].tono">{{ estadoObservacionMeta[o.status].label }}</UiBadge>
        <UiBadge v-if="o.blocking" size="sm" tone="danger">Bloqueante</UiBadge>
        <UiBadge v-if="o.kind === 'anclada'" size="sm" tone="info" icon="map-pin">
          {{ o.page ? `Página ${o.page}` : 'Anclada' }}
        </UiBadge>
        <span class="ml-auto text-[11px] text-text-subtle" :title="formatDateTime(o.createdAt)">
          {{ formatRelative(o.createdAt) }}
        </span>
      </div>
      <p class="mt-2 text-[13px] text-text">{{ o.detail }}</p>
      <p v-if="o.anchor?.quote" class="mt-1.5 border-l-2 border-border-strong pl-2 text-[12px] italic text-text-muted">
        “{{ o.anchor.quote }}”
      </p>
      <p v-if="o.reply" class="mt-2 rounded-md bg-surface-3 px-2 py-1.5 text-[12.5px] text-text-muted">
        <span class="font-medium text-text">{{ o.status === 'resuelta' || o.status === 'descartada' ? 'Cierre' : 'Respuesta' }}:</span>
        {{ o.reply }}
      </p>
      <p class="mt-1.5 flex items-center gap-1 text-[11px] text-text-subtle">
        <UiIcon name="user" :size="11" />{{ o.author.name }}
      </p>
    </li>
  </ul>
  <UiEmptyState v-else icon="check-circle" title="Sin observaciones" :description="vacio ?? 'Esta versión no tiene observaciones.'" />
</template>
