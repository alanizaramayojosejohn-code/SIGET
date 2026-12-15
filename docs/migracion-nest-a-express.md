# Migración del backend: NestJS → Express

Documento vivo del plan de migración. **Actualízalo al cerrar cada fase** para que
la siguiente sesión sepa dónde retomar sin releer todo el código.

Última actualización: fases 3 y 4 cerradas. Se eliminaron `app.module.ts` y `setup.ts` (bootstrap Nest) y el harness e2e (`test/helpers.ts`) ya monta la app Express real.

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
    <feature>.repository.ts   # acceso a datos (único que importa typeorm); `transaccion()` da un repo ligado a la tx
    <feature>.mapper.ts       # entidad → vista de la API
    dto/                      # DTOs del módulo (class-validator)
    <entidad>.entity.ts       # entidades TypeORM del módulo (compartidas: se importan entre módulos)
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
5. **Entidades en su módulo.** Cada entidad vive junto a su módulo (`modules/<feature>/<x>.entity.ts`). Los módulos pueden importar entidades de otros (p. ej. `usuario.entity`), pero solo el repository de cada módulo debería consultarlas.

## Contrato HTTP en español (vigente)

Desde la traducción completa al español, **este bloque reemplaza** al contrato de Nest descrito más abajo
(las secciones «Fases» y «Rutas portadas» quedan como historial y conservan los nombres antiguos).

- Prefijo global `/api`. Swagger en `/api/docs` y `/api/docs-json`.
- Errores con forma `{ codigoEstado, mensaje, error }`; `mensaje` puede ser `string[]` (validación).
  Si el cliente debe reaccionar, se añade `codigo` (hoy solo `DEBE_CAMBIAR_PASSWORD`, con 403, cuando hay
  contraseña provisional pendiente). El texto de `error` va en español (`Solicitud inválida`, `No autenticado`,
  `Prohibido`, `No encontrado`, `Conflicto`, `Carga demasiado grande`...). Los mensajes de class-validator se traducen
  en `core/http/validar.ts`.
- `413` para `LIMIT_FILE_SIZE` de Multer; `404` con `No se encontró GET /ruta`.
- Listados paginados: `{ datos, total, pagina, limite }` (notificaciones añade `noLeidas`; el historial y los
  listados de tesis usan los mismos nombres). La consulta usa `pagina` y `limite`.
- Orden de rutas sensible: `/tesis/mia` antes de `/tesis/:id`; `/usuarios/yo/asesores` antes de `/usuarios/:id`.
- Cabecera `X-Active-Role` para elegir el rol con el que se actúa (sin cambios).
- Auditoría: `accion` es `crear | actualizar | eliminar`, `cambios` usa `{ desde, hasta }` y `entidad` es el nombre de la tabla.
- Importación de estudiantes: `estado` de fila `valida | invalida | creada | parcial | fallida`.

| Antes | Ahora |
| --- | --- |
| `/auth/me` | `/auth/yo` |
| `/users`, `/users/me/advisors`, `/users/:id/advisors/:tutorId` | `/usuarios`, `/usuarios/yo/asesores`, `/usuarios/:id/asesores/:tutorId` |
| `/catalogs/{careers,lines,periods}` | `/catalogos/{carreras,lineas,periodos}` |
| `/notifications`, `/read-all`, `/:id/read` | `/notificaciones`, `/leer-todas`, `/:id/leer` |
| `/theses`, `/mine`, `/:id/topic-decision`, `/:id/tutors/:tutorId`, `/:id/advisor`, `/:id/jury` | `/tesis`, `/mia`, `/:id/dictamen-tema`, `/:id/tutores/:tutorId`, `/:id/asesor`, `/:id/jurado` |
| `/theses/:id/documents/:type/{advances,submissions,send-to-jury,jury-decision,jury-result}` | `/tesis/:id/documentos/:tipo/{avances,envios,enviar-al-jurado,dictamen-jurado,resultado-jurado}` |
| `/theses/advances/:id/{file,review,observations}`, `/theses/advance-observations/:id` | `/tesis/avances/:id/{archivo,revision,observaciones}`, `/tesis/observaciones-avance/:id` |
| `/theses/:id/history` | `/tesis/:id/historial` |
| `/advisors/load` | `/asesores/carga` |
| `/assignments`, `/:id/materials/:materialId` | `/asignaciones`, `/:id/materiales/:materialId` |
| `/tasks`, `/:id/materials/:materialId/file` | `/tareas`, `/:id/materiales/:materialId/archivo` |
| `/defenses`, `/:id/hold`, `/:id/score` | `/defensas`, `/:id/realizar`, `/:id/nota` |
| `/imports/students` | `/importaciones/estudiantes` |
| `/audit` | `/auditoria` |
| `/schedule`, `/events` | `/cronograma`, `/eventos` |
| `/health` | `/salud` |

