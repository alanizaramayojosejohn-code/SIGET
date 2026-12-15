/**
 * Librería de interfaz de SIGET.
 * Importa desde `@/ui`:  import { UiButton, UiCard } from '@/ui'
 */

// ── Primitivos ─────────────────────────────────────────────
export { default as UiIcon } from './UiIcon.vue'
export { default as UiSpinner } from './UiSpinner.vue'
export { default as UiButton } from './UiButton.vue'
export { default as UiIconButton } from './UiIconButton.vue'
export { default as UiBadge } from './UiBadge.vue'
export { default as UiStatusBadge } from './UiStatusBadge.vue'
export { default as UiAvatar } from './UiAvatar.vue'
export { default as UiLogo } from './UiLogo.vue'

// ── Contenedores ───────────────────────────────────────────
export { default as UiCard } from './UiCard.vue'
export { default as UiPageHeader } from './UiPageHeader.vue'
export { default as UiStatCard } from './UiStatCard.vue'
export { default as UiDescriptionList } from './UiDescriptionList.vue'
export { default as UiEmptyState } from './UiEmptyState.vue'

// ── Formularios ────────────────────────────────────────────
export { default as UiFormField } from './UiFormField.vue'
export { default as UiInput } from './UiInput.vue'
export { default as UiTextarea } from './UiTextarea.vue'
export { default as UiSelect } from './UiSelect.vue'
export { default as UiCheckbox } from './UiCheckbox.vue'
export { default as UiRadioGroup } from './UiRadioGroup.vue'
export { default as UiSwitch } from './UiSwitch.vue'
export { default as UiFileDrop } from './UiFileDrop.vue'

// ── Datos ──────────────────────────────────────────────────
export { default as UiTable } from './UiTable.vue'
export { default as UiPagination } from './UiPagination.vue'
export { default as UiProgress } from './UiProgress.vue'
export { default as UiSkeleton } from './UiSkeleton.vue'
export { default as UiTimeline } from './UiTimeline.vue'
export { default as UiStepper } from './UiStepper.vue'
export { default as UiBarChart } from './UiBarChart.vue'
export { default as UiDonutChart } from './UiDonutChart.vue'
// UiEChart (ECharts) no se exporta aquí a propósito: se importa desde '@/ui/UiEChart.vue' para que
// la librería solo se descargue en las pantallas que la usan.

// ── Navegación ─────────────────────────────────────────────
export { default as UiTabs } from './UiTabs.vue'
export { default as UiBreadcrumb } from './UiBreadcrumb.vue'
export { default as UiDropdown } from './UiDropdown.vue'

// ── Superposiciones y feedback ─────────────────────────────
export { default as UiModal } from './UiModal.vue'
export { default as UiDrawer } from './UiDrawer.vue'
export { default as UiAlert } from './UiAlert.vue'
export { default as UiTooltip } from './UiTooltip.vue'
export { default as UiToaster } from './UiToaster.vue'
export { default as UiConfirmDialog } from './UiConfirmDialog.vue'
export { default as UiThemeToggle } from './UiThemeToggle.vue'

// ── Composables y utilidades ───────────────────────────────
export { useTheme } from './useTheme'
export type { ThemeMode } from './useTheme'
export { useToast } from './useToast'
export { useConfirm, confirmar } from './useConfirm'
export type { ConfirmOptions } from './useConfirm'
export { useCountUp, useReveal, prefersReducedMotion } from './useChartMotion'
export type { Toast, ToastOptions, ToastTone } from './useToast'
export { cn, uid, formatDate, formatDateTime, formatRelative, initials, formatBytes } from './utils'
export { icons, iconNames } from './icons'
export type { IconName } from './icons'
export {
  thesisStatusMeta,
  thesisFlow,
  roleMeta,
  tareaEstadoMeta,
  eventoTipoMeta,
} from './status'
export type { EstadoTesis, MetaEstado, UserRole, RoleMeta } from './status'
export type * from './types'
export { vSpotlight } from './spotlight'
