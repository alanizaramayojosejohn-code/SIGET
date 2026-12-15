# Arquitectura del frontend (SIGET)

> Documento normativo. Toda pantalla nueva o refactor debe seguir estas reglas.
> Última actualización: 2026-11.

## 1. Por qué existe este documento

El frontend creció sin una frontera clara entre capas:

- 16 vistas llaman a `@/lib/api` directamente (`UsuariosView`, `TesisListView`, `CronogramaView`, etc.).
- Los stores mezclan cuatro responsabilidades: estado, peticiones HTTP, mapeo de DTOs y avisos (`useToast`).
- `stores/jurado.ts` (480 líneas), `asesor.ts` (509) y `estudiante.ts` (464) son difíciles de probar.
- `views/UsuariosView.vue` tiene 1264 líneas; `PanelAdministradorView.vue`, 881; `TesisListView.vue`, 823.
- No existe carpeta `composables/`: cada vista reimplementa loading, error, filtros y paginación.
- Los datos simulados (`seed*`, `SIMULATED_USERS`, `backendEnabled`) viven dentro de stores y vistas.

Consecuencias: lógica duplicada, cambios que rompen varias pantallas, imposibilidad de testear sin montar un componente, y una doble fuente de verdad (demo vs. backend).

La arquitectura de este documento resuelve eso con cuatro capas y una regla de dependencia explícita.

## 2. Decisión: cuatro capas

```
.vue  (presentación)
  │  usa
  ▼
composables  (lógica de pantalla)
  │  usa
  ▼
stores  (estado global compartido)
  │  usa
  ▼
services  (acceso a datos)
  │  usa
  ▼
lib/http  (axios, token, paginación, AppError)
```

Apoyo transversal: `models/` (tipos), `ui/` (design system), `lib/` (config, firebase, exportar, tabular), `router/`, `layouts/`.

### 2.1 Responsabilidad de cada capa

| Capa | Responsabilidad | Puede contener | No puede contener |
| --- | --- | --- | --- |
| `services/` | Una función = un endpoint. Traduce DTO de API a modelo de dominio. | `http`, parámetros, mapeadores | `ref`, `computed`, Pinia, `useToast`, navegación |
| `stores/` | Estado compartido entre rutas/paneles y orquestación de acciones. | `ref`, `computed`, getters, acciones | `axios`/`api.*`, `useToast`, DTOs sin mapear |
| `composables/` | Estado y efectos de una pantalla: formularios, filtros, paginación, confirmaciones, toasts. | `ref`, `computed`, `watch`, `useToast`, router | Estado global, peticiones HTTP directas |
| `.vue` | Presentación: template, props/emits, wiring del composable y del store. | imports de `@/ui`, `@/components`, composables | `api.*`, reglas de negocio, mapeos de DTO |

Regla de decisión:

- ¿El estado se comparte entre pantallas o rutas? → **store**.
- ¿El estado solo vive en esta pantalla? → **composable**.
- ¿Es una petición pura a la API? → **service**.

## 3. Reglas de dependencia

```
views        → composables, stores, components, ui, models
composables  → stores, services, ui, models, router
stores       → services, models
services     → lib/http, models
ui / lib     → independientes del dominio
```

Prohibido:

- `view → services` directo.
- `service → store`, `service → vue`, `service → ui`.
- `store → ui` (incluido `useToast`).
- `models → ui` o `models → services`.
- Cualquier `import` de `@/views` desde otra capa.

Si una vista necesita una petición, la expone un composable o el store; nunca la vista.

## 4. Estructura de carpetas