Base de datos: tablas, columnas, tipos enumerados y restricciones están en español (p. ej. `tesis`,
`tesis_tutores`, `usuarios.rol`, `defensas.nota_final`). Las migraciones anteriores se sustituyeron por una sola,
`database/migrations/1730000000000-esquema-inicial.ts`; una base creada con las migraciones viejas hay que recrearla.

---

## Contrato HTTP anterior (historial, en inglés)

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
| theses | `GET /api/theses`, `GET /api/theses/mine`, `GET /api/theses/:id`, `POST /api/theses`, `PATCH /api/theses/:id`, `PUT/DELETE /api/theses/:id/tutors/:tutorId`, `PUT /api/theses/:id/advisor` (admin: cambia el asesor en una transacción, respeta el cupo; body `{ tutorId }`), `PUT/DELETE /api/theses/:id/jury` |
| advisors | `GET /api/advisors/load` |
| assignments | `GET/POST /api/assignments`, `GET/PATCH/DELETE /api/assignments/:id`, `POST/DELETE /api/assignments/:id/materials[/:materialId]` |
| tasks | `GET /api/tasks`, `GET /api/tasks/:id`, `POST /api/tasks/:id/submissions`, `GET /api/tasks/:id/submissions/:submissionId/file`, `GET /api/tasks/:id/materials/:materialId/file` |
| reviews | `POST /api/tasks/:id/review`, `GET /api/observations`, `POST /api/observations/:id/resolve` |
| defenses | `GET /api/defenses`, `GET /api/defenses/:id`, `POST /api/defenses`, `PATCH/DELETE /api/defenses/:id`, `POST /api/defenses/:id/hold`, `PUT /api/defenses/:id/score` (registra la calificación final 0–100 y cierra el acta; ya no existe `/close`) |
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

### Fase 5 — Limpieza (hecha)
- [x] Borrar el bootstrap Nest (`src/app.module.ts`, `src/setup.ts`).
- [x] Migrar el harness e2e a Express (`test/helpers.ts` usa `createApp`); eliminado `test/app.e2e-spec.ts`.
- [x] Borrar decoradores/controladores/módulos/servicios/DTOs Nest restantes en `src/*` (66 archivos que importaban `@nestjs`).
- [x] Eliminar duplicados muertos sin Nest (`src/main.ts`, `src/auth/*`, `views.ts` ingleses y entidades de `modules/*/entities`).
- [x] Quitar dependencias `@nestjs/*`: `package.json` ya no las declara y `node_modules/@nestjs` está vacío.
- [x] Unificar DTOs: los antiguos (con `@nestjs/swagger`) se borraron; solo quedan los de `modules/<x>/dto`.
- Entidades: no se mueven. Siguen en `src/<dominio>` (modelo real de TypeORM) y no dependen de Nest.
- Nota: se corrigió `POST /api/tasks/:id/submissions` en Express (creaba la entrega en el repositorio equivocado); ahora guarda `Submission` en transacción con versión incremental y devuelve la vista de envío, como en Nest.

### Documentos de etapa (flujo nuevo)

- [x] `modules/documentos` (`DocumentosController`, `DocumentosService`, DTO) para las etapas
  `perfil` y `proyecto`, sus avances versionados, observaciones y dictámenes.
- [x] Modelo `src/documents/*` (`DocumentoTesis`, `AvanceDocumento`, `ObservacionAvance`,
  `DictamenDocumento`) y migración `1730000020000-create-thesis-documents`.
