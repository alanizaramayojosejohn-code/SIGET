## Módulo: Designar Jurado y Exportar (Selección Múltiple)

> **Actualizado por `specs/014-avances-y-documentos.md`.** El jurado se designa antes de enviar el
> **perfil** al tribunal y se mantiene para el **proyecto** y la defensa. Además de designar, el
> administrador tiene la acción de **enviar cada documento aprobado por el tutor** al jurado
> (sección 5).

### 1. Designar jurado a una tesis
- **Actor:** Coordinación
- **Precondiciones:** Tesis con tema aprobado (`tema_aprobado`) o en cualquier etapa documental
  posterior, coordinación con permisos
- **Flujo principal:**
  1. PATCH `/theses/:id/jury` → agrega un integrante al jurado de la tesis
  2. Body: `{ juryMemberId: "uuid-del-usuario", rol: "presidente|miembro|asesor" }`
  3. Valida que el usuario exista y tenga rol compatible (doctorado o magister según requisitos)
  4. Agrega al jurado y actualiza conteo de integrantes
  5. Retorna tesis con jurado actualizado y contador de integrantes actual
  6. Verifica quórum mínimo (3 jurados) y notifica si se alcanzó
- **Flujos alternativos:**
  - Tesis en estado `sustentada` o `archivada` → 409 `No se puede modificar el jurado de una tesis ya finalizada`
  - Usuario no es coordinación → 403 `No tiene permisos para designar jurado`
  - Jurado ya designado para esta tesis → 409 `Este usuario ya es parte del jurado de esta tesis`
  - Límite de jurados excedido (máximo 7) → 400 `Máximo 7 jurados por tesis permitidos`
  - Jurado no tiene disponibilidad en fechas posteriores → 409 `Jurado sin disponibilidad en el período`
- **Validaciones:** `juryMemberId` debe ser usuario con rol `teacher`, `professor` o similar según catálogo, `rol` en jury debe ser `president`, `member` o `advisor`, mínimo 3 jurados total, máximo 7, quórum para sustentar
- **Estado:** `PLANEADO` (no hay pantalla en frontend para designar jurado; solo se menciona en PENDIENTES.md que "Designar jurado y Exportar en la selección múltiple de Tesis y Usuarios" no tienen acción)

### 2. Quitar jurado de una tesis
- **Actor:** Asesor principal o coordinación
- **Precondiciones:** Tesis con jurado actual, rol con permisos de remover
- **Flujo principal:**
  1. PATCH `/theses/:id/jury/remove` → remueve un integrante del jurado
  2. Body: `{ juryMemberId: "uuid-a-remover" }`
  3. Valida que quien remueve tenga permiso (asesor principal o coordinación)
  4. Verifica que no se quiebre el quómin mínimo (mínimo 3 jurados obligatorios)
  5. Si se rompe el quómin → 409 `No se puede remover: quedaría jurado por debajo del mínimo de 3`
  6. Remueve y retorna tesis con jurado actualizado
- **Flujos alternativos:**
  - Intento de remover al último jurado → 409 `No se puede remover: sería el último jurado (mínimo 3 obligatorios)`
  - Usuario sin permisos → 403 `No tiene permisos`
  - Tesis finalizada → 409 `No se puede modificar jurado de tesis finalizada`
- **Validaciones:** quómin mínimo 3 jurados siempre, no se puede remover al presidente si ya hay actas cerradas asociadas, remover solo por coordinación o asesor principal justificado
- **Estado:** `PLANEADO`

### 3. Exportar selección múltiple de tesis
- **Actor:** Admin, coordinación
- **Precondiciones:** Rol con permisos de reporte
- **Flujo principal:**
  1. POST `/reports/theses/export-selected` con body: `{ thesisIds: ["id1", "id2", ...] }`
  2. Genera XLSX o PDF con las tesis seleccionadas
  3. Incluye columnas mismas del reporte individual pero solo para las tesis marcadas
  4. Retorna enlace de descarga o archivo en memoria
- **Flujos alternativos:**
  - Lista vacía → 400 `No hay tesis seleccionadas`
  - Algún ID de tesis no existe → 404 `Alguna(s) tesis no encontrada(s)`
  - Usuario sin permisos → 403 `No tiene permisos`
  - Más de 50 tesis seleccionadas → 400 `Límite máximo 50 tesis por exportación` (performance)
- **Validaciones:** cada thesisId debe existir en sistema, lista no vacía, máximo 50 IDs por petición, formato de respuesta XLSX o PDF
- **Estado:** `PLANEADO` (pendiente de implementar endpoint y lógica de exportación por selección)

### 4. Exportar selección múltiple de usuarios
- **Actor:** Admin
- **Precondiciones:** Rol `admin`
- **Flujo principal:**
  1. POST `/reports/users/export-selected` con body: `{ userIds: ["id1", "id2", ...] }`
  2. Genera XLSX con los usuarios seleccionados
  3. Columnas: ID, nombre, email, rol, área, fecha ingreso, estado
  4. Retorna archivo o enlace de descarga
- **Flujos alternativos:**
  - Lista vacía → 400 `No hay usuarios seleccionados`
  - Algún ID no existe → 404 `Usuario(s) no encontrado(s)`
  - Usuario sin permisos → 403 `No tiene permisos de administrador`
- **Validaciones:** cada userId debe existir, lista no vacía, máximo 200 usuarios por exportación
- **Estado:** `PLANEADO` (mismo caso que exportación de tesis, sin implementar)

### 5. Enviar un documento aprobado al jurado
- **Actor:** Administrador / coordinación
- **Precondiciones:** Documento de etapa (`perfil` o `proyecto`) en `aprobado_tutor`; jurado completo
  (presidente, secretario y vocal)
- **Flujo principal:**
  1. POST `/theses/:id/documents/:tipo/send-to-jury`
  2. El sistema valida que el tutor aprobó la versión vigente y que el jurado está designado
  3. Fija una instantánea de la versión aprobada y la asocia a cada jurado
  4. El documento pasa a `en_revision_jurado`; la tesis pasa a `jurado`
  5. Notifica a los tres jurados, al estudiante y al tutor
- **Flujos alternativos:**
  - Sin jurado designado → 409 `Designa el jurado antes de enviar el documento`
  - Documento no aprobado por el tutor → 409 `El tutor debe aprobar el documento primero`
  - Envío repetido → 409 `El documento ya está en revisión del jurado`
  - Jurado incompleto → 409 `El jurado debe tener presidente, secretario y vocal`
- **Validaciones:** se envía exactamente la versión aprobada; no se puede modificar después del
  envío; el jurado no puede incluir tutores de la tesis
- **Estado:** `E2E` (solo el administrador envía, exige jurado completo y versión aprobada por el
  tutor; cubierto en `test/documents.e2e-spec.ts`)

---