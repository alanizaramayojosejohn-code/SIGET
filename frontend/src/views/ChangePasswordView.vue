<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useAuthStore } from '@/stores/auth'
import { UiAlert, UiButton, UiIconButton, UiInput, UiLogo, useToast } from '@/ui'

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const password = ref('')
const confirmation = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const serverError = ref('')

const passwordError = computed(() => {
  const value = password.value
  if (!value) return ''
  if (value.length < 8) return 'Usa al menos 8 caracteres.'
  if (/sisinf/i.test(value)) return 'No uses la contraseña provisional.'
  return ''
})

const confirmationError = computed(() =>
  confirmation.value && confirmation.value !== password.value ? 'Las contraseñas no coinciden.' : '',
)

const canSubmit = computed(
  () => password.value.length >= 8 && !passwordError.value && confirmation.value === password.value,
)

async function submit() {
  if (!canSubmit.value || submitting.value) return
  submitting.value = true
  serverError.value = ''
  try {
    await auth.changePassword(password.value)
    toast.success('Contraseña actualizada', { description: 'Ya puedes usar SIGET.', icon: 'check-circle' })
    router.replace(`/${auth.user!.role}`)
  } catch (error) {
    serverError.value = apiErrorMessage(error, 'No se pudo cambiar la contraseña. Inténtalo de nuevo.')
  } finally {
    submitting.value = false
  }
}

async function cancel() {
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
          <h1 class="font-display text-xl font-bold text-text">Cambia tu contraseña</h1>
          <p class="mt-1.5 text-[13.5px] leading-relaxed text-text-muted">
            {{ auth.user?.name }}, tu cuenta se creó con una contraseña provisional. Elige una propia para continuar en
            SIGET.
          </p>
        </div>
      </div>

      <form class="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-7" @submit.prevent="submit">
        <UiAlert v-if="serverError" tone="danger" title="No se pudo cambiar">{{ serverError }}</UiAlert>

        <UiInput
          v-model="password"
          :type="showPassword ? 'text' : 'password'"
          label="Nueva contraseña"
          icon="lock"
          autocomplete="new-password"
          hint="Mínimo 8 caracteres. No uses tu carnet ni tu correo."
          :error="passwordError"
          required
        >
          <template #suffix>
            <UiIconButton
              icon="eye"
              :label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              size="sm"
              @click="showPassword = !showPassword"
            />
          </template>
        </UiInput>

        <UiInput
          v-model="confirmation"
          :type="showPassword ? 'text' : 'password'"
          label="Repite la contraseña"
          icon="lock"
          autocomplete="new-password"
          :error="confirmationError"
          required
        />

        <UiButton type="submit" size="lg" block :loading="submitting" :disabled="!canSubmit" class="mt-1">
          Guardar contraseña
        </UiButton>
        <UiButton variant="ghost" block @click="cancel">Cerrar sesión</UiButton>
      </form>
    </div>
  </div>
</template>
