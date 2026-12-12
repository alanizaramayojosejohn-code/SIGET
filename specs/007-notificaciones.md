## Módulo: Notificaciones

### 1. Obtener notificaciones no leídas
- **Actor:** Cualquier rol logueado
- **Precondiciones:** Usuario autenticado con token JWT válido
- **Flujo principal:**
  1. GET `/notifications` → retorna lista de notificaciones con `leida: false`
  2. Contador automático en el encabezado del sistema (ej: "3 entregas por vencer")
  3. Retorna objeto con `notifications` array y `totalNoLeidas` count
- **Flujos alternativos:**
  - Token inválido/expirado → 401 `No autorizado`
  - Usuario sin notificaciones → 200 `[]` (lista vacía) con `totalNoLeidas: 0`
- **Validaciones:** token JWT obligatorio, solo notificaciones del usuario autenticado
- **Estado:** `PLANEADO` (actualmente solo 3 avisos fijos de ejemplo en `AppShell.vue:117`, sin entidad SQL ni endpoint real)

### 2. Marcar notificación como leída
- **Actor:** Usuario
- **Precondiciones:** Notificación perteneciente al usuario autenticado
- **Flujo principal:**
  1. POST `/notifications/:id/read` → marca la notificación específica como leída
  2. Actualiza el contador `totalNoLeidas` (decrementa en 1 si era la última no leída)
  3. Retorna `200 OK` con `{ leida: true, totalNoLeidas: N }`
- **Flujos alternativos:**
  - Notificación no encontrada → 404 `Notificación no encontrada`
  - Intentar marcar ya leída → 200 `/{id} already read` (o 400 dependiendo diseño)
  - Token inválido → 401 `No autorizado`
- **Validaciones:** `id` debe ser UUID o numérico válido, la notificación debe pertenecer al usuario, no se pueden marcar notificaciones ajenas
- **Estado:** `PLANEADO`

### 3. Marcar todas las notificaciones como leídas
- **Actor:** Usuario
- **Precondiciones:** Usuario autenticado
- **Flujo principal:**
  1. POST `/notifications/read-all` → marca todas las notificaciones no leídas del usuario como leídas
  2. Actualiza contador a 0
  3. Retorna `200 OK` con `{ totalMarcadas: N, totalNoLeidas: 0 }`
- **Flujos alternativos:**
  - Sin notificaciones no leídas → 200 `{ totalMarcadas: 0, totalNoLeidas: 0 }`
  - Token inválido → 401 `No autorizado`
- **Validaciones:** ninguna especial, operación atómica por usuario
- **Estado:** `PLANEADO`

### 4. Tipos de notificación soportados
- **Tipos de notificaciones definidos en el sistema:**
  - `thesis_new`: Tesis nueva asignada o creada
  - `thesis_observation`: Nueva observación en tesis (profesor/jurado)
  - `advance_uploaded`: El estudiante subió un avance libre o programado (avisa al tutor)
  - `advance_observation`: El tutor o jurado agregó una observación a un avance (avisa al estudiante)
  - `document_submitted`: El estudiante solicitó revisión de una etapa (avisa al tutor)
  - `document_tutor_decision`: El tutor aprobó u observó el perfil/proyecto (avisa al estudiante y al administrador)
  - `document_sent_to_jury`: El administrador envió una etapa aprobada al jurado (avisa a los jurados y al estudiante)
  - `document_jury_decision`: El jurado aprobó o rechazó una etapa (avisa al estudiante, tutor y administrador)
  - `evaluation_new`: Nuevo dictamen/o evaluación de tesis
  - `defense_scheduled`: Defensa de sustentación programada
  - `defense_reminder`: Recordatorio de defensa próxima (24h, 48h antes)
  - `defense_result`: Resultado de la defensa y cierre de acta
  - `system_alert`: Aviso del sistema (mantenimiento, cambios de políticas)
  - `grade_available`: Resultados/disponibilidad de notas
- **Flujo por tipo:**
  1. Al crear cada evento de negocio (tesis nueva, observación, etc.), el service/backend dispara una notificación
  2. El frontend suscribe al contador y lista mediante `GET /notifications`
  3. Cada tipo tiene ícono y color distintivo en la UI
- **Validaciones:** cada tipo debe tener `title`, `message`, `data` (opcional con ID de tesis, defensa, etc.), `createdAt`
- **Estado:** `PLANEADO` (solo 3 avisos fijos de ejemplo; no hay entidad, disparadores ni datos dinámicos)

### 5. Eliminar/notificar leída por lote (opcional)
- **Actor:** Usuario (limpieza de interfaz)
- **Flujo principal:**
  1. DELETE `/notifications/read-all` → elimina/marca todas las notificaciones leídas (opcional borrar físicamente o solo marcar)
  2. Retorna `200 OK` con `{ deleted: N }` o `{ markedRead: N }`
- **Estado:** `PLANEADO` (pendiente de definir si se borran físicamente o solo marcan)

---