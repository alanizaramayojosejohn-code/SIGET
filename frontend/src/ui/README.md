# Librería de interfaz · SIGET

Componentes base del módulo de gestión de tesis. Todo se importa desde el barril:

```ts
import { UiButton, UiCard, UiTable, useToast } from '@/ui'
```

## Tokens

Los colores viven en `src/style.css`. Hay dos capas:

- **Escalas de marca** (`navy`, `steel`, `crimson`) — fijas, derivadas de los logos de
  `public/`. Se usan como `bg-navy-900`, `text-steel-500`, etc.
- **Tokens semánticos** (`surface`, `text`, `primary`, `danger`, `border`…) — cambian solos
  entre claro y oscuro. **Usa siempre estos en los componentes**: `bg-surface`, `text-text-muted`,
  `border-border`, `bg-primary text-primary-fg`.

El modo oscuro se activa con la clase `.dark` en `<html>`; lo gestiona `useTheme()` y un script
anti-parpadeo en `index.html`.

## Catálogo

| Grupo | Componentes |
| --- | --- |
| Primitivos | `UiIcon` `UiSpinner` `UiButton` `UiIconButton` `UiBadge` `UiStatusBadge` `UiAvatar` `UiLogo` |
| Contenedores | `UiCard` `UiPageHeader` `UiStatCard` `UiDescriptionList` `UiEmptyState` |
| Formularios | `UiFormField` `UiInput` `UiTextarea` `UiSelect` `UiCheckbox` `UiRadioGroup` `UiSwitch` `UiFileDrop` |
| Datos | `UiTable` `UiPagination` `UiProgress` `UiSkeleton` `UiTimeline` `UiStepper` |
| Navegación | `UiTabs` `UiBreadcrumb` `UiDropdown` |
| Superposiciones | `UiModal` `UiDrawer` `UiAlert` `UiTooltip` `UiToaster` `UiThemeToggle` |

Composables: `useTheme()`, `useToast()`.
Utilidades: `cn()`, `uid()`, `formatDate()`, `formatDateTime()`, `formatRelative()`, `initials()`, `formatBytes()`.

## Dominio

`status.ts` concentra el vocabulario del flujo de tesis:

- `ThesisStatus` y `thesisStatusMeta` — etiqueta, tono e icono de cada estado.
- `thesisFlow` — orden canónico para `UiStepper`.
- `UserRole` y `roleMeta` — los cinco roles del sistema.

`UiStatusBadge` lee ese mapa, así que un cambio de color de estado se hace en un solo sitio.

## Convenciones

- Los iconos se declaran en `icons.ts` (trazo lineal, 24×24). `UiIcon` solo los pinta.
- Los tipos públicos están en `types.ts`, no dentro de los SFC (`vue-tsc` no exporta tipos
  declarados en `<script setup>`).
- Los componentes de formulario usan `defineModel()`; los de superposición usan
  `defineModel('open')`.
- Nada de clases de Tailwind construidas por interpolación (`bg-${x}-500`): no se detectan al
  escanear. Usa `style` con `var(--color-…)` o un mapa de clases completas.

## Vista de referencia

`/ui` (`src/views/ShowcaseView.vue`) renderiza todo el catálogo con datos del dominio. Sirve para
validar cambios de diseño en ambos temas antes de llevarlos a las vistas reales.
