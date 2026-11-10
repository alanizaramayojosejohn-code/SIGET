# SIGET · Funcionalidades pendientes

Punto de partida: rama `feature/Tareas` (commit `e9f7a8d`). Contiene todas las demás ramas del repositorio.

Estado actual: el backend compila y pasa sus 34 pruebas unitarias; el frontend compila con `vue-tsc` sin errores.
Las pruebas e2e no se ejecutaron porque necesitan PostgreSQL.

## 1. Backend listo, sin pantalla en el frontend

| Endpoint | Para qué sirve | Qué falta en el frontend |
| --- | --- | --- |
| `GET/POST /theses/:id/report`, `GET …/report/:reportId/file` | Informe final con versiones | **El estudiante no puede subir su informe final.** Sin informe, el jurado no puede evaluar (`EvaluacionJuradoView` lo avisa). Es el hueco más grave del flujo. |
| `GET /theses/mine` | Tesis del estudiante con sus tutores | El panel del estudiante deduce los tutores de las tareas (`stores/estudiante.ts:281`): un tutor sin tareas no aparece, y faltan su cargo, área y correo. |
| `POST /events`, `PATCH/DELETE /events/:id` | Reuniones e hitos | No hay formulario para crear, editar ni borrar reuniones o hitos. |
| `GET /theses/:id/history`, `GET /audit` | Historial y auditoría | Las opciones «Auditoría» del menú y del panel no hacen nada. Las líneas de tiempo de Cronograma y Designaciones solo muestran lo hecho en la sesión. |
| `POST /theses` | Registrar una tesis | El botón «Registrar propuesta» no hace nada. Hoy las tesis solo se crean importando estudiantes. |
| `PATCH /theses/:id` | Cambiar estado o datos | No hay forma de que el asesor pase la tesis a `en_revision` u `observada`, ni de que coordinación avance los estados (`tema_aprobado`, `jurado`, `sustentacion`, archivar). |
| `DELETE /theses/:id/tutors/:tutorId` | Quitar un tutor | No hay pantalla para quitar tutores, ni para asignar coasesor o metodólogo (solo el asesor principal). |
| `DELETE /theses/:id/jury` | Quitar el jurado | No hay pantalla. |
| `PATCH/DELETE /defenses/:id` | Reprogramar o cancelar una sustentación | Solo se puede crear la sustentación. |
| `GET /rubric` | Rúbrica | Los criterios están fijos en el frontend (`stores/jurado.ts:97`); si cambian en el backend, se desincronizan. |
| `GET /theses/:id/evaluations` | Dictámenes de todo el jurado | Solo se usa en el panel del administrador; el asesor y el estudiante no ven los dictámenes. |

## 2. Botones y menús sin acción en el frontend

Botones que solo muestran el aviso de `notImplemented(...)`:

- **Detalle del expediente** (`TesisListView` y `PanelAdministradorView`, al hacer clic en una fila o en «Abrir expediente»). Es la vista más importante que falta: datos, tutores, jurado, tareas, informe, evaluaciones, sustentación e historial.
- **Registrar propuesta** (Tesis y panel del administrador).
- **Designar jurado** y **Exportar** en la selección múltiple de Tesis y Usuarios.
- Menú de cada fila de Tesis («Registrar observación», «Designar jurado», «Programar sustentación», «Archivar»): no tiene `@select`.
- **Exportar** (XLSX y PDF) en Tesis y en el panel del administrador.
- Enlaces del panel del administrador: «Reporte por etapa», «Listado de tesis», «Cronograma de sustentaciones», «Acta de …», «Asignación de asesores», «Auditoría». Varios solo necesitan un `router.push` a una vista que ya existe.

Menú lateral (`layouts/AppShell.vue`), enlaces sin ruta:

- **Sustentaciones** y **Actas** para docente y administrador: no tienen vista. Solo existe la del jurado.
- **Catálogos**, **Reportes** y **Auditoría** (administrador).

Menú del usuario: «Mi perfil», «Preferencias» y «Cambiar de rol» no hacen nada.

**Notificaciones** del encabezado: son tres avisos fijos de ejemplo (`AppShell.vue:117`).

**Filtros de Tesis**: las opciones de línea de investigación y de asesor están fijas en el código (`TesisListView.vue:405-410`), no salen de los datos.

