## Módulo: Tesis

> **Actualizado por `specs/014-avances-y-documentos.md`.** El ciclo de vida ya no termina en un
> único «informe final»: hay dos documentos de etapa (`perfil` y `proyecto`), cada uno con avances,
> observaciones, aprobación del tutor, envío del administrador al jurado y dictamen del jurado. La
> tabla de estados y transiciones de esta spec se mantiene como referencia, pero la fuente de
> verdad de la etapa es el documento descrito en la spec 014.

### 1. Crear tesis (propuesta)
- **Actor:** Estudiante (o coordinación)
- **Precondiciones:** Usuario autenticado con rol `student` o `coordinator`, sesión válida
- **Flujo principal:**
  1. POST `/thesis` con datos: título, línea investigación, período, modalidad, tutor principal
  2. Valida requisitos mínimos (título obligatorio, línea válida en catálogos)
  3. Guarda tesis con estado `propuesta`
  4. Retorna tesis creada con ID y estado inicial
- **Flujos alternativos:**
  - Título vacío o nulo → 400 `Título es obligatorio`
  - Línea de investigación no existe en catálogos → 400 `Línea de investigación inválida`
  - Título duplicado para el mismo período → 409 `Título ya existe para este período`
- **Validaciones:** título máximo 200 caracteres, período debe estar activo en catálogos, tutor debe ser docente activo con carga horaria disponible
- **Estado:** `PLANEADO` (actualmente solo creación por importación masiva)

### 2. Obtener tesis por ID
- **Actor:** Cualquier rol con permisos adecuados
- **Flujo principal:**
  1. GET `/thesis/:id`
  2. Retorna tesis completa con tutores, jurado, evaluaciones, historiales, estado actual
- **Flujos alternativos:**
  - Tesis no encontrada → 404 `Tesis no encontrada`
- **Validaciones:** tesis debe existir y estar en un estado que permita visualización según rol
- **Estado:** `COMPLETO` (backend), `PARCIAL` (frontend: datos existen pero botón de detalle no tiene acción)

### 3. Listar tesis del estudiante (`/thesis/mine`)
- **Actor:** Estudiante
- **Precondiciones:** Usuario autenticado con rol `student`
- **Flujo principal:**
  1. GET `/thesis/mine`
  2. Retorna tesis asociadas al usuario logueado con sus tutores completos (cargo, área, correo)
  3. Incluye avance y estado de cada tesis
- **Flujos alternativos:**
  - Usuario no es estudiante → 403 `No tiene permisos para ver tesis estudiantiles`
- **Validaciones:** usuario debe ser estudiante, filtrar por estado opcional
- **Estado:** `PARCIAL` (backend existe `/theses/mine` pero store frontend deduce tutores incompletos, falta integrar service)

### 4. Actualizar tesis (cambio de estado)
- **Actor:** Tutor (tema y etapa documental), administrador/coordinación (jurado, defensa y excepciones)
- **Precondiciones:** Rol con permiso para la transición solicitada
- **Flujo principal:**
  1. PATCH `/theses/:id` con la decisión o el nuevo estado
  2. Valida transición permitida según rol, estado global y estado del documento de etapa
  3. Registra en historial/auditoría quién cambió el estado y cuándo
  4. Retorna la tesis con `estado`, `fase` y `documento.estado`
- **Flujos alternativos:**
  - Estado inválido para el rol actual → 400 `Transición de estado no permitida`
  - Intento de pasar de `propuesta` a `sustentacion` sin pasos intermedios → 409 `Flujo inválido`
  - Tutor intentando mover la etapa de jurado o defensa → 403 `Solo coordinación puede mover esta etapa`
- **Validaciones:** transiciones permitidas: `propuesta → tema_aprobado | observada` (tutor asesor), `tema_aprobado → en_desarrollo` (crea el documento `perfil`), `en_desarrollo → en_revision` (estudiante), `en_revision → observada | jurado` (tutor observa, administrador envía), `jurado → en_desarrollo | sustentacion` (jurado rechaza/aprueba), `sustentacion → aprobada | desaprobada`, `* → archivada` (coordinación). Logueo obligatorio en `/audit`. Detalle en `specs/014-avances-y-documentos.md`
- **Estado:** `PARCIAL` (los estados base existen y el asesor principal ya aprueba el tema; falta la máquina de estados por documento de etapa en la pantalla del tutor)

### 5. Filtrar tesis por línea de investigación y asesor
- **Actor:** Cualquier rol en listado de tesis
- **Flujo principal:**
  1. GET `/thesis?linea=&asesor=` con query parameters opcionales
  2. Retorna lista filtrada según criterios
  3. Opciones traen de los catálogos activos, no fijos en código
- **Flujos alternativos:**
  - Línea de investigación inválida → 400 `Línea no existe`
- **Validaciones:** línea debe existir en catálogos `/catalogs/lines`, asesor debe estar activo en sistema
- **Estado:** `PLANEADO` (actualmente filtros están fijos en código `TesisListView.vue:405-410`, no salen de datos; backend service y endpoint pending)

### 6. Obtener historial de cambios de tesis
- **Actor:** Auditor, coordinación
- **Flujo principal:**
  1. GET `/thesis/:id/history` → lista todos los cambios de estado, quién hizo qué y cuándo
  2. Incluye: anterior estado, nuevo estado, usuario responsable, timestamp, causa/motivo si aplica
- **Flujos alternativos:**
  - Tesis no encontrada → 404
- **Validaciones:** permisos de auditoría según rol
- **Estado:** `PARCIAL` (endpoint existe en backend `GET /audit` y `GET /thesis/:id/history`, pero panel del jurado no hace nada; vista frontend pending)

### 7. Gestionar documentos de etapa (perfil / proyecto)
- **Actor:** Estudiante (sube), tutor (aprueba), administrador (envía al jurado), jurado (dictamina)
- **Precondiciones:** Tema aprobado por el tutor; documento de etapa en el estado correcto
- **Flujo principal:**
  1. El sistema crea el `DocumentoPerfil` al aprobarse el tema
  2. El estudiante sube avances programados o libres (PDF/Word) y los visualiza en la app
  3. El tutor revisa, agrega observaciones ancladas y aprueba u observa
  4. El administrador envía la versión aprobada al jurado
  5. El jurado aprueba o rechaza; si aprueba, se crea el `DocumentoProyecto`
  6. Se repite el ciclo con el proyecto; al aprobarlo el jurado, se habilita la defensa
- **Flujos alternativos:**
  - Rechazo del tutor o del jurado → el documento vuelve a desarrollo con observaciones
  - Documento en revisión → no admite nuevas versiones
  - Sin jurado designado → el administrador no puede enviar
- **Validaciones:** aprobar exige observaciones bloqueantes cerradas; el jurado solo ve la versión
  aprobada; la versión enviada es inmutable
- **Estado:** `E2E` (perfil y proyecto con avances, observaciones, dictamen del tutor y del jurado,
  y precondición de defensa; cubierto en `test/documents.e2e-spec.ts`). Detalle y contrato HTTP en
  `specs/014-avances-y-documentos.md`.

---