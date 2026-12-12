## Módulo: Agenda y Reuniones

### 1. Crear reunión o hito
- **Actor:** Asesor, coordinación
- **Precondiciones:** Usuario autenticado con rol `advisor` o `coordinator`, sesión válida
- **Flujo principal:**
  1. POST `/event` con `title`, `date`, `time`, `type` (reunión/sustentación/hito), `thesisId` (opcional, referencia a tesis)
  2. Valida que la fecha y hora sean válidas y posteriores a la fecha actual
  3. Valida que el tipo sea uno de los permitidos: `reunion`, `sustentacion`, `hito`
  4. Si se provee `thesisId`, valida que la tesis existe y pertenece al usuario o tiene permisos
  5. Guarda el evento en la agenda del sistema
  6. Retorna evento creado con ID, fecha, hora y tipo
- **Flujos alternativos:**
  - Fecha en el pasado → 400 `Fecha y hora deben ser posteriores a la fecha actual`
  - Tipo inválido → 400 `Tipo de evento no permitido, use: reunion, sustentacion o hito`
  - Título vacío → 400 `Título es obligatorio`
  - `thesisId` inválido o no pertenece al usuario → 404 `Tesis no encontrada o no tiene permisos`
- **Validaciones:** `date` formato ISO obligatorio, `time` formato HH:MM obligatorio, `type` en lista permitida, `title` máximo 200 caracteres
- **Estado:** `PARCIAL` (backend service y endpoint POST `/events` existen, pero frontend no tiene formulario crear/editar/borrar)

### 2. Listar reuniones del estudiante
- **Actor:** Estudiante
- **Precondiciones:** Usuario autenticado con rol `student`
- **Flujo principal:**
  1. GET `/schedule` con filtros opcionales: `thesisId`, `type`, `dateFrom`, `dateTo`
  2. Retorna lista personal de reuniones y hitos vinculados a las tesis del estudiante
  3. Incluye: título, fecha, hora, tipo, sala (si aplica), jurado (si es defensa)
- **Flujos alternativos:**
  - Usuario no es estudiante → 403 `No tiene permisos para ver agenda estudiantil`
- **Validaciones:** filtros de fecha deben ser formato ISO, `dateTo` >= `dateIf` proveen, solo mostrar reuniones visibles según rol y tesis asociadas
- **Estado:** `PLANEADO` (frontend no tiene vista de agenda personal; backend endpoint GET `/schedule` existe pero no integrado en stores/views)

### 3. Editar reunión
- **Actor:** Asesor dueño o coordinación
- **Precondiciones:** Rol con permiso de edición (creador de la reunion o coordinación)
- **Flujo principal:**
  1. PATCH `/event/:id` con datos actualizados: `title`, `date`, `time`, `type` (opcionales)
  2. Valida que el usuario tenga permisos para editar esta específica reunión
  3. Si se cambia `date`/`time`, valida que sea fecha/hora futura y disponible
  4. Actualiza el evento en la agenda
  5. Retorna evento actualizado
- **Flujos alternativos:**
  - Defensa ya cerrada/acta firmada → 409 `No se puede editar una defensa con acta cerrada`
  - Nueva fecha en el pasado → 400 `Fecha debe ser posterior a la fecha actual`
  - Usuario sin permisos → 403 `No tiene permisos para editar esta reunión`
  - Título vacío si se está tentando cambiar → 400 `Título no puede estar vacío`
- **Validaciones:** si se actualiza `date`, debe ser posterior a ahora; si se actualiza `type`, debe ser tipo válido; máximo 2 ediciones por reunión para evitar bucles
- **Estado:** `PLANEADO` (no hay funcionalidad de edición en frontend; backend endpoint PATCH pending validaciones completas)

### 4. Borrar reunión
- **Actor:** Asesor dueño o coordinación
- **Precondiciones:** Rol con permiso de borrado
- **Flujo principal:**
  1. DELETE `/event/:id` → elimina la reunión de la agenda
  2. Valida permisos de borrado (solo creador o coordinación)
  3. Confirma eliminación y retorna mensaje de éxito
- **Flujos alternativos:**
  - Defensa ya tiene acta cerrada → 409 `No se puede borrar una defensa con acta cerrada`
  - Usuario sin permisos → 403 `No tiene permisos para borrar esta reunión`
  - Reunión del sistema (solo coordinación puede borrar reuniones sistémicas) → 403 `No tiene permisos`
- **Validaciones:** no se pueden borrar reuniones con actas asociadas o calificaciones ingresadas; mínimo 24h antes de la fecha si ya hay participantes confirmados
- **Estado:** `PLANEADO` (no hay funcionalidad de borrado en frontend; backend endpoint DELETE pending)

### 5. Obtener detalle de una reunión
- **Actor:** Cualquier rol con permisos de visualización
- **Flujo principal:**
  1. GET `/event/:id` → retorna detalle completo de la reunión
  2. Incluye: título, fecha, hora, tipo, tesis asociada (si aplica), jurado asignado, sala, estado
- **Flujos alternativos:**
  - Evento no encontrado → 404 `Reunión no encontrada`
- **Validaciones:** evento debe existir y no estar archivado/sucio dependiendo del rol
- **Estado:** `PLANEADO` (endpoint existe en backend pero no expuesto en API pública ni integrado en frontend)

---