```
src/
├── main.ts
├── App.vue
├── style.css
├── models/                    # tipos de dominio y DTOs (sufijo Api)
│   ├── tesis.model.ts
│   ├── jurado.model.ts
│   ├── tarea.model.ts
│   ├── usuario.model.ts
│   ├── agenda.model.ts
│   ├── catalogo.model.ts
│   ├── auditoria.model.ts
│   ├── notificacion.model.ts
│   ├── planilla.model.ts
│   ├── exportacion.model.ts
│   ├── ui.model.ts
│   └── vistas.model.ts        # reemplaza interface.config.ts
├── services/                  # acceso a datos, sin Vue
│   ├── http.ts                # axios + interceptor de token + listarTodo + AppError
│   ├── auth.service.ts
│   ├── tesis.service.ts
│   ├── asignaciones.service.ts
│   ├── tareas.service.ts
│   ├── defensas.service.ts
│   ├── evaluaciones.service.ts
│   ├── agenda.service.ts
│   ├── catalogos.service.ts
│   ├── usuarios.service.ts
│   ├── auditoria.service.ts
│   ├── notificaciones.service.ts
│   └── reportes.service.ts
├── stores/                    # estado global Pinia
│   ├── auth.ts
│   ├── jurado.ts
│   ├── asesor.ts
│   ├── estudiante.ts
│   └── notificaciones.ts
├── composables/               # lógica reutilizable de pantalla
│   ├── useAsyncTask.ts        # { cargando, error, ejecutar() }
│   ├── useListado.ts          # carga + búsqueda + filtros + orden + paginación
│   ├── useExportar.ts         # envuelve lib/exportar + toast
│   ├── useTesisDetalle.ts     # detalle del expediente
│   ├── useShowcase.ts         # demostración interna del design system
│   ├── jurado/                # (pendiente)
│   │   ├── useActasJurado.ts
│   │   ├── useEvaluacionJurado.ts
│   │   └── useTesisJurado.ts
│   └── admin/
│       ├── useUsuarios.ts
│       ├── usePanelAdministrador.ts
│       ├── useTesisListado.ts
│       ├── useCronograma.ts
│       ├── useDesignaciones.ts
│       └── useSustentaciones.ts   # (pendiente)
├── components/                # componentes de dominio reutilizables
├── views/                     # solo presentación
├── ui/                        # design system (sin cambios)
├── layouts/
├── router/
└── lib/                       # infraestructura genérica: config, firebase, exportar, tabular
```

`mocks/` no existe: no hay datos simulados (ver sección 6).

## 5. Convención de nombres

**Idioma:** dominio, acciones, variables y comentarios en español. Se mantienen en inglés solo los términos técnicos reservados: `service`, `model`, `store`, `composable`, `view`, `component`, `layout`, `router`, `use`, `API`, `DTO`, `HTTP`.

| Elemento | Patrón | Ejemplo |
| --- | --- | --- |
| Servicio | `<dominio>.service.ts` | `tesis.service.ts`, `defensas.service.ts` |
| Función de servicio | verbo + sustantivo, español | `listarTesis()`, `obtenerDefensa(id)`, `cerrarActa(id)` |
| Modelo | `<dominio>.model.ts` | `jurado.model.ts` |
| DTO de API | sufijo `Api` dentro del modelo | `EvaluacionApi`, `SustentacionApi` |
| Store | `stores/<dominio>.ts` | `stores/jurado.ts` |
| Acción de store | imperativo, español | `cargar()`, `ponerNota()`, `reiniciar()` |
| Getter de store | sustantivo, español | `actas`, `notaDe()`, `tesisPorId()` |
| Composable | `use` + dominio en español | `useActasJurado.ts`, `useUsuarios.ts` |
| Composable genérico | `use` + concepto en español | `useListado.ts`, `useExportar.ts` |
| Vista | `<Pantalla>View.vue` | `ActasJuradoView.vue` |
| Componente | `<Nombre>Modal.vue`, `<Nombre>Card.vue` | `RegistrarPropuestaModal.vue` |
| Constante | mayúsculas con guion bajo | `NOTA_APROBATORIA` |

No usar: `servicio.ts`, `modelo.ts`, `tienda.ts`, `componente.ts`, ni mezclar inglés y español en el mismo identificador (`getTesis` → `obtenerTesis`).

## 6. Sin datos simulados: todo contra el backend

**Decisión:** se elimina el modo demostración. La aplicación siempre usa la API real.

Se retira:

- `SIMULATED_USERS` y el inicio de sesión simulado en `stores/auth.ts`.
- Los arreglos `seed*` y `inDays()` de relleno en stores y vistas.
- Las ramas `if (backendEnabled) { ... } else { ... }` en stores y vistas.
- La carpeta `mocks/` (si se hubiera creado).
- El flag `backendEnabled` como interruptor de comportamiento.

