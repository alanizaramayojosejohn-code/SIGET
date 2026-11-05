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
| Gráficas | `UiBarChart` `UiDonutChart` |
| Navegación | `UiTabs` `UiBreadcrumb` `UiDropdown` |
| Superposiciones | `UiModal` `UiDrawer` `UiAlert` `UiTooltip` `UiToaster` `UiThemeToggle` |

Composables: `useTheme()`, `useToast()`, `useReveal()` y `useCountUp()` (animación de gráficas).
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

## Gráficas

- **`UiBarChart`** — una sola serie, horizontal o vertical (en móvil la vertical se dibuja horizontal). Barras de ≤ 24 px
  con punta redondeada y base recta, valor en la punta, línea de referencia opcional (`reference`) y botón **Ver tabla**.
- **`UiDonutChart`** — partes de un todo con pocos estados (≤ 6). Su leyenda lista nombre, cantidad y porcentaje, así que es
  también la vista de tabla; al pasar por un segmento o por su fila, el centro muestra ese valor.
- Animación: las marcas crecen al montarse (`--ease-premium`, escalonadas) y la cifra central cuenta hasta su valor.
  Con `prefers-reduced-motion` se dibujan sin animar.

**Colores (`--chart-*` en `style.css`).** `series` para la serie única; los estados tienen significado fijo:
`pending` (gris), `progress` (azul), `good` (verde), `warning` (ámbar) y `critical` (carmesí). La paleta se validó con
el validador de daltonismo en ambos temas (todos los pares: ΔE CVD ≥ 11,3; visión normal ≥ 18,4). El rojo es el carmesí de
la marca (`#b01c2e`) y no un rojo medio: con el rojo habitual, aprobado y desaprobado se confunden con deuteranopia (ΔE 4,1).
Ámbar y gris quedan por debajo de 3:1 de contraste, por eso **toda gráfica muestra sus valores en texto** (leyenda o tabla) y
nunca depende solo del color. No uses estos tonos para series que no sean estados.
