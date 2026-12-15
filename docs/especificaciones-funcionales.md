# Especificaciones Funcionales del Sistema (SSD - SIGET)

> Documento que describe qué hace el sistema desde la perspectiva del usuario y las reglas de negocio.
> Última actualización: 2026-12.
> 
> **Nota:** Estas especificaciones se generan basándose en el estado actual del código. Cada funcionalidad se describe con: nombre, actor, precondiciones, flujo principal, flujos alternativos, validaciones y estado de implementación.
>
> **Flujo académico vigente:** el ciclo completo (tema → perfil → proyecto → defensa), con avances
> programados y libres, visor de documentos y observaciones ancladas, se define en
> `specs/014-avances-y-documentos.md`. Ese documento prevalece sobre las descripciones resumidas de
> este archivo.

---

## Leyenda de estados

| Código | Significado |
|--------|-------------|
| `PLANEADO` | Pendiente de implementación (no existe en código ni backend) |
| `PARCIAL` | Implementado parcialmente (algún endpoint o vista pero no completado) |
| `COMPLETO` | Implementado y con pruebas unitarias passing |
| `E2E` | Implementado y probado en e2e (requiere PostgreSQL) |

---

## Módulo: Autenticación y Autorización

### 1. Login de usuario
- **Actor:** Estudiante, asesor, jurado, coordinador
- **Precondiciones:** Tener cuenta activa en Firebase, credenciales válidas
- **Flujo principal:**
  1. POST `/auth/login` con `email` y `password`
  2. Valida credenciales contra Firebase Auth
  3. Genera sesión JWT con rol y permisos
  4. Retorna `token`, `user` (con código de área, fechas) y `permissions`
- **Flujos alternativos:**
  - Credenciales inválidas → 401 `Credenciales inválidas`
  - Cuenta desactivada → 403 `Cuenta inactiva`
- **Validaciones:** formato de email, password mínimo 6 caracteres
- **Estado:** `PLANEADO` (solo login simulado en frontend)

### 2. Obtener perfil del usuario autenticado
- **Actor:** Cualquier rol logueado
- **Flujo principal:**
  1. GET `/auth/me`
  2. Retorna datos del usuario: nombre, email, rol, área, código, fechas de ingreso
- **Validaciones:** token JWT válido requerido
- **Estado:** `PLANEADO`

### 3. Cambiar contraseña (usuario propio)
- **Actor:** Estudiante, asesor, jurado (propio perfil)
- **Flujo principal:**
  1. PATCH `/auth/password` con `oldPassword` y `newPassword`
  2. Verifica contraseña actual contra Firebase
  3. Actualiza contraseña en Firebase Auth
- **Validaciones:** `oldPassword` obligatorio, `newPassword` mínimo 6 caracteres
- **Estado:** `PLANEADO`

---

## Módulo: Usuarios

### 1. Listar todos los usuarios (admin)
- **Actor:** Administrador
- **Precondiciones:** Rol `admin` en token
- **Flujo principal:**
  1. GET `/users` con query opcionales: `rol`, `area`, `search`
  2. Paginación automática (limit/offset)
  3. Retorna lista compacta de usuarios
- **Validaciones:** solo admin
- **Estado:** `PLANEADO`

### 2. Obtener usuario por ID
- **Actor:** Cualquier rol con permisos
- **Flujo principal:**
  1. GET `/users/:id`
  2. Retorna datos completos del usuario
- **Validaciones:** usuario debe existir
- **Estado:** `PLANEADO`

### 3. Actualizar datos de usuario
- **Actor:** Usuario propio (perfil), admin (cualquier usuario)
- **Flujo principal:**
  1. PATCH `/users/:id` con datos parciales
  2. Valida cambios permitidos por rol
  3. Guarda en BD y retorna usuario actualizado
- **Validaciones:** campos permitidos por rol, conflictos de email/único
- **Estado:** `PLANEADO`

### 4. Cargar estudiantes masivamente
- **Actor:** Administrador
- **Flujo principal:**
  1. POST `/imports/students` con archivo XLSX/CSV
  2. Valida estructura del archivo
  3. Crea usuarios y asigna roles por defecto
  4. Retorna reporte de éxito/fallos