- [x] El asesor principal puede aprobar el tema (`propuesta`/`observada` → `tema_aprobado`).
- [x] `POST /api/defenses` exige que el documento `proyecto` esté `aprobado_jurado`.
- [x] Cobertura e2e en `test/documents.e2e-spec.ts` (tema → perfil → jurado → proyecto → defensa).

Rutas nuevas:

| Módulo | Rutas |
| --- | --- |
| documents | `GET /api/theses/:id/documents`, `GET/POST /api/theses/:id/documents/:type/advances`, `POST /api/theses/:id/documents/:type/submit`, `POST /api/theses/:id/documents/:type/tutor-decision`, `POST /api/theses/:id/documents/:type/send-to-jury`, `POST /api/theses/:id/documents/:type/jury-decision`, `GET /api/theses/:id/documents/:type/jury-result` |
| advances | `GET /api/theses/advances/:advanceId/file`, `GET /api/theses/advances/:advanceId/observations`, `POST /api/theses/advances/:advanceId/observations`, `PATCH /api/theses/advance-observations/:observationId` |

### Fase 6 — Cierre (hecha)
- [x] `npm run start:express` como arranque oficial (build previo: `npm run build:express` → `node dist/main.express.js`).
- [x] Eliminar scripts y configuración Nest (`package.json` ya no declara `@nestjs/*`; no quedan scripts `start:nest`/`build:nest`).
- [x] Actualizar README y CI (`.github/workflows/backend-ci.yml`).

## Cómo ejecutar y verificar

```bash
cd backend

# Desarrollo
npm run dev:express

# Producción local
npm run build:express
npm run start:express

# Verificación sin base de datos
npx tsc --noEmit -p tsconfig.build.json
npx oxlint --type-aware src/ test/
npx vitest run --config ./vitest.config.e2e.ts test/express.e2e-spec.ts
```

La suite e2e completa (`npm run test:e2e`) necesita PostgreSQL; en un entorno sin
Docker solo corre el smoke test.

## Decisiones y deuda técnica

- **DTOs**: viven en `modules/<x>/dto` y no importan `@nestjs/swagger`. Los
  duplicados antiguos se borraron en la fase 5.
- **Entidades**: siguen en `src/<dominio>` (p. ej. `src/users/user.entity.ts`,
  `src/theses/thesis.entity.ts`). Son el modelo real de TypeORM y no dependen de
  Nest, así que no se mueven; los duplicados de `modules/*/entities` se eliminaron.
- **Doble servicio de usuarios**: resuelto en la fase 5; solo queda
  `src/modules/usuarios/usuarios.service.ts` (implementa `DirectorioUsuarios`).
- **Almacenamiento duplicado**: el runtime usa `src/modules/almacenamiento/*`; la
  versión inglesa `src/storage/*` sobrevive solo por sus specs. Pendiente unificar
  y retirar `src/storage`.
- **Spec y lib**: `src/storage/local-disk.storage.spec.ts` usa `Array.fromAsync`,
  que exige `lib` ES2024. El gate `tsconfig.build.json` excluye specs, así que no
  afecta al build; un `tsc -p tsconfig.json` completo sí lo marca.
- **Nombres**: el dominio va en español (carpetas `usuarios`, `catalogos`,
  `notificaciones`, `tesis`, `salud`, `asignaciones`, `revisiones`, `defensas`,
  `almacenamiento`; clases, métodos y variables). Quedan en inglés solo las convenciones de infraestructura
  (`modules`, `service`, `controller`, `dto`, `entities`, `repository`,
  `middleware`, `main`) y el contrato HTTP (rutas y campos JSON que consume el
  frontend).
