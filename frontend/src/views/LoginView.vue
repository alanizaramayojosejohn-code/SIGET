<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { firebaseErrorMessage } from '@/lib/firebase'
import { backendEnabled } from '@/lib/config'
import { useAuthStore } from '@/stores/auth'
import {
  UiButton,
  UiIconButton,
  UiInput,
  UiLogo,
  UiRadioGroup,
  roleMeta,
  useToast,
  type RadioOption,
  type UserRole,
} from '@/ui'

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const roleOptions: RadioOption[] = (Object.keys(roleMeta) as UserRole[]).map((key) => ({
  value: key,
  label: roleMeta[key].label,
  icon: roleMeta[key].icon,
}))

const role = ref<UserRole>('universitario')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const emailError = ref('')
const passwordError = ref('')
const submitting = ref(false)
const googleLoading = ref(false)

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(): boolean {
  emailError.value = ''
  passwordError.value = ''
  let valid = true

  const trimmed = email.value.trim()
  if (!trimmed) {
    emailError.value = 'Ingresa tu correo institucional.'
    valid = false
  } else if (!emailPattern.test(trimmed)) {
    emailError.value = 'El correo no tiene un formato válido.'
    valid = false
  }

  if (!password.value) {
    passwordError.value = 'Ingresa tu contraseña.'
    valid = false
  }

  return valid
}

/** Mensaje para el usuario: los errores del backend ya vienen redactados; los de Firebase se traducen. */
function failureMessage(error: unknown): string | null {
  if (error instanceof Error && !(error as { code?: string }).code) return error.message
  return firebaseErrorMessage(error)
}

async function submit() {
  if (!validate() || submitting.value) return
  submitting.value = true

  if (backendEnabled) {
    try {
      await auth.signInWithEmail(email.value.trim(), password.value)
      toast.success('Bienvenido de nuevo', { description: auth.user?.name, icon: 'check-circle' })
      router.push(`/${auth.user!.role}`)
    } catch (error) {
      const message = failureMessage(error)
      if (message) passwordError.value = message
    } finally {
      submitting.value = false
    }
    return
  }

  window.setTimeout(() => {
    auth.loginWithEmail(email.value.trim(), role.value)
    submitting.value = false
    toast.success('Bienvenido de nuevo', { description: auth.user?.name, icon: 'check-circle' })
    router.push(`/${role.value}`)
  }, 450)
}

async function loginWithGoogle() {
  if (googleLoading.value) return
  googleLoading.value = true

  if (backendEnabled) {
    try {
      await auth.signInWithGoogle()
      toast.success('Sesión iniciada con Google', { description: auth.user?.name, icon: 'check-circle' })
      router.push(`/${auth.user!.role}`)
    } catch (error) {
      const message = failureMessage(error)
      if (message) toast.error('No se pudo iniciar sesión', { description: message })
    } finally {
      googleLoading.value = false
    }
    return
  }

  window.setTimeout(() => {
    auth.loginWithGoogle(role.value)
    googleLoading.value = false
    toast.success('Sesión iniciada con Google', { description: auth.user?.name, icon: 'check-circle' })
    router.push(`/${role.value}`)
  }, 550)
}
</script>

<template>
  <div class="relative flex min-h-dvh items-center justify-center overflow-hidden bg-bg px-4 py-10">
    <div
      class="pointer-events-none absolute -top-32 -left-32 size-96 rounded-full bg-navy-500/15 blur-3xl"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute -right-32 -bottom-32 size-96 rounded-full bg-crimson-500/15 blur-3xl"
      aria-hidden="true"
    />

    <div class="relative w-full max-w-md">
      <div class="mb-8 flex flex-col items-center gap-5 text-center">
        <UiLogo variant="full" size="lg" />
        <div>
          <h1 class="font-display text-xl font-bold text-text">Iniciar sesión</h1>
          <p class="mt-1.5 text-[13.5px] leading-relaxed text-text-muted">
            Accede con tu cuenta institucional para continuar en SIGET.
          </p>
        </div>
      </div>

      <div class="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-7">
        <template v-if="!backendEnabled">
        <UiRadioGroup
          v-model="role"
          label="Entrar como"
          hint="Aún no hay backend conectado: elige el rol con el que quieres explorar SIGET."
          :options="roleOptions"
          variant="cards"
          :columns="2"
        />

        <div class="my-5 flex items-center gap-3">
          <span class="h-px flex-1 bg-border-subtle" />
        </div>
        </template>

        <UiButton
          variant="outline"
          size="lg"
          block
          :loading="googleLoading"
          @click="loginWithGoogle"
        >
          <svg v-if="!googleLoading" viewBox="0 0 18 18" class="size-[18px] shrink-0" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
            />
            <path
              fill="#34A853"
              d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
            />
            <path
              fill="#FBBC05"
              d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
            />
            <path
              fill="#EA4335"
              d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
            />
          </svg>
          <span>Continuar con Google</span>
        </UiButton>

        <div class="my-5 flex items-center gap-3">
          <span class="h-px flex-1 bg-border-subtle" />
          <span class="text-[11.5px] font-medium tracking-wide text-text-subtle uppercase">
            o con tu correo
          </span>
          <span class="h-px flex-1 bg-border-subtle" />
        </div>

        <form class="flex flex-col gap-4" @submit.prevent="submit">
          <UiInput
            v-model="email"
            type="email"
            label="Correo electrónico"
            placeholder="nombre@sistemas.edu.bo"
            icon="mail"
            autocomplete="username"
            :error="emailError"
            required
          />

          <UiInput
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            label="Contraseña"
            placeholder="••••••••"
            icon="lock"
            autocomplete="current-password"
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

          <UiButton type="submit" size="lg" block :loading="submitting" class="mt-1">
            Iniciar sesión
          </UiButton>
        </form>
      </div>

      <p class="mt-6 text-center text-[12px] text-text-subtle">
        ¿Problemas para ingresar? Escribe a la Oficina de Tecnologías de Información.
      </p>
    </div>
  </div>
</template>
