<script setup lang="ts">
import { computed, ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { mensajeErrorFirebase } from '@/lib/firebase'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiInput,
  UiPageHeader,
  UiRadioGroup,
  formatDateTime,
  formatRelative,
  metaRol,
  useTheme,
  useToast,
  type DescriptionItem,
  type IconName,
} from '@/ui'

const auth = useAuthStore()
const toast = useToast()
const theme = useTheme()

const user = computed(() => auth.user)
const rol = computed(() => (user.value ? metaRol[user.value.rol] : null))

const datos = computed<DescriptionItem[]>(() => {
  const u = user.value
  if (!u) return []
  const items: DescriptionItem[] = [
    { key: 'email', label: 'Correo institucional', value: u.correo, icon: 'mail' },
    { key: 'role', label: 'Rol', value: rol.value?.label, icon: rol.value?.icon },
  ]
  if (u.rol === 'universitario') items.push({ key: 'code', label: 'Código universitario', value: u.codigoEstudiante ?? '—', icon: 'folder' })
  else items.push({ key: 'area', label: 'Área', value: u.area ?? '—', icon: 'tag' })
  if (u.creadoEn) items.push({ key: 'created', label: 'Cuenta creada', value: formatDateTime(u.creadoEn), icon: 'calendar' })
  if (u.ultimoAccesoEn) items.push({ key: 'access', label: 'Último ingreso', value: formatRelative(u.ultimoAccesoEn), icon: 'clock' })
  return items
})

// ── Preferencias ─────────────────────────────────────────────

const temaOpciones = [
  { value: 'light', label: 'Claro', icon: 'sun' as IconName },
  { value: 'dark', label: 'Oscuro', icon: 'moon' as IconName },
  { value: 'system', label: 'Del sistema', icon: 'monitor' as IconName },
]
const tema = computed({
  get: () => theme.mode.value,
  set: (v) => theme.setMode(v as 'light' | 'dark' | 'system'),
})

// ── Contraseña ───────────────────────────────────────────────

const actual = ref('')
const nueva = ref('')
const confirmacion = ref('')
const guardando = ref(false)
const errorServidor = ref('')

const errorNueva = computed(() => {
  if (!nueva.value) return ''
  if (nueva.value.length < 8) return 'Usa al menos 8 caracteres.'
  if (nueva.value === actual.value) return 'Debe ser distinta de la actual.'
  if (/sisinf/i.test(nueva.value)) return 'No uses la contraseña provisional.'
  return ''
})
const errorConfirmacion = computed(() =>
  confirmacion.value && confirmacion.value !== nueva.value ? 'Las contraseñas no coinciden.' : '',
)
const puedeGuardar = computed(
  () => !!actual.value && nueva.value.length >= 8 && !errorNueva.value && confirmacion.value === nueva.value,
)

async function cambiar() {
  if (!puedeGuardar.value || guardando.value) return
  guardando.value = true
  errorServidor.value = ''
  try {
    await auth.changeOwnPassword(actual.value, nueva.value)
    actual.value = ''
    nueva.value = ''
    confirmacion.value = ''
    toast.success('Contraseña actualizada', { icon: 'lock' })
  } catch (error) {
    errorServidor.value =
      mensajeErrorFirebase(error) === 'Correo o contraseña incorrectos.'
        ? 'La contraseña actual no es correcta.'
        : (mensajeErrorFirebase(error) ?? mensajeErrorApi(error, 'No se pudo cambiar la contraseña.'))
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader title="Mi perfil" description="Tus datos de cuenta y preferencias." icon="user" />

    <div v-if="user" class="grid items-start gap-5 lg:grid-cols-5">
      <div class="flex min-w-0 flex-col gap-5 lg:col-span-3">
        <UiCard>
          <div class="flex items-center gap-4">
            <UiAvatar :name="user.nombre" size="xl" />
            <div class="min-w-0">
              <p class="truncate text-[18px] font-semibold text-text">{{ user.nombre }}</p>
              <UiBadge v-if="rol" :tone="rol.tone" :icon="rol.icon" class="mt-1">{{ rol.label }}</UiBadge>
            </div>
          </div>
          <div class="mt-5">
            <UiDescriptionList :items="datos" :columns="2" />
          </div>
          <p class="mt-5 text-[12px] text-text-subtle">
            El nombre, el rol, el código y el área los administra coordinación. Si algo no es correcto, comunícate con ella.
          </p>
        </UiCard>

        <UiCard title="Preferencias" description="Se guardan en este navegador." icon="settings">
          <UiRadioGroup v-model="tema" label="Tema" :options="temaOpciones" variant="cards" :columns="3" />
        </UiCard>
      </div>

      <UiCard class="min-w-0 lg:col-span-2" title="Cambiar contraseña" icon="lock">
        <form class="flex flex-col gap-4" @submit.prevent="cambiar">
          <UiInput v-model="actual" type="password" label="Contraseña actual" autocomplete="current-password" required />
          <UiInput
            v-model="nueva"
            type="password"
            label="Nueva contraseña"
            autocomplete="new-password"
            :error="errorNueva || undefined"
            hint="Al menos 8 caracteres."
            required
          />
          <UiInput
            v-model="confirmacion"
            type="password"
            label="Repite la nueva contraseña"
            autocomplete="new-password"
            :error="errorConfirmacion || undefined"
            required
          />
          <UiAlert v-if="errorServidor" tone="danger" icon="alert-triangle">{{ errorServidor }}</UiAlert>
          <UiButton type="submit" icon="save" :disabled="!puedeGuardar" :loading="guardando">Guardar contraseña</UiButton>
        </form>
      </UiCard>
    </div>
  </div>
</template>
