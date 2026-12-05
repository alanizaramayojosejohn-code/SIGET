# Migración del backend: NestJS → Express

Documento vivo del plan de migración. **Actualízalo al cerrar cada fase** para que
la siguiente sesión sepa dónde retomar sin releer todo el código.

Última actualización: fases 3 y 4 cerradas (todos los módulos del `AppModule` portados a Express).

## Objetivo

Sustituir NestJS por **Node.js + Express 5** manteniendo el mismo contrato HTTP que
consume el frontend, con una arquitectura modular explícita:

```
backend/src/
  app.ts                  # crea la app Express (middlewares globales, montaje /api)
  container.ts            # composition root: repos, servicios y routers
  main.express.ts         # arranque (DataSource + escucha)
  config/                 # env + validación (reutiliza env.validation)
  db/                     # DataSource de TypeORM
  core/                   # infraestructura transversal
    auth/                 # authenticate (guard), authorize (roles), Firebase
    audit/                # contexto ALS de auditoría
    http/                 # errores, validación, docs, router protegido
    uploads/              # multer
  modules/<feature>/      # un módulo por caso de uso
    <feature>.controller.ts   # HTTP: rutas, validación, códigos de estado
    <feature>.service.ts      # lógica de negocio (sin Express)
    <feature>.repository.ts   # opcional, si hace falta aislar TypeORM
    dto/                      # DTOs del módulo (class-validator)
    entities/                 # entidades del módulo (fase de limpieza)
```

Regla: **los controladores no contienen lógica**; los servicios no conocen `req`/`res`.

## Principios

1. **Paridad antes que limpieza.** Mientras convivan Nest y Express, ambos deben
   compilar y responder igual. No se mueve nada que rompa la app Nest.
2. **Un módulo a la vez.** Se porta, se monta en `container.ts`, se prueba y se pasa
   al siguiente.
3. **Contrato congelado.** Rutas, códigos de estado y forma de los errores no cambian.
4. **DTOs propios del módulo.** Los DTOs de Express viven en `modules/<x>/dto` y no
   importan `@nestjs/swagger` (así el runtime Express no arrastra Nest).
5. **Entidades diferidas.** Las entidades siguen en sus carpetas originales hasta la
   fase de limpieza, porque `User` la usan auth, auditoría y casi todos los módulos.

## Contrato HTTP que no debe romperse

- Prefijo global `/api`.
- Errores con forma `{ statusCode, message, error }`; `message` puede ser `string[]`
  (errores de validación de class-validator).
- `code: 'PASSWORD_CHANGE_REQUIRED'` cuando hay contraseña provisional pendiente
  (lo verifica `test/imports.e2e-spec.ts`).
- `413` para `MulterError` con `LIMIT_FILE_SIZE`.
- `404` con `Cannot GET /ruta`.
- Swagger en `/api/docs` y `/api/docs-json`.
- Orden de rutas sensible: `/theses/mine` antes de `/theses/:id`.
- El frontend lee `error.response.data.message` (`frontend/src/lib/apiErrorMessage.ts`).

## Mapa de equivalencias Nest → Express

| Nest | Express |
| --- | --- |
| `@Module` / DI | `container.ts` (instanciación explícita) |
| `@Controller('x')` | `class XController { router: Router }` |
| `@Get/@Post/@Patch/@Delete` | `router.get/post/patch/delete` |
| `@Body()` + `ValidationPipe` | `validateBody(Dto)` → `req.body` tipado |
| `@Query()` + `ValidationPipe` | `validateQuery(Dto)` → `req.validatedQuery` |
| `ParseUUIDPipe` | `uuidParam('id')` |
| `AuthGuard` | `authenticate(deps, options)` |
| `RolesGuard` + `@Roles` | `authorize('administrador')` |
| `@CurrentUser()` | `req.user` |
| `HttpException` | clases de `core/http/errors.ts` |
| `@nestjs/swagger` | `swagger-jsdoc` + `swagger-ui-express` |
| `Interceptor` de auditoría | `withAuditContext` (ALS) |

## Fases

### Fase 0 — Preparación (hecha)
- [x] Dependencias Express instaladas y scripts `*:express`.
- [x] `tsconfig.build.json` para emitir sin los specs que fallan por tipos.
- [x] Configuración reutilizando `env.validation.ts`.

### Fase 1 — Núcleo (hecha)
- [x] `core/http/errors.ts` y `error-handler.ts` con la forma de error de Nest.
- [x] `core/http/validate.ts` (body/query con class-validator).
- [x] `core/http/uuid-param.ts`, `core/http/docs.ts`.
- [x] `core/auth/*` (Firebase, `authenticate`, `authorize`).
- [x] `core/audit/audit-context.middleware.ts` reutilizando el ALS existente.
- [x] `core/uploads/multer.ts`.
- [x] `db/data-source.ts` con entidades explícitas y subscribers.
- [x] `app.ts`, `container.ts`, `main.express.ts`.
- [x] `modules/salud`, `modules/auth` (me, password).
- [x] `modules/usuarios/usuarios.service.ts`.
- [x] Smoke test `test/express.e2e-spec.ts` (sin PostgreSQL).

