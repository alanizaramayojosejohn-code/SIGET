import { computed, ref, watch } from 'vue'

export type ThemeMode = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'siget-theme'

function readStored(): ThemeMode {
  if (typeof localStorage === 'undefined') return 'system'
  const value = localStorage.getItem(STORAGE_KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

const mode = ref<ThemeMode>(readStored())
const systemDark = ref(
  typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches,
)

if (typeof window !== 'undefined') {
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', (e) => (systemDark.value = e.matches))
}

const isDark = computed(() =>
  mode.value === 'system' ? systemDark.value : mode.value === 'dark',
)

watch(
  isDark,
  (dark) => {
    if (typeof document === 'undefined') return
    document.documentElement.classList.toggle('dark', dark)
  },
  { immediate: true },
)

watch(mode, (value) => {
  if (typeof localStorage === 'undefined') return
  if (value === 'system') localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, value)
})

/** Control del tema claro/oscuro, persistido en localStorage. */
export function useTheme() {
  return {
    mode,
    isDark,
    setMode: (value: ThemeMode) => (mode.value = value),
    toggle: () => (mode.value = isDark.value ? 'light' : 'dark'),
  }
}