Se conserva y refuerza:

- `lib/config.ts` valida que existan `VITE_API_URL` y la configuración de Firebase; si faltan, la aplicación falla al arrancar con un mensaje claro, en lugar de caer silenciosamente a datos falsos.
- El arranque de sesión y la restauración del usuario se hacen siempre contra Firebase + `GET /auth/yo`.
- Los estados vacíos se muestran con `UiEmptyState` y los errores con `apiErrorMessage`.

**Por qué:** dos fuentes de verdad producen bugs que solo aparecen en un modo, duplican el mantenimiento de cada pantalla y hacen que las pruebas no representen producción. Con una sola fuente (backend), el contrato de la API es la verdad y los errores aparecen temprano.

## 7. Mapa de services a endpoints del backend

| Service | Endpoints |
| --- | --- |
| `auth.service.ts` | `GET /auth/yo`, `POST /auth/password` |
| `tesis.service.ts` | `GET/POST /tesis`, `GET /tesis/mia`, `GET/PATCH /tesis/:id`, `GET/POST /tesis/:id/report`, `GET /tesis/:id/report/:informeId/file`, `GET /tesis/:id/evaluations` |
| `asignaciones.service.ts` | `POST/PATCH/DELETE /assignments`, `POST/DELETE /assignments/:id/materials` |
| `tareas.service.ts` | `GET /tasks`, `GET /tasks/:id`, `POST /tasks/:id/submissions`, `GET /tasks/:id/submissions/:entregaId/file`, `GET /tasks/:id/materials/:materialId/file`, `POST /tasks/:id/review` |
| `observaciones.service.ts` | `GET /observations`, `POST /observations/:id/resolve` |
| `defensas.service.ts` | `GET/POST /defenses`, `GET/PATCH/DELETE /defenses/:id`, `PUT /defenses/:id/score`, `POST /defenses/:id/hold`, `POST /defenses/:id/close` |
| `jurado/evaluaciones.service.ts` | `GET /evaluations/mia`, `GET /rubric`, `GET /tesis/:id/evaluation`, `PUT /tesis/:id/evaluation/scores`, `POST /tesis/:id/evaluation/observations`, `DELETE /tesis/:id/evaluation/observations/:observationId`, `POST /tesis/:id/evaluation/verdict` |
| `agenda.service.ts` | `GET /schedule` |
| `eventos.service.ts` | `POST /events`, `PATCH/DELETE /events/:id` |
| `catalogos.service.ts` | `GET/POST/PATCH/DELETE /catalogos/lineas`, `GET/POST/PATCH /catalogos/periodos` |
| `usuarios.service.ts` | `GET/POST /usuarios`, `PATCH /usuarios/:id`, `GET /asesores/carga`, `PUT /tesis/:id/tutores/:tutorId`, `PUT /tesis/:id/jurado`, `POST /importaciones/estudiantes` |
| `auditoria.service.ts` | `GET /auditoria`, `GET /tesis/:id/historial` |
| `notificaciones.service.ts` | `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all` |

## 8. Ejemplo aplicado: `ActasJuradoView.vue`

Antes:

- La vista calculaba `resultado`, manejaba `onNota` y `cerrar` con `try/catch`.
- El store hacía HTTP (`PUT /defenses/:id/score`, `POST /defenses/:id/close`) y mostraba toasts.

Después:

- `services/defensas.service.ts`: `ponerNota(id, nota)`, `cerrarActa(id)`.
- `stores/jurado.ts`: mantiene `sustentaciones`, `notaActa()`, `actas`, `NOTA_APROBATORIA`; delega en el service; sin `useToast`.
- `composables/jurado/useActasJurado.ts`: `onNota()`, `cerrar()` (con toast de éxito/error), `resultado()`.
- `ActasJuradoView.vue`: `const { onNota, cerrar, resultado } = useActasJurado()` y template.

Resultado: la vista baja a presentación, el store queda testeable sin HTTP y la acción es reutilizable por Actas de coordinación.

## 9. Plan de migración