- **Validaciones:** formato de archivo, columnas requeridas (nombre, email, carrera)
- **Estado:** `PLANEADO`

---

## Módulo: Tesis

### 1. Crear tesis (propuesta)
- **Actor:** Estudiante (o administrador/coordinación en su nombre)
- **Precondiciones:** Usuario autenticado con rol `student` o `coordinator`; estudiante sin expediente activo y con tutor asignado
- **Flujo principal:**
  1. POST `/theses` con datos: título, línea investigación, período, modalidad, tutor principal y descripción del tema
  2. Valida requisitos mínimos (título obligatorio, línea válida, tutor activo)
  3. Guarda tesis con estado `propuesta` y notifica al tutor
  4. Retorna tesis creada con ID y estado inicial
- **Validaciones:** un expediente activo por estudiante, línea de investigación debe existir en catálogos, tutor debe ser docente activo
- **Estado:** `PARCIAL` (existe alta desde administración e importación; falta el formulario de registro del tema para el estudiante)

### 2. Obtener tesis por ID
- **Actor:** Cualquier rol con permisos
- **Flujo principal:**
  1. GET `/theses/:id`
  2. Retorna tesis completa con tutores, jurado, evaluaciones, historiales
- **Validaciones:** tesis debe existir
- **Estado:** `COMPLETO` (backend), `PARCIAL` (frontend: botón no tiene acción)

### 3. Listar tesis del estudiante (`/theses/mine`)
- **Actor:** Estudiante
- **Flujo principal:**
  1. GET `/theses/mine`
  2. Retorna tesis asociadas al usuario logueado con sus tutores completos
  3. Incluye cargo, área y correo de cada tutor
- **Validaciones:** usuario debe ser estudiante
- **Estado:** `PARCIAL` (backend existe pero store frontend deduce tutores incompletos)

### 4. Actualizar tesis (cambio de estado)
- **Actor:** Tutor (tema y etapa documental), administrador/coordinación (jurado y defensa)
- **Flujo principal:**
  1. PATCH `/theses/:id` con la decisión o el nuevo estado
  2. Transición válida según rol y etapa del documento (`specs/014-avances-y-documentos.md`)
  3. Registra en historial/auditoría
  4. Retorna tesis actualizada con `fase` y `documento.estado`
- **Validaciones:** solo transiciones permitidas; el tutor no puede mover etapas de jurado ni defensa; el administrador puede intervenir como excepción
- **Estado:** `PARCIAL` (los estados base existen y el asesor principal ya aprueba el tema; falta la máquina de estados por documento y la acción guiada de observar en la pantalla del tutor)

### 5. Subir avances y documentos de etapa (perfil / proyecto)
- **Actor:** Estudiante (sube), tutor (aprueba), administrador (envía al jurado), jurado (dictamina)
- **Precondiciones:** Tema aprobado por el tutor; documento de etapa en `en_desarrollo`, `observado_tutor` o `rechazado_jurado`
- **Flujo principal:**
  1. POST `/theses/:id/documents/:tipo/advances` con PDF o Word (.docx)
  2. Valida formato, tamaño y estado del documento
  3. Guarda el original y genera un PDF de visualización
  4. Crea la versión `n + 1` del documento (`perfil` o `proyecto`)
  5. El tutor revisa en el visor y agrega observaciones ancladas
  6. El estudiante solicita revisión; el tutor aprueba u observa
  7. El administrador envía la versión aprobada al jurado; el jurado aprueba o rechaza
  8. Al aprobar el perfil, se abre la etapa proyecto; al aprobar el proyecto, se programa la defensa
- **Validaciones:** PDF/DOCX, máximo 50 MB, un archivo por avance, no se sube durante una revisión activa, la versión enviada al jurado es inmutable
- **Estado:** `E2E` (perfil y proyecto con avances libres, observaciones, dictamen del tutor y del jurado; cubierto en `test/documents.e2e-spec.ts`)

### 6. Obtener archivo de un avance
- **Actor:** Estudiante, tutor, jurado, administrador con acceso a la tesis
- **Flujo principal:**
  1. GET `/theses/advances/:id/file?inline=true` → archivo para el visor (PDF inline)
  2. GET `/theses/advances/:id/file` → archivo original (PDF o DOCX) autenticado
  3. El visor integrado usa `inline`; la descarga usa la ruta sin parámetro