### Fase 2 — Módulos básicos (hecha)
- [x] `core/http/protected-router.ts` (auth + auditoría en un solo helper).
- [x] `modules/auth` refactorizado para usar `protectedRouter`.
- [x] `modules/usuarios` (controlador + servicio + DTOs).
- [x] `modules/catalogos` (controlador + servicio + DTOs).
- [x] `modules/notificaciones` (controlador + servicio + DTOs).
- [x] Todo montado en `container.ts`.
- [x] Smoke test ampliado (auth, roles, catálogos, notificaciones).
- [ ] Pendiente: ejecutar la suite e2e real contra PostgreSQL (requiere DB).

Rutas portadas:

| Módulo | Rutas |
| --- | --- |
| users | `GET/POST /api/users`, `GET/PATCH /api/users/:id` (admin) |
| catalogs | `GET/POST /api/catalogs/lines`, `PATCH/DELETE /api/catalogs/lines/:id`, `GET/POST /api/catalogs/periods`, `PATCH /api/catalogs/periods/:id` |
| notifications | `GET /api/notifications`, `POST /api/notifications/read-all`, `POST /api/notifications/:id/read` |

### Fase 3 — Tesis y flujo académico (hecha)
- [x] `modules/tesis` (controlador + `TesisService` + `JuradoService` + DTOs).
- [x] `modules/tesis/asesores.controller.ts` (`GET /api/advisors/load`).
- [x] Rutas montadas en `container.ts`; orden `/theses/mine` antes de `/:id`.
- [x] `modules/almacenamiento` (`AlmacenamientoArchivos`, `AlmacenamientoDiscoLocal`,
  `subidas`) expuesto en el contenedor para documentos/importaciones.
- [x] `modules/asignaciones` (`AsignacionesController`, `AsignacionesService`,
  `TareasController`, `TareasService`, DTOs y vistas).
- [x] `modules/revisiones` (`RevisionesController`, `RevisionesService`, DTOs y
  vistas) para revisión de entregas y observaciones.
- [x] `modules/defensas` (`DefensasController`, `DefensasService`, DTOs y vistas)
  para programación, realización y acta de defensas.
- [x] `modules/importaciones` (`ImportacionesController`, `ImportacionesService`,
  DTO) para el alta masiva de estudiantes (`POST /api/imports/students`).
- [x] `modules/reportes` (`ReportesController`, `ReportesService`, DTO) para el
  informe final (`/api/theses/:id/report`), reutilizando `modules/almacenamiento`.
- [x] `modules/auditoria` (`AuditoriaController`, `AuditoriaService`, DTO) para
  `GET /api/audit` y `GET /api/theses/:id/history`.
- [x] Smoke test ampliado a 28/28 (35/35 tras la fase 4).
- [ ] Validar consultas TypeORM contra PostgreSQL.

`dashboard` no es un módulo del backend: el panel del administrador compone datos de
`/theses`, `/users`, `/advisors/load`, `/tasks` y `/audit`, ya portados.

Rutas portadas en esta fase:

| Módulo | Rutas |
| --- | --- |
| theses | `GET /api/theses`, `GET /api/theses/mine`, `GET /api/theses/:id`, `POST /api/theses`, `PATCH /api/theses/:id`, `PUT/DELETE /api/theses/:id/tutors/:tutorId`, `PUT/DELETE /api/theses/:id/jury` |
| advisors | `GET /api/advisors/load` |
| assignments | `GET/POST /api/assignments`, `GET/PATCH/DELETE /api/assignments/:id`, `POST/DELETE /api/assignments/:id/materials[/:materialId]` |
| tasks | `GET /api/tasks`, `GET /api/tasks/:id`, `POST /api/tasks/:id/submissions`, `GET /api/tasks/:id/submissions/:submissionId/file`, `GET /api/tasks/:id/materials/:materialId/file` |
| reviews | `POST /api/tasks/:id/review`, `GET /api/observations`, `POST /api/observations/:id/resolve` |
| defenses | `GET /api/defenses`, `GET /api/defenses/:id`, `POST /api/defenses`, `PATCH/DELETE /api/defenses/:id`, `POST /api/defenses/:id/hold`, `PUT /api/defenses/:id/score`, `POST /api/defenses/:id/close` |
| imports | `POST /api/imports/students` (admin; responde 200) |
| reports | `GET/POST /api/theses/:id/report`, `GET /api/theses/:id/report/:reportId/file` |
| audit | `GET /api/theses/:id/history`, `GET /api/audit` (admin) |