1. **Base**: crear `services/http.ts` (mover el cliente de `lib/api.ts`), `lib/apiErrorMessage` y `models/vistas.model.ts`.
2. **Services por dominio**: extraer las llamadas de `stores/*` y de las 16 vistas que importan `@/lib/api`.
3. **Composables genéricos**: `useAsyncTask`, `useListado`, `useExportar`.
4. **Refactor de vistas grandes**, de mayor a menor: `UsuariosView` (1264) → `PanelAdministradorView` (881) → `ShowcaseView` (869) → `TesisListView` (823) → `CronogramaView` (627) → `TesisDetalleView` (622) → `DesignacionesView` (587).
5. **Eliminar datos simulados**: quitar `backendEnabled`, `SIMULATED_USERS`, `seed*`, ramas demo y persistencia local de sesión; validar env al arrancar.
6. **Guardarraíles**: reglas de frontera con ESLint (`eslint-plugin-boundaries` o `dependency-cruiser`) y `vue-tsc` en CI.

### Estado

- Fase 1 completada: `services/http.ts`, `lib/apiErrorMessage.ts` y `models/vistas.model.ts` creados. `interface.config.ts` fue reemplazado por `models/vistas.model.ts`.
- Fase 2 completada: services por dominio (`auth`, `agenda`, `asignaciones`, `auditoria`, `catalogos`, `defensas`, `eventos`, `notificaciones`, `observaciones`, `tareas`, `tesis`, `usuarios`, `jurado/*`). Los 5 stores y las 16 vistas usan services; `lib/api.ts` se eliminó y no queda ninguna referencia a `@/lib/api`.
- Fase 3 completada: composables genéricos `useAsyncTask`, `useListado` (carga, búsqueda, filtros, orden y paginación) y `useExportar`.
- Fase 4 completada: las vistas grandes quedaron como presentación y wiring. La lógica vive en `admin/useUsuarios` (977 → 485), `admin/usePanelAdministrador` (670 → 363), `useShowcase` (943 → 688), `admin/useTesisListado` (634 → 337), `useTesisDetalle` (588 → 333), `admin/useCronograma` (566 → 305) y `admin/useDesignaciones` (538 → 261).
- Fase 5 completada: no queda `backendEnabled`, `SIMULATED_USERS`, `seed*`, `inDays()`, carpeta `mocks/` ni `lib/api.ts`; la sesión solo se restaura con Firebase + `GET /auth/yo` y `lib/config.ts` falla al arrancar si faltan variables de entorno. Se añadieron estados vacíos con `UiEmptyState` en `TutoresView`, `PanelAdministradorView` y `ReportesView`. `ShowcaseView` se conserva como referencia interna del design system: sus datos de muestra no alimentan ninguna pantalla ni representan datos del backend.
- Fase 6 pendiente: guardarraíles ESLint (`eslint-plugin-boundaries` o `dependency-cruiser`) y `vue-tsc` en CI.

## 10. Checklist de revisión (PR)

- [ ] La vista no importa `@/lib/api` ni `axios`.
- [ ] El store no importa `@/lib/api`, `axios` ni `useToast`.
- [ ] El service no importa `vue`, `pinia`, `@/ui` ni `@/stores`.
- [ ] Los DTOs (`*Api`) se mapean a modelos en el service, no en la vista.
- [ ] No se agregan datos simulados ni ramas de modo demostración.
- [ ] Nombres de dominio en español; solo los términos técnicos reservados en inglés.
- [ ] `npm run build` (`vue-tsc -b && vite build`) pasa sin errores.

## 11. Dónde vive este documento y por qué

Ubicación: `docs/arquitectura-frontend.md` en la raíz del repositorio.

Por qué:

- Es transversal: lo consultan quienes tocan `frontend/` y quienes ajustan contratos en `backend/`.
- Queda junto a `PENDIENTES.md`, que ya describe trabajo de ambas partes, y no se mezcla con el código ni con `node_modules`.
- `docs/` es el lugar convencional para decisiones de arquitectura; una carpeta dentro de `frontend/` se pierde al empaquetar o desplegar solo ese directorio.
- Al versionarse en la raíz, los enlaces desde PRs y desde `PENDIENTES.md` son estables.