- **Validaciones:** el avance pertenece a una tesis accesible para el usuario; descarga autenticada; sin indexación
- **Estado:** `COMPLETO` (descarga autenticada y visor PDF/DOCX; los DOCX se renderizan en el navegador con `mammoth`).

### 7. Listar evaluaciones del jurado
- **Actor:** Admin (ver todas), Asesor (ver las suyas), Estudiante (ver las asignadas)
- **Flujo principal:**
  1. GET `/theses/:id/evaluations`
  2. Retorna lista de dictámenes con notas y observaciones
- **Validaciones:** permisos por rol
- **Estado:** `PARCIAL` (solo panel admin, estudiante y asesor no ven)

### 8. Registrar dictamen (evaluación)
- **Actor:** Jurado/Asesor
- **Flujo principal:**
  1. POST `/theses/:id/evaluations` con rúbrica y notas
  2. Guarda evaluación vinculada a tesis y jurado
  3. Calcula avance automático
  4. Retorna evaluación registrada
- **Validaciones:** rúbrica obligatoria, al menos un criterio, nota dentro de rango
- **Estado:** `PLANEADO`

### 9. Dar veredicto de evaluación
- **Actor:** Coordinación/jurado principal
- **Flujo principal:**
  1. POST `/theses/:id/evaluation/verdict` con veredicto (`aprobado`, `no_aprobado`, `condicional`)
  2. Actualiza estado de la tesis según veredicto
  3. Dispara notificaciones al estudiante/asesor
- **Validaciones:** veredicto en lista válida, consenso requerido si aplica
- **Estado:** `PLANEADO`

### 10. Eliminar tutor de tesis
- **Actor:** Asesor principal, coordinación
- **Flujo principal:**
  1. DELETE `/theses/:id/tutors/:tutorId`
  2. Quita tutor de la tesis
  3. Actualiza relaciones y possibly asigna coasesor
- **Validaciones:** solo asesor principal o coordinación puede quitar, no puede eliminar al último tutor
- **Estado:** `PLANEADO`

### 11. Quitar jurado de tesis
- **Actor:** Coordinación
- **Flujo principal:**
  1. PATCH `/theses/:id/jury` para remover integrante
  2. Valida quórum mínimo de jurados
- **Validaciones:** quórum de mínimo 3 jurados, no remover al presidente si ya hay actas
- **Estado:** `PLANEADO`

---

## Módulo: Avances y Documentos de Etapa (perfil / proyecto)

> Detalle completo en `specs/014-avances-y-documentos.md`.

### 1. Registrar el tema y aprobarlo con el tutor
- **Actor:** Estudiante (registra), tutor (aprueba)
- **Flujo principal:**
  1. El estudiante registra título, línea, modalidad, período y descripción del tema
  2. La tesis nace en `propuesta` y se notifica al tutor
  3. El tutor aprueba (`tema_aprobado`) u observa (`observada`) con comentario
  4. Al aprobar, se crea el documento `perfil` en `en_desarrollo`
- **Validaciones:** un expediente activo por estudiante, tutor asignado, catálogos activos
- **Estado:** `PARCIAL` (el asesor principal ya aprueba el tema; falta la acción guiada de observar con comentario y el formulario de registro del estudiante)

### 2. Subir avances programados o libres
- **Actor:** Estudiante
- **Flujo principal:**
  1. **Programado:** el tutor crea una entrega con fecha límite; el estudiante sube contra ella
  2. **Libre:** el estudiante sube un PDF/DOCX en cualquier momento de la etapa
  3. Cada subida crea la versión `n + 1` del documento y notifica al tutor
  4. El avance se puede ver dentro de la app; los DOCX se convierten a PDF
- **Validaciones:** PDF/DOCX, máximo 50 MB, no se sube durante revisión activa
- **Estado:** `E2E` (avances libres y programados con versiones, notificación al tutor y visor; cubierto en `test/documents.e2e-spec.ts`)

### 3. Observar el documento mientras se explora
- **Actor:** Tutor o jurado
- **Flujo principal:**
  1. El revisor abre el avance en el visor
  2. Selecciona texto o una zona de la página y crea una observación anclada
  3. También puede crear observaciones generales
  4. El estudiante ve el resaltado, responde y marca como atendido
  5. El revisor resuelve o descarta; las bloqueantes impiden aprobar