### Fase 4 — Resto de módulos (hecha)
- [x] `storage` → `modules/almacenamiento` (ya usado por asignaciones e informes).
- [x] Subscribers de auditoría y notificaciones registrados a mano en `db/data-source.ts`.
- [x] `modules/evaluaciones` (`EvaluacionesController`, `EvaluacionesService`, DTO)
  para rúbrica, borrador por jurado, observaciones, dictamen y consolidación.
- [x] `modules/cronograma` (`CronogramaController`, `CronogramaService`, DTO)
  para cronograma y eventos.
- [x] `documents`/`mail` no existen como carpetas propias: no hay nada que portar.
- [ ] Validar consultas TypeORM contra PostgreSQL.

Rutas portadas en esta fase:

| Módulo | Rutas |
| --- | --- |
| evaluations | `GET /api/rubric`, `GET /api/evaluations/mine`, `GET /api/theses/:id/evaluation`, `PUT /api/theses/:id/evaluation/scores`, `POST/DELETE /api/theses/:id/evaluation/observations[/:observationId]`, `POST /api/theses/:id/evaluation/verdict`, `GET /api/theses/:id/evaluations` |
| schedule | `GET /api/schedule`, `POST /api/events`, `PATCH/DELETE /api/events/:id` |

### Fase 5 — Limpieza (pendiente)
- Mover entidades a `modules/<x>/entities`.
- Borrar decoradores/controladores/módulos Nest.
- Quitar dependencias `@nestjs/*`.
- Unificar DTOs duplicados.

### Fase 6 — Cierre (pendiente)
- `npm run start:express` como arranque oficial.
- Eliminar scripts y configuración Nest.
- Actualizar README y CI.

## Cómo ejecutar y verificar

```bash
cd backend

# Desarrollo
npm run dev:express

# Producción local
npm run build:express
npm run start:express:prod

# Verificación sin base de datos
npx tsc --noEmit -p tsconfig.build.json
npx oxlint --type-aware src/ test/
npx vitest run --config ./vitest.config.e2e.ts test/express.e2e-spec.ts
```

La suite e2e completa (`npm run test:e2e`) necesita PostgreSQL; en un entorno sin
Docker solo corre el smoke test.

## Decisiones y deuda técnica

- **DTOs**: los de `usuarios`, `catalogos`, `notificaciones`, `tesis` y
  `asignaciones` ya viven en `modules/<x>/dto` y no importan `@nestjs/swagger`.
  Los DTOs antiguos siguen en sus carpetas para que la app Nest compile; se borran
  en la fase 5.
- **Entidades**: siguen en `src/users`, `src/catalogs`, `src/notifications`, etc.
  Se moverán cuando Nest deje de compilar contra ellas. `User` es la más compartida.
- **Doble servicio de usuarios**: existe `src/users/users.service.ts` (Nest) y
  `src/modules/usuarios/usuarios.service.ts` (Express). El de Express implementa
  `DirectorioUsuarios`; el de Nest se elimina en la fase 5.
- **Nombres**: el dominio va en español (carpetas `usuarios`, `catalogos`,
  `notificaciones`, `tesis`, `salud`, `asignaciones`, `revisiones`, `defensas`,
  `almacenamiento`; clases, métodos y variables). Quedan en inglés solo las convenciones de infraestructura
  (`modules`, `service`, `controller`, `dto`, `entities`, `repository`,
  `middleware`, `main`) y el contrato HTTP (rutas y campos JSON que consume el
  frontend).
- **Subscribers**: se registran a mano tras `dataSource.initialize()` con
  `new AuditSubscriber(dataSource)` / `new NotificationsSubscriber(dataSource)`.
  TypeORM lee `dataSource.subscribers` en vivo.
- **Auditoría**: una sola instancia de ALS (`src/audit/audit-context.ts`); no
  duplicarla o los subscribers no verán el contexto.

## Convenciones para añadir una ruta nueva

1. Crea `modules/<feature>/dto/*.ts` con class-validator (sin `@nestjs/swagger`).
2. Implementa `modules/<feature>/<feature>.service.ts` sin `req`/`res`.
3. Crea `modules/<feature>/<feature>.controller.ts`:
   ```ts
   const router = protectedRouter(deps);            // auth + auditoría
   router.get('/', validateQuery(Q), async (req, res) => { ... });
   router.post('/', authorize('administrador'), validateBody(Dto), async (req, res) => {
     res.status(201).json(...);
   });
   this.router = router;
   ```
4. Instancia el servicio y monta el router en `container.ts`.
5. Añade un caso al smoke test (401/403/200) y ejecuta las verificaciones.
6. Actualiza este documento.

## Riesgos

- Diferencias sutiles de Express 5 (`req.query` es de solo lectura; usar
  `req.validatedQuery`).
- Códigos de estado: Nest responde `201` en `POST` y `204` en `DELETE`; replicarlo
  explícitamente.
- Sin PostgreSQL no se validan consultas TypeORM; la paridad real se confirma en
  la fase 3 con base de datos.
- No tocar el árbol git sucio con cambios ajenos (backend/frontend ya modificados).