## 3. Falta en backend y frontend

1. **Notificaciones**: entidad, endpoint de no leídas, marcar como leída y disparadores (tarea nueva, observación, dictamen, sustentación programada). El envío de correo es opcional.
2. **Catálogos**: líneas de investigación, periodos académicos y modalidades. Hoy `line` y `period` son texto libre.
3. **Flujo de propuesta o plan de tesis**: el estado `propuesta → tema_aprobado | observada` existe, pero nadie puede presentar una propuesta ni dictaminarla.
4. **Reportes y exportación**: XLSX y PDF del listado de tesis y de usuarios, y el **acta de sustentación en PDF**.
5. **Restablecer contraseña o reenviar invitación** desde Usuarios: en modo backend la opción está oculta y no hay endpoint (`UsuariosView.vue:691`).
6. **Perfil del usuario**: ver y editar sus datos y cambiar la contraseña por voluntad propia. Hoy solo se puede cuando es obligatorio.

## 4. Deuda técnica

- `tsc` sobre el `tsconfig.json` completo falla en dos archivos de prueba (`local-disk.storage.spec.ts` por `Array.fromAsync` y `auth.e2e-spec.ts`). La compilación de producción (`tsconfig.build.json`) pasa.
- La carpeta `.playwright-mcp/` (logs de una sesión) está versionada: conviene borrarla y agregarla a `.gitignore`.
- El frontend no tiene pruebas.
- Quedan los datos simulados del modo demostración (`seed*`) en casi todas las vistas. Conviene decidir si el modo sin backend se mantiene.

## Orden sugerido

1. Subida del informe final por el estudiante. Sin esto no se puede llegar a la evaluación ni a la sustentación.
2. Vista **Detalle del expediente**, con historial (`/theses/:id/history`) y cambio de estado (`PATCH /theses/:id`).
3. Registrar propuesta (`POST /theses`) y su dictamen por coordinación.
4. Vistas de Sustentaciones y Actas para administrador y docente: reprogramar, cancelar y ver actas.
5. Tutores reales del estudiante (`/theses/mine`) y CRUD de reuniones (`/events`).
6. Auditoría, notificaciones, catálogos, exportaciones y perfil.

## Avance (ramas encadenadas, cada una parte de la anterior)

| # | Rama | Qué resuelve |
| --- | --- | --- |
| 1 | `feature/informe-final-estudiante` | El estudiante sube su informe final (versiones, descarga) y el panel le avisa cuando ya puede hacerlo |
| 2 | `feature/expediente-tesis` | Detalle del expediente: datos, tutores, jurado, informe, evaluaciones, sustentación e historial; cambio de estado y edición. Backend: filtro `thesisId` en `/defenses` |
| 3 | `feature/registro-propuesta` | Registrar propuesta (`POST /theses`) y dictamen del tema (aprobar / observar) |
| 4 | `feature/gestion-sustentaciones` | Sustentaciones y Actas para coordinación y docentes: reprogramar, cancelar, dar por realizada, cerrar acta |
| 5 | `feature/agenda-tutores` | Agenda con alta/edición/baja de reuniones e hitos; tutores reales del estudiante (`/theses/mine`) y cronograma real en los paneles. Backend: `createdBy` en `/schedule` |
| 6 | `feature/auditoria` | Vista de auditoría con filtros, paginación y detalle de cambios |
| 7 | `feature/perfil-usuario` | Mi perfil, preferencia de tema y cambio voluntario de contraseña. Backend: `/auth/me` con código, área y fechas |
| 8 | `feature/exportaciones` | Exportación XLSX y PDF (impresión) de tesis, usuarios, resumen del periodo, cronograma de sustentaciones y acta |
| 9 | `feature/catalogos` | Backend y frontend de líneas de investigación y periodos académicos; usados en formularios y filtros |
| 10 | `feature/notificaciones` | Backend (subscriber que genera avisos en la misma transacción) y campana con contador, lectura y enlaces |

Sigue pendiente: pruebas del frontend, limpiar `.playwright-mcp/`, los dos errores de tipos en archivos de prueba del backend,
decidir si se conserva el modo demostración, y el envío de correos (las notificaciones hoy son solo dentro del sistema).