- **Validaciones:** detalle 3–1000 caracteres, página y coordenadas válidas, máximo 100 por avance
- **Estado:** `PARCIAL` (observaciones generales y ancladas por página + cita, respuesta y resolución; falta el anclaje por selección con coordenadas normalizadas)

### 4. Aprobar la etapa y enviarla al jurado
- **Actor:** Estudiante (solicita), tutor (aprueba), administrador (envía), jurado (dictamina)
- **Flujo principal:**
  1. El estudiante solicita revisión; el documento pasa a `en_revision_tutor`
  2. El tutor aprueba (`aprobado_tutor`) u observa (`observado_tutor`)
  3. El administrador envía la versión aprobada al jurado (`en_revision_jurado`)
  4. Cada jurado vota `aprobado`/`rechazado`; al alcanzar la mayoría (2 de 3) se calcula el resultado
  5. **Perfil aprobado:** se crea el documento `proyecto`
  6. **Proyecto aprobado:** la tesis pasa a `sustentacion` y se programa la defensa
- **Validaciones:** jurado completo, versión aprobada inmutable, rechazo con comentario
- **Estado:** `E2E` (ciclo completo perfil → proyecto → defensa; cubierto en `test/documents.e2e-spec.ts`)

---

## Módulo: Defensas/Sustentaciones

### 1. Crear sustentación
- **Actor:** Coordinación, administrador
- **Flujo principal:**
  1. POST `/defenses` con `thesisId`, `date`, `time`, `room`, `juryMembers`
  2. Valida que el documento `proyecto` esté aprobado por el jurado y la tesis en `sustentacion`
  3. Crea registro de defensa
  4. Retorna defensa creada con código
- **Validaciones:** fecha futura, tribunal completo (tres miembros, sin cargos), proyecto aprobado por el jurado
- **Estado:** `E2E` (crear/reprogramar/cancelar y precondición de proyecto `aprobado_jurado`; cubierto en `test/documents.e2e-spec.ts`)

### 2. Listar defensas
- **Actor:** Cualquier rol con permisos
- **Flujo principal:**
  1. GET `/defenses` con filtros: `state`, `date`, `thesisId`, `juryMember`
  2. Paginación y ordenamiento
  3. Retorna lista de defensas con estado
- **Validaciones:** filtros opcionales
- **Estado:** `PARCIAL` (solo listing básico)

### 3. Reprogramar defensa
- **Actor:** Coordinación
- **Flujo principal:**
  1. PATCH `/defenses/:id` con nueva `date` y/o `time`
  2. Valida disponibilidad de sala y jurado
  3. Actualiza fecha y notifica a participantes
- **Validaciones:** nueva fecha debe ser posterior a actual, disponibilidad de jurado
- **Estado:** `PLANEADO` (solo crear, no reprogramar)

### 4. Cancelar defensa
- **Actor:** Coordinación
- **Flujo principal:**
  1. PATCH `/defenses/:id/hold` para pausar, `close` para cancelar
  2. Actualiza estado a `hold` o `cancelled`
  3. Notifica a todos los participantes
- **Validaciones:** solo coordinación puede cancelar, no si ya hay acta cerrada
- **Estado:** `PLANEADO`

### 5. Calificar la defensa
- **Actor:** Cualquier miembro del tribunal o coordinación
- **Flujo principal:**
  1. PUT `/defenses/:id/score` con la calificación final (0–100) y observaciones
  2. Guarda la nota final única y quién la registró; se aprueba con 51 o más
  3. Cierra el acta y fija el resultado de la tesis
- **Validaciones:** nota dentro de rango 0-100 (un decimal), quien califica debe ser del tribunal o coordinación
- **Estado:** `PARCIAL` (servicio existe en backend)

### 6. Cerrar acta de sustentación
- **Actor:** (automático al calificar; ya no existe `/close`)
- **Flujo principal:**
  1. Al registrar la calificación final el acta queda cerrada
  2. Fija nota final, cierra convocatoria
  3. Dispara generación de acta PDF
  4. Actualiza estado de tesis a `archivada` o `sustentada`