- **Contrato HTTP de tesis (mixto, tal como lo consume el frontend)**: las
  *peticiones* de creación/tutores/jurado van en inglés (`studentId`, `title`,
  `line`, `modality`, `period`, `tutors: [{ tutorId, role }]`, `{ role }`,
  `{ memberIds: [id, id, id] }`: el tribunal son tres personas sin cargos). Las *respuestas*, el `PATCH` y la
  *query* van en español (`codigo`, `titulo`, `estado`, `tutores`, `jurado`,
  `pagina`, `limite`, `estado`, `sinAsesor`, `sinJurado`; `PATCH`
  `titulo/linea/modalidad/estado`). El filtro de usuarios es `?rol=` y
  `GET /advisors/load` responde `{ capacidad, datos: [{ nombre, carga, lleno }] }`.
  Toda la suite e2e (15 archivos, 277 pruebas) está alineada a este contrato
  mixto. Otros módulos conservan su propio contrato: peticiones y respuestas en
  inglés con query en español (defensas, evaluaciones, notificaciones,
  cronograma) o todo en español (catálogos), siempre según lo que consume el
  frontend.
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

### Rediseño del proceso del proyecto de grado (migración `1730000021000`)

El proceso pasa a ser lineal: **tema → perfil → proyecto → defensa**, y todo lo que sube el
estudiante es un **avance** de su documento de etapa (libre o ligado a una entrega programada).
En la interfaz «tesis» se muestra como «proyecto de grado» y «jurado» como «tribunal»; en la API,
las tablas y el código los nombres no cambian.

Reglas:
- El estudiante registra su tema (`POST /api/theses/mine`) y eso crea su tesis. Con asesor
  reservado queda en `propuesta` hasta que el asesor lo dictamine; sin asesor pasa directo a
  `tema_aprobado` y se abre el perfil.
- Con asesor, el perfil y el proyecto pasan primero por él; aprobar equivale a habilitar el envío.
  Sin asesor, el estudiante envía directo.
- El perfil aprobado queda `en_designacion`: coordinación designa 3 tribunales (`PUT
  /theses/:id/jury`) y lo envía (`POST .../send-to-jury`). Se puede reemplazar a un miembro
  mientras el documento está con el tribunal; solo cuentan los votos de los miembros vigentes.
- El tribunal vota `aprobado`/`observado`; se aprueba por **unanimidad** y un voto observado
  devuelve el documento (`observado_jurado`). El estudiante corrige y reenvía directo al tribunal.
  El administrador no vota. Aprobar el perfil abre el proyecto; aprobar el proyecto habilita la defensa.

Rutas nuevas o cambiadas:

| Módulo | Rutas |
| --- | --- |
| theses | `POST /api/theses/mine` (estudiante: registra el tema), `PATCH /api/theses/mine` (corrige el tema mientras no esté aprobado), `POST /api/theses/:id/topic-decision` (asesor/admin: `aprobado` u `observado`) |
| documents | `POST /api/theses/advances/:advanceId/review` (tutor/admin: `revisado` u `observado`; actualiza la entrega programada del avance), `POST .../jury-decision` ahora admite `docente`/`jurado` y no al administrador |
| users | `career` y `mention` en el estudiante (`PATCH /api/users/:id`, alta e importación) |
| users | `PATCH /api/users/:id` acepta `email` (dominio institucional, único; 409 si está en uso o si la cuenta ya se vinculó a Firebase con su primer ingreso) |
| imports | `POST /api/imports/students` ya no crea tesis ni recibe `period`: filas con `carrera`, `mencion` y `asesor` (se reserva hasta que registre su tema) |
| tasks | `POST /api/tasks/:id/submissions` y `GET .../submissions/:id/file` se eliminan: se entrega con `POST /api/theses/:id/documents/:type/advances` (campo `taskId`) y se descarga con `GET /api/theses/advances/:advanceId/file`. La vista de la tarea expone `advances`, `latestAdvance` y `observations` |

Rutas eliminadas: `POST /api/tasks/:id/review`, `GET /api/observations`, `POST
/api/observations/:id/resolve`, todo `reports` (`/api/theses/:id/report…`) y todo `evaluations`
(`/api/rubric`, `/api/evaluations/mine`, `/api/theses/:id/evaluation…`). Las tablas `submissions`,
`reviews`, `observations`, `thesis_reports`, `evaluations` y `evaluation_observations` se borran
(migración irreversible; los datos eran de prueba).

Estados nuevos del documento: `en_designacion` y `observado_jurado` (reemplaza a `rechazado_jurado`).
