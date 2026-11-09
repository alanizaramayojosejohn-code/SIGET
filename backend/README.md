# SIGET · API (NestJS)

API REST del Sistema de Gestión de Tesis. Prefijo global `/api`, documentación Swagger en `/api/docs`.

## Arranque

```bash
docker compose up -d        # desde la raíz del repo: PostgreSQL 16 en :5432
cp .env.example .env
npm install
npm run start:dev
```

Las migraciones se ejecutan solas al arrancar. Para las pruebas e2e hace falta una base `siget_test`
(mismo usuario y contraseña): `createdb -U siget siget_test`.

- API: http://localhost:3000/api
- Salud: http://localhost:3000/api/health
- Swagger: http://localhost:3000/api/docs

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run start:dev` | Servidor con recarga |
| `npm run build` | Compila a `dist/` |
| `npm test` | Pruebas unitarias |
| `npm run test:e2e` | Pruebas e2e |
| `npm run lint` | Linter |

## Variables de entorno

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `PORT` | `3000` | Puerto HTTP |
| `NODE_ENV` | `development` | Entorno |
| `FRONTEND_URL` | `http://localhost:5173` | Origen(es) permitidos por CORS |
| `DATABASE_URL` | `postgres://siget:siget@localhost:5432/siget` | Conexión a PostgreSQL |
| `DATABASE_SSL` | `false` | TLS hacia la base de datos |
| `INSTITUTIONAL_EMAIL_DOMAIN` | `sistemas.edu.bo` | Único dominio de correo que puede ingresar |
| `BOOTSTRAP_ADMIN_EMAIL` | _(vacío)_ | Correo que nace administrador en su primer ingreso |
| `ADVISOR_CAPACITY` | `8` | Máximo de tesis por docente como asesor principal |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | _(vacío)_ | Cuenta de servicio de Firebase |

## Base de datos

- PostgreSQL con TypeORM. El esquema cambia **solo** con migraciones (`src/database/migrations`), nunca con `synchronize`.
- Todas las entidades extienden `BaseEntity`: clave primaria **UUIDv7** generada en la aplicación.

## Autenticación

El frontend inicia sesión con **Firebase Authentication** y envía el ID token en cada petición:

```
Authorization: Bearer <ID token de Firebase>
```

La API valida el token con Firebase Admin y exige un correo **verificado** del dominio institucional
(`INSTITUTIONAL_EMAIL_DOMAIN`). El **rol vive en la base de datos**, no en Firebase:

- Primer ingreso → se crea el usuario como `universitario` (o `administrador` si coincide con `BOOTSTRAP_ADMIN_EMAIL`).
- El administrador cambia roles y activa/desactiva cuentas con `PATCH /api/users/:id`.
- Todo endpoint exige sesión salvo los marcados con `@Public()`; los permisos se declaran con `@Roles(...)`.

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/auth/me` | Cualquier usuario autenticado |
| GET | `/api/users` · `/api/users/:id` | `administrador` |
| PATCH | `/api/users/:id` | `administrador` |

Configurar Firebase: Consola → Configuración del proyecto → Cuentas de servicio → *Generar nueva clave privada*,
y copiar `project_id`, `client_email` y `private_key` al `.env` (la clave con los saltos de línea como `\n`).

## Tesis y tutores

Cada estudiante (usuario `universitario`) tiene **una** tesis; a cada tesis se le asignan docentes con un rol:
`asesor` (uno solo), `coasesor` o `metodologo`. El código de expediente (`EXP-2026-0001`) se genera solo.

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/theses?page&limit&status&q` | Cada rol ve lo suyo: administrador todas, docente las que asesora, universitario la propia |
| GET | `/api/theses/mine` | `universitario`: su tesis con sus tutores |
| GET | `/api/theses/:id` | Si tienes acceso a esa tesis |
| POST | `/api/theses` | `administrador` (acepta `tutors: [{ tutorId, role }]`) |
| PATCH | `/api/theses/:id` | `administrador` edita todo; el asesor de la tesis solo cambia el estado a `observada`, `en_desarrollo` o `en_revision` |
| PUT | `/api/theses/:id/tutors/:tutorId` | `administrador`: asigna o cambia el rol de un tutor |
| DELETE | `/api/theses/:id/tutors/:tutorId` | `administrador` |
| GET | `/api/users?role=docente,jurado` | `administrador`: uno o varios roles, para elegir tutores y jurados |