- **Validaciones:** tesis en estado `sustentacion`, acta abierta
- **Estado:** `PLANEADO` (solo crear, no cerrar)

---

## Módulo: Catálogos (Catálogos maestros)

### 1. Líneas de investigación
- **Actor:** Admin, coordinación (al crear tesis/evaluaciones)
- **Flujo principal:**
  1. GET `/catalogs/lines` → lista todas las líneas activas
  2. POST `/catalogs/lines` → crear nueva línea (admin solo)
  3. PATCH `/catalogs/lines/:id` → actualizar nombre/descripción
  4. DELETE `/catalogs/lines/:id` → inactivar (admin solo)
- **Validaciones:** nombre único, no vacío, descripción opcional
- **Estado:** `PLANEADO` (hoy son texto libre en forms)

### 2. Periodos académicos
- **Actor:** Admin, coordinación
- **Flujo principal:**
  1. GET `/catalogs/periods` → lista periodos activos/futuros
  2. POST `/catalogs/periods` → crear nuevo periodo (admin solo)
  3. PATCH `/catalogs/periods/:id` → cerrar/abrir periodo
- **Validaciones:** fecha inicio < fecha fin, no solapamientos, nombre único
- **Estado:** `PLANEADO` (hoy son texto libre)

### 3. Modalidades
- **Actor:** Admin, coordinación
- **Flujo principal:**
  1. GET `/catalogs/modalities` → lista modalidades (presencial, a distancia, etc.)
  2. POST/PATCH → gestionar modalidades
- **Validaciones:** clave única, nombre descriptivo
- **Estado:** `PLANEADO`

---

## Módulo: Agenda y Reuniones

### 1. Crear/reunión hito
- **Actor:** Asesor, coordinación
- **Flujo principal:**
  1. POST `/events` con `title`, `date`, `time`, `type` (reunión/sustentación/hito), `thesisId` opcional
  2. Guarda evento en agenda
  3. Retorna evento creado
- **Validaciones:** fecha/hora válida, tipo en lista permitida, tesis existe si es referencia
- **Estado:** `PARCIAL` (backend existe, frontend no hay formulario)

### 2. Listar reuniones del estudiante
- **Actor:** Estudiante
- **Flujo principal:**
  1. GET `/events` con filtros: `thesisId`, `type`, `date range`
  2. Retorna lista personal de reuniones
- **Validaciones:** solo reuniones vinculadas al estudiante o sus tesis
- **Estado:** `PLANEADO` (frontend no tiene formulario crear/editar/borrar)

### 3. Editar reunión
- **Actor:** Asesor, coordinación
- **Flujo principal:**
  1. PATCH `/events/:id` con datos actualizados
  2. Valida permisos de edición
- **Validaciones:** solo creador o coordinación puede editar
- **Estado:** `PLANEADO`

### 4. Borrar reunión
- **Actor:** Asesor, coordinación
- **Flujo principal:**
  1. DELETE `/events/:id`
  2. Valida permisos de borrado
- **Estado:** `PLANEADO`

---

## Módulo: Evaluaciones y Rúbrica

### 1. Obtener rúbrica de evaluación
- **Actor:** Cualquier rol
- **Flujo principal:**
  1. GET `/rubric`
  2. Retorna criterios con pesos y rango de notas
- **Validaciones:** rúbrica fija por periodo (puede variar)
- **Estado:** `PARCIAL` (criterios fijos en frontend `stores/jurado.ts:97`, riesgo de desincronización con backend)

### 2. Registrar observación sobre un documento
- **Actor:** Tutor, jurado
- **Flujo principal:**
  1. POST `/advances/:id/observations` con `{ detalle, pagina?, coords?, textoSeleccionado?, tipo }`
  2. Asocia la observación al avance y a la versión revisada
  3. Si hay selección, la guarda como observación **anclada**; si no, como **general**
  4. Notifica al estudiante y al tutor
- **Validaciones:** detalle 3–1000 caracteres, página y coordenadas válidas, máximo 100 observaciones por avance, sin duplicados exactos
- **Estado:** `PLANEADO` (hoy la observación es texto general asociado a una revisión de tarea; falta anclaje y visor)

