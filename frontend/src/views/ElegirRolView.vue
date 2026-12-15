<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { RolUsuario } from '@/models/usuario.model'
import { useAuthStore } from '@/stores/auth'
import { UiButton, UiIcon, UiLogo, metaRol } from '@/ui'

const router = useRouter()
const auth = useAuthStore()

const descripcion: Record<RolUsuario, string> = {
  universitario: 'Tu proyecto, entregas y defensa.',
  docente: 'Asesoría y revisión de tus estudiantes.',
  jurado: 'Proyectos asignados, defensas y actas del tribunal.',
  administrador: 'Coordinación, usuarios y catálogos.',
}

const eligiendo = ref<RolUsuario | null>(null)

async function elegir(role: RolUsuario) {
  if (eligiendo.value) return
  eligiendo.value = role
  try {
    await auth.elegirRol(role)
    router.replace(auth.homePath)
  } finally {
    eligiendo.value = null
  }
}

async function cancelar() {
  await auth.logout()
  router.replace('/login')
}
</script>

<template>
  <div class="relative flex min-h-dvh items-center justify-center overflow-hidden bg-bg px-4 py-10">
    <div class="relative w-full max-w-md">
      <div class="mb-8 flex flex-col items-center gap-5 text-center">
        <UiLogo variant="full" size="lg" />
        <div>
          <h1 class="font-display text-xl font-bold text-text">¿Con qué rol quieres ingresar?</h1>
          <p class="mt-1.5 text-[13.5px] leading-relaxed text-text-muted">
            {{ auth.user?.nombre }}, tu cuenta tiene más de un rol. Puedes cambiar de rol en cualquier momento desde el
            menú de tu cuenta.
          </p>
        </div>
      </div>

      <div class="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
        <button
          v-for="role in auth.user?.roles ?? []"
          :key="role"
          type="button"
          :disabled="eligiendo !== null"
          class="group flex items-center gap-3.5 rounded-xl border border-border-subtle bg-surface-2 p-3.5 text-left transition-colors hover:border-accent hover:bg-accent-soft/40 disabled:opacity-60"
          @click="elegir(role)"
        >
          <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-fg">
            <UiIcon :name="metaRol[role].icon" :size="19" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[14px] font-semibold text-text">{{ metaRol[role].label }}</span>
            <span class="block text-[12.5px] text-text-muted">{{ descripcion[role] }}</span>
          </span>
          <UiIcon
            name="chevron-right"
            :size="16"
            class="text-text-subtle transition-transform group-hover:translate-x-0.5"
          />
        </button>
        <UiButton variant="ghost" block @click="cancelar">Cerrar sesión</UiButton>
      </div>
    </div>
  </div>
</template>