`PATCH /api/users/:id` ahora también acepta `studentCode` (`2019-45088`) y `area`.

## Entregas, tareas y archivos

Un docente crea una **entrega** (`assignment`: título, indicaciones, fecha límite) y la asigna a una o varias tesis; cada
estudiante recibe su **tarea** (`task`) con estado `pendiente → entregado → observado | aprobado`. El estudiante sube
**versiones** de archivo (v1, v2…) mientras la tarea esté `pendiente` u `observada`. (Aprobar u observar es el siguiente módulo.)

| Método | Ruta | Acceso |
| --- | --- | --- |
| POST | `/api/assignments` | `docente` (solo a estudiantes que tutora) · `administrador` |
| GET | `/api/assignments` · `/api/assignments/:id` | Su creador · `administrador` |
| PATCH | `/api/assignments/:id` | Su creador · `administrador`. No se quita a quien ya subió archivos (409) |
| DELETE | `/api/assignments/:id` | Su creador · `administrador`. Borra también los archivos |
| GET | `/api/tasks?status&thesisId&createdBy&page&limit` | Cada rol ve lo suyo: estudiante las suyas, docente las de sus tesis |
| GET | `/api/tasks/:id` | Estudiante dueño, tutor de la tesis, creador, administrador |
| POST | `/api/tasks/:id/submissions` | `universitario` dueño. `multipart/form-data`: `file` (PDF, DOCX o ZIP) y `comment` opcional |
| GET | `/api/tasks/:id/submissions/:submissionId/file` | Quien puede ver la tarea. Descarga con `Content-Disposition: attachment` |

Para el «panel de cada tutor» del estudiante: `GET /api/tasks?createdBy=<id del docente>`.

**Archivos.** Se validan por extensión **y por contenido** (firma del archivo), no por el tipo MIME que declara el cliente.
Límite por archivo: `MAX_UPLOAD_MB` (413 si se excede). Las subidas simultáneas de una misma tarea se serializan: una entra y la
otra recibe 409. El almacenamiento está detrás de `FileStorage`; hoy es disco local (`UPLOADS_DIR`, ignorado por git) y se puede
reemplazar por otro destino implementando esa clase.

## Revisión y observaciones

El creador de una entrega **revisa** la última versión que subió el estudiante: la **aprueba** o la **observa** con uno o más
puntos a corregir. Cada punto es una *observación* que el estudiante marca como **levantada** cuando la resuelve.

Flujo de una tarea: `pendiente → entregado → aprobado` · `entregado → observado → (nueva versión) → entregado → …`

| Método | Ruta | Acceso |
| --- | --- | --- |
| POST | `/api/tasks/:id/review` | Creador de la entrega · `administrador`. Cuerpo: `{ decision: 'aprobado' \| 'observado', comment?, observations?: string[] }` |
| GET | `/api/observations?resolved&taskId&thesisId&createdBy&page&limit` | Cada rol ve lo suyo: estudiante las propias, docente las de sus tesis |
| POST | `/api/observations/:id/resolve` | `universitario` dueño de la tesis (idempotente) |
| GET | `/api/tasks/:id` | Ahora incluye `reviews` (historial de dictámenes) y `observations` |

Reglas: solo se revisa una tarea en estado `entregado` (si no, 409); observar exige al menos un punto y aprobar no admite
ninguno; dos revisiones simultáneas de la misma tarea se serializan (una entra, la otra recibe 409). Cada versión se revisa
una sola vez. El listado `GET /api/tasks` informa `openObservations` (pendientes) sin cargar el detalle.
Para la bandeja «por revisar» del docente: `GET /api/tasks?status=entregado&createdBy=<su id>`.

## Cronograma

Un solo endpoint devuelve la agenda del usuario, mezclando eventos guardados y fechas que se derivan de las entregas:

| `kind` | Qué es | Quién lo ve |
| --- | --- | --- |
| `reunion` | Cita de un docente con el estudiante de una tesis | Ese estudiante, sus tutores, el administrador |
| `hito` | Fecha global del periodo (cierre de informes, etc.) | Todos |
| `entrega` | Fecha límite de una entrega **aún abierta** (`pendiente` u `observado`). No se guarda: se calcula. Estudiante: una por tarea. Docente: una por entrega suya, con cuántos faltan | Estudiante dueño · docente creador |

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/schedule?from&to` | Cualquier rol. Por defecto desde ahora y 60 días; rango máximo 366 días; orden cronológico |
| POST | `/api/events` | `docente` crea reuniones con estudiantes que tutora · `administrador` crea hitos y cualquier reunión |
| PATCH | `/api/events/:id` | Su creador · `administrador` (título, detalle, fecha, lugar) |
| DELETE | `/api/events/:id` | Su creador · `administrador` |

Cada elemento trae `ref: { type, id }` (`event`, `task` o `assignment`) para enlazar con su pantalla. La base de datos
garantiza que un hito no lleve tesis y que una reunión sí la lleve.

## Designaciones: cupo de asesores y jurado

**Cupo.** Un docente no puede ser asesor principal de más de `ADVISOR_CAPACITY` tesis (409 si se excede, al crear la tesis o
al asignarlo). Ser coasesor o metodólogo no consume cupo. La comprobación toma un candado por docente, así que dos
asignaciones simultáneas no superan el límite.

**Jurado.** Cada tesis tiene tres miembros distintos: `presidente`, `secretario` y `vocal`. Pueden ser usuarios con rol
`docente` o `jurado`, activos, y **nunca un tutor de esa misma tesis**. Designarlo pasa la tesis a estado `jurado`.

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/advisors/load` | `administrador`: carga de cada docente activo frente al cupo |
| GET | `/api/theses?withoutAdvisor=true` | Bandeja de propuestas sin asesor (`false` = con asesor) |
| GET | `/api/theses?status=en_revision&withoutJury=true` | Bandeja de expedientes sin jurado (`false` = con jurado) |
| PUT | `/api/theses/:id/jury` | `administrador`. `{ presidentId, secretaryId, vocalId }`. Solo con la tesis en `en_revision` o `jurado` (para rehacerlo) |
| DELETE | `/api/theses/:id/jury` | `administrador`. Devuelve la tesis a `en_revision`; solo mientras esté en `jurado` |

`GET /api/theses` y `GET /api/theses/:id` ahora incluyen `jury`, y un jurado designado (rol `jurado`, o un docente) **ve las
tesis donde fue designado**. Una vez la tesis pasa a `jurado` o más allá, el asesor ya no puede cambiar su estado.

## Informe final

El estudiante sube el informe final **aparte de las entregas**: son versiones (v1, v2…) ligadas a la tesis. Es el documento que
luego evalúa el jurado. Solo PDF o DOCX, con el mismo límite de tamaño y validación por contenido que las entregas.

| Método | Ruta | Acceso |
| --- | --- | --- |
| POST | `/api/theses/:id/report` | `universitario` dueño de la tesis. `multipart/form-data`: `file` y `comment` opcional |
| GET | `/api/theses/:id/report` | Historial de versiones (la más reciente primero). Quien tenga acceso a la tesis: estudiante, tutores, jurado designado, administrador |
| GET | `/api/theses/:id/report/:reportId/file` | Descarga una versión (mismo acceso) |

Cuándo se puede subir: con la tesis en `en_desarrollo`, `observada` o `en_revision`. Antes (`propuesta`, `tema_aprobado`) todavía no
corresponde, y con el jurado designado (`jurado`) o después el informe queda fijo (409): si el jurado lo observa, la tesis vuelve
a `observada` y se habilita una nueva versión. `GET /api/theses/:id` incluye `report` con la última versión.

## Evaluación del jurado

Cada miembro del jurado (presidente, secretario y vocal) evalúa **por su cuenta** la última versión del informe final con una
**rúbrica ponderada** de cinco criterios (nota de 0 a 20, en pasos de 0,5), puede dejar observaciones y emite un **dictamen
definitivo**: `aprobado`, `observado` o `desaprobado`.

| Criterio | Peso |
| --- | --- |
| `c1` Planteamiento del problema | 20 % |
| `c2` Marco teórico | 20 % |
| `c3` Metodología | 25 % |
| `c4` Resultados y discusión | 25 % |
| `c5` Redacción y formato | 10 % |

Reglas del dictamen: exige los cinco criterios; **aprobar** exige nota final ≥ 11; **observar** exige al menos una observación.
Una vez emitido, la evaluación ya no se modifica. Solo se evalúa con la tesis en estado `jurado` y con informe subido.

**Resultado de la tesis.** Cuando los tres miembros dictaminaron sobre el mismo informe, la tesis cambia de estado:
todos `aprobado` → `sustentacion` · dos o más `desaprobado` → `desaprobada` · en cualquier otro caso → `observada`.
Si queda `observada`, el estudiante sube una nueva versión del informe, el asesor la pasa a `en_revision` y coordinación vuelve a
designar el jurado: cada miembro parte de cero sobre la nueva versión y el historial de rondas se conserva.

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/rubric` | Cualquier usuario: criterios, pesos y nota mínima |
| GET | `/api/evaluations/mine` | `jurado` · `docente`: mis tesis como jurado y el estado de mi evaluación en cada una |
| GET | `/api/theses/:id/evaluation` | Miembro del jurado: mi evaluación (borrador vacío si aún no empecé) |
| PUT | `/api/theses/:id/evaluation/scores` | Miembro del jurado. `{ scores: { c1: 15, c2: 14.5 } }`; solo cambia los criterios enviados |
| POST · DELETE | `/api/theses/:id/evaluation/observations[/:observationId]` | Miembro del jurado (solo las propias, antes de dictaminar) |
| POST | `/api/theses/:id/evaluation/verdict` | Miembro del jurado. `{ verdict }`, definitivo |
| GET | `/api/theses/:id/evaluations` | Administrador y tutores: todo, por ronda. Estudiante: dictámenes y observaciones, sin notas. Un jurado no ve las de sus colegas |

Los tres dictámenes simultáneos se serializan (la tesis se bloquea en la transacción), así que la consolidación nunca se pierde.

## Sustentaciones

Cuando el jurado aprueba el informe, la tesis queda en `sustentacion` y coordinación **programa** la sustentación: fecha, hora,
modalidad (`presencial` o `virtual`) y lugar. Cada tesis tiene una sola. Después se da por **realizada**, y desde ahí el jurado
registra sus notas en el acta.

Reglas: la tesis debe estar en `sustentacion` con el jurado completo (presidente, secretario y vocal); la fecha debe ser futura;
y **ningún miembro del jurado puede tener otra sustentación a menos de 2 horas** de diferencia (409). Si dos programaciones que se
cruzan llegan a la vez, una entra y la otra recibe 409.

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/defenses?status&from&to&page&limit` | Cada rol ve las de las tesis a las que tiene acceso (estudiante, tutores, jurado, administrador), por fecha |
| GET | `/api/defenses/:id` | Si tienes acceso a la tesis |
| POST | `/api/defenses` | `administrador`: `{ thesisId, startsAt, mode, place, note? }` |
| PATCH | `/api/defenses/:id` | `administrador`: reprograma o corrige, solo mientras esté `programada` |
| DELETE | `/api/defenses/:id` | `administrador`: cancela una programada |
| POST | `/api/defenses/:id/hold` | `administrador` o el **presidente** del jurado: la da por realizada, solo cuando ya llegó la fecha |

Las sustentaciones programadas aparecen en `GET /api/schedule` como `kind: 'sustentacion'` (con `ref.type: 'defense'`) para el
estudiante, los tutores, el jurado y el administrador, y salen de la agenda al realizarse.

## Actas

Con la sustentación **realizada**, cada miembro del jurado registra su nota (0 a 20, en pasos de 0,5) y puede corregirla mientras el
acta siga abierta. Con las **tres notas** puestas, un miembro del jurado o coordinación **cierra el acta**: la nota final es el
promedio (a un decimal) y con **11 o más** la tesis queda `aprobada`; con menos, `desaprobada`. El cierre es definitivo.

| Método | Ruta | Acceso |
| --- | --- | --- |
| PUT | `/api/defenses/:id/score` | Miembro del jurado de esa tesis: `{ score }`. Solo con la sustentación realizada y el acta abierta |
| POST | `/api/defenses/:id/close` | Miembro del jurado o `administrador`. Exige las tres notas y la tesis en `sustentacion` |
| GET | `/api/defenses?status=realizada&closed=false` | Actas pendientes (`closed=true`: ya cerradas) |

El campo `acta` de `GET /api/defenses[/:id]` informa `closed`, `finalScore` y `result` (visibles para todos con acceso **una vez
cerrada**). Las notas de cada miembro (`scores`) las ven el jurado y el administrador desde el principio y los tutores solo con el acta
cerrada; el estudiante nunca ve notas individuales. Cada miembro del jurado recibe además `myScore` y `complete`.

**Recorrido completo de una tesis:** `propuesta → tema_aprobado → en_desarrollo` (informe final subido) `→ en_revision → jurado`
(evaluación de los tres miembros) `→ sustentacion` (programada y realizada) `→ aprobada | desaprobada` (acta cerrada).