### 3. Responder, resolver o descartar una observación
- **Actor:** Estudiante (responde/atiende), tutor o jurado (resuelve/descarta)
- **Flujo principal:**
  1. PATCH `/observations/:id` con `{ accion: "responder" | "resolver" | "descartar", comentario? }`
  2. Actualiza el estado de la observación y conserva el historial
  3. Las observaciones bloqueantes abiertas impiden aprobar el documento
- **Validaciones:** observación existente y abierta; solo el revisor puede resolver/descartar; toda acción deja rastro
- **Estado:** `PLANEADO` (hoy el estudiante marca «levantada» sin respuesta del revisor ni bloqueo de aprobación)

---

## Módulo: Auditoría e Historial

### 1. Historial de cambios de tesis
- **Actor:** Auditor, coordinación
- **Flujo principal:**
  1. GET `/theses/:id/history` → lista todos los cambios de estado, quién hizo qué y cuándo
  2. GET `/audit` → auditoría global del sistema (filtros por fecha, usuario, módulo)
- **Validaciones:** permisos de auditoría
- **Estado:** `PARCIAL` (endpoints existen pero panel del jurado no hace nada)

### 2. Filtros de auditoría
- **Actor:** Auditor
- **Flujo principal:**
  1. GET `/audit` con filtros: `fechaInicio`, `fechaFin`, `usuario`, `modulo`, `accion`
  2. Paginación y resumén de cambios
- **Validaciones:** fechas obligatorias si se filtran, permisos de rol
- **Estado:** `PLANEADO`

---

## Módulo: Notificaciones

### 1. Obtener notificaciones no leídas
- **Actor:** Cualquier rol logueado
- **Flujo principal:**
  1. GET `/notifications` → lista notificaciones con `leida: false`
  2. Contador en encabezado del sistema
- **Validaciones:** token JWT válido
- **Estado:** `PLANEADO` (avisos fijos de ejemplo en AppShell, sin entidad ni endpoint real)

### 2. Marcar notificación como leída
- **Actor:** Usuario
- **Flujo principal:**
  1. POST `/notifications/:id/read` → marca una como leída
  2. Actualiza contador
- **Validaciones:** notificación debe pertenecer al usuario
- **Estado:** `PLANEADO`

### 3. Marcar todas como leídas
- **Actor:** Usuario
- **Flujo principal:**
  1. POST `/notifications/read-all` → marca todas como leídas
- **Estado:** `PLANEADO`

### 4. Tipos de notificaciones
- **Tipos soportados:**
  - `thesis_new`: Tesis nueva asignada o creada
  - `thesis_observation`: Nueva observación en tesis
  - `evaluation_new`: Nuevo dictamen/evaualación
  - `defense_scheduled`: Defensa programada
  - `defense_reminder`: Recordatorio de defensa próxima
  - `system_alert`: Aviso del sistema
- **Estado:** `PLANEADO` (solo 3 avisos fijos de ejemplo)

---

## Módulo: Reportes y Exportaciones

### 1. Exportar listado de tesis (XLSX)
- **Actor:** Admin, coordinación
- **Flujo principal:**
  1. GET `/reports/theses?format=xlsx&period=&line=&state=` → descarga XLSX
  2. Incluye: ID tesis, título, estudiante, tutores, estado, período, línea investigación
- **Validaciones:** formato XLSX obligatorio, filtros opcionales
- **Estado:** `PLANEADO`

### 2. Exportar listado de usuarios (XLSX)
- **Actor:** Admin
- **Flujo principal:**
  1. GET `/reports/users?format=xlsx&role=&area=` → descarga XLSX
- **Estado:** `PLANEADO`

### 3. Exportar cronograma de sustentaciones (XLSX/PDF)
- **Actor:** Admin, coordinación
- **Flujo principal:**
  1. GET `/reports/schedule?format=xlsx|pdf` → descarga
  2. Incluye: fechas, tesis, jurado, salas, horarios
- **Estado:** `PLANEADO`

### 4. Generar acta de sustentación en PDF
- **Actor:** Coordinación (después de cerrar defensa)
- **Flujo principal:**
  1. POST `/reports/acta?defenseId=` → genera y descarga PDF
  2. Incluye: datos tesis, jurado, notas, fecha, hora, lugar, firma digital
- **Estado:** `PLANEADO`

### 5. Resumen periodístico/estadístico
- **Actor:** Admin
- **Flujo principal:**
  1. GET `/reports/summary?period=` → JSON/HTML con estadísticas
  2. Tesis por estado, por línea, por asesor, avance promedio
- **Estado:** `PLANEADO`

---

## Módulo: Asignaciones (Tutores y Coordinadores)

### 1. Asignar tutor principal a tesis
- **Actor:** Coordinación
- **Flujo principal:**
  1. PATCH `/theses/:id` para asignar o cambiar tutor principal
  2. Valida que el tutor sea docente activo y tenga carga horaria disponible
- **Validaciones:** tutor debe existir en sistema, tesis debe estar en estado permisivo
- **Estado:** `PLANEADO`

### 2. Agregar coasesor o metodólogo
- **Actor:** Coordinación
- **Flujo principal:**
  1. PATCH `/theses/:id/tutors` para agregar integrante adicional
  2. Define rol: `coasesor`, `metodólogo`, `asesor-externo`
- **Validaciones:** no exceder límite de tutores por tesis, rol válido
- **Estado:** `PLANEADO`

### 3. Quitar tutor (diferente de eliminar)
- **Actor:** Asesor principal, coordinación
- **Flujo principal:**
  1. PATCH `/theses/:id/tutors/:tutorId` para cambiar rol o quitar
  2. Mantiene historial de tutores asignados
- **Estado:** `PLANEADO`

---

## Módulo: Perfil de Usuario

### 1. Ver perfil del usuario
- **Actor:** Cualquier rol logueado
- **Flujo principal:**
  1. GET `/users/me/perfil` → datos personales, datos académicos, configuraciones
- **Validaciones:** token JWT
- **Estado:** `PLANEADO`

### 2. Editar perfil del usuario
- **Actor:** Usuario propio
- **Flujo principal:**
  1. PATCH `/users/me/perfil` con datos a actualizar
  2. Campos permitidos: nombre, teléfono, área de estudio, foto de perfil
- **Validaciones:** campos opcionales, validaciones de formato donde corresponda
- **Estado:** `PLANEADO`

### 3. Cambiar contraseña voluntaria
- **Actor:** Usuario propio
- **Flujo principal:**
  1. PATCH `/users/me/password` con `oldPassword` y `newPassword`
  2. Diferente a `/auth/password` (solo cambia password, no reingresa a sistema)
- **Validaciones:** `oldPassword` obligatorio para verificación, `newPassword` mínimo 6 caracteres
- **Estado:** `PLANEADO`

---

## Módulo: Importaciones Masivas

### 1. Importar estudiantes desde archivo
- **Actor:** Admin
- **Flujo principal:**
  1. POST `/imports/students` con archivo XLSX/CSV
  2. Valida estructura, crea usuarios, asigna roles `student` por defecto
  3. Retorna reporte: `creados`, `errores`, `duplicados`
- **Validaciones:** columnas obligatorias (nombre, email, carrera, código), formato de email, códigos únicos
- **Estado:** `PLANEADO`

### 2. Validar estructura de archivo
- **Actor:** Sistema (backend)
- **Flujo principal:**
  1. Revisa headers, tipos de datos, filas vacías
  2. Retorna errores por fila para corrección manual
- **Estado:** `PLANEADO`

---

## Transversal: Estados de Tesis y Documentos de Etapa

El estado global de la tesis se conserva para listados, pero **la fuente de verdad de la etapa es
el documento** (`perfil` o `proyecto`).

### Estados globales de la tesis

| Estado | Transiciones permitidas |
|--------|------------------------|
| `propuesta` | → `tema_aprobado` (tutor aprueba), → `observada` (tutor observa) |
| `observada` | → `propuesta` (estudiante corrige y reenvía) |
| `tema_aprobado` | → `en_desarrollo` (se crea el documento `perfil`) |
| `en_desarrollo` | → `en_revision` (solicita revisión del tutor) |
| `en_revision` | → `en_desarrollo`/`observada` (tutor observa), → `jurado` (administrador envía) |
| `jurado` | → `en_desarrollo` (jurado rechaza o aprueba perfil), → `sustentacion` (jurado aprueba proyecto) |
| `sustentacion` | → `aprobada`, → `desaprobada` |
| `aprobada` / `desaprobada` | → `archivada` |
| `archivada` | (estado final) |

### Estados del documento de etapa

| Estado | Quién lo provoca | ¿Admite avances? |
|--------|------------------|------------------|
| `en_desarrollo` | Sistema al abrir la etapa | Sí |
| `en_revision_tutor` | Estudiante | No |
| `observado_tutor` | Tutor | Sí |
| `aprobado_tutor` | Tutor | No |
| `en_revision_jurado` | Administrador | No |
| `aprobado_jurado` | Jurado | No |
| `rechazado_jurado` | Jurado | Sí |

**Validaciones por transición:**
- `propuesta → tema_aprobado`: dictamen del **tutor asesor** (no coordinación)
- `propuesta → observada`: exige comentario del tutor; el estudiante corrige y reenvía
- `en_revision_tutor → aprobado_tutor`: sin observaciones bloqueantes abiertas
- `aprobado_tutor → en_revision_jurado`: solo el administrador y con jurado completo
- `en_revision_jurado → aprobado_jurado`: mayoría del jurado (2 de 3)
- `aprobado_jurado` (proyecto) → `sustentacion`: habilita la programación de la defensa
- Cualquier transición queda registrada en auditoría `/audit`

---

## Transversal: Permisos por Rol

| Rol | Endpoints permitidos principales |
|-----|----------------------------------|
| `student` | `POST /theses`, `GET /theses/mine`, `POST /theses/:id/documents/:tipo/advances`, `POST /theses/:id/documents/:tipo/submit`, `PATCH /observations/:id` (responder/atender), `GET /events`, perfil propio |
| `advisor` | `PATCH /theses/:id` (tema), `POST /assignments`, `GET /tasks`, `POST /tasks/:id/review`, `POST /advances/:id/observations`, `POST /theses/:id/documents/:tipo/tutor-decision`, `POST /events`, ver sus tesis |
| `jury` | `GET /theses/:id/documents/:tipo`, `POST /advances/:id/observations`, `POST /theses/:id/documents/:tipo/jury-decision`, `PUT /defenses/:id/score`, ver sus defensas |
| `coordinator` | `POST /theses/:id/documents/:tipo/send-to-jury`, `POST /defenses`, `PATCH /defenses/:id`, `GET /audit`, catálogos, reportes |
| `admin` | TODOS los endpoints, gestión de usuarios, catálogos, importaciones, todos los reportes |

---

### Estado general de implementación

| Módulo | Backend | Frontend | Observaciones |
|--------|---------|----------|---------------|
| Autenticación | `PARCIAL` | `PARCIAL` | Login integrado; faltan flujos de recuperación |
| Tesis | `PARCIAL` | `PARCIAL` | CRUD y estados base; falta flujo por etapas |
| Avances y documentos | `PLANEADO` | `PLANEADO` | Ver `specs/014-avances-y-documentos.md` |
| Defensas | `PARCIAL` | `PARCIAL` | Crear/reprogramar/cancelar/acta; falta precondición de proyecto aprobado |
| Catálogos | `PARCIAL` | `PARCIAL` | Catálogos base implementados |
| Agenda/Eventos | `PARCIAL` | `PARCIAL` | Backend y vista de cronograma |
| Evaluaciones | `PARCIAL` | `PARCIAL` | Rúbrica y notas de defensa; falta dictamen de etapa |
| Notificaciones | `PARCIAL` | `PARCIAL` | Entidad y disparadores; faltan tipos del nuevo flujo |
| Reportes | `PARCIAL` | `PARCIAL` | Exportaciones base |
| Auditoría | `PARCIAL` | `PARCIAL` | Endpoints y panel |
| Perfil usuario | `PARCIAL` | `PARCIAL` | Vista de perfil |
| Asignaciones tutores | `PARCIAL` | `PARCIAL` | Asignación y carga de asesores |

---

**Próximo paso:** convertir `specs/014-avances-y-documentos.md` en tickets por historia (documento de
etapa, avances libres, visor, observaciones ancladas, dictamen del jurado y transición a defensa) y
priorizar el orden: modelo de documentos → subida/visor → observaciones → dictámenes → defensa.