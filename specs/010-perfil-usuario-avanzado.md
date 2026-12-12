## Módulo: Perfil de Usuario Avanzado

### 1. Ver perfil del usuario (propio)
- **Actor:** Cualquier rol logueado (estudiante, asesor, jurado, coordinación) viendo su propio perfil
- **Precondiciones:** Sesión JWT válida, usuario autenticado
- **Flujo principal:**
  1. GET `/users/me/perfil` → retorna datos completos del perfil del usuario logueado
  2. Incluye: datos personales (nombre, email, teléfono, dirección), datos académicos (carrera, código identificador, fecha ingreso), configuraciones (preferencia de tema, notificaciones activadas), tesis activas, historial de sustentaciones
  3. Retorna objeto completo con datos no sensibles ocultos según rol (ej: estudiante ve menos campos que admin)
- **Flujos alternativos:**
  - Token expirado → 401 `No autorizado`
  - Usuario bloqueado → 403 `Cuenta inactiva o bloqueada`
- **Validaciones:** token obligatorio, datos mostrados según rol y permisos (estudiante no ve notas internas de jurado, admin ve todo)
- **Estado:** `PLANEADO` (actualmente no hay vista de perfil en frontend; solo edición obligatoria cuando el sistema lo requiere)

### 2. Editar perfil del usuario (propio y voluntario)
- **Actor:** Usuario propio (estudiante o asesor cambiando sus datos voluntariamente)
- **Precondiciones:** Usuario autenticado editando su propio registro, sesión activa
- **Flujo principal:**
  1. PATCH `/users/me/perfil` con datos parciales a actualizar: `nombre`, `teléfono`, `dirección`, `fotoPerfil` (URL o base64), `preferenciaTema` (light/dark)
  2. Valida que el usuario tenga permisos para editar su propio perfil (siempre sí para propio usuario)
  3. Aplica cambios en BD y Firebase/sistema según datos modificados
  4. Retorna perfil actualizado con confirmación
- **Flujos alternativos:**
  - Usuario intenta editar perfil de otro → 403 `No tiene permisos para editar este perfil`
  - Datos inválidos (formato teléfono, URL foto) → 400 `Datos de perfil inválidos`
  - Nombre vacío → 400 `Nombre es obligatorio`
  - Foto inválida → 400 `URL de foto debe ser un enlace válido o base64`
- **Validaciones:** `nombre` máximo 100 caracteres, `teléfono` formato recomendado internacional, `fotoPerfil` URL válida o string base64 máximo 10MB, `preferenciaTema` en ['light', 'dark'], no se pueden cambiar `email`, `rol`, `fechaIngreso` desde esta ruta (usar `/users/:id` para admin)
- **Estado:** `PLANEADO` (solo existe edición obligatoria cuando el sistema lo exige; no hay botón "Editar perfil" voluntario en ninguna pantalla)

### 3. Cambiar contraseña voluntaria del usuario
- **Actor:** Usuario propio (estudiante o asesor)
- **Precondiciones:** Sesión JWT válida, conocer la contraseña actual
- **Flujo principal:**
  1. PATCH `/users/me/password` con `oldPassword` y `newPassword`
  2. Verifica `oldPassword` contra Firebase Auth (usuario debe haber iniciado sesión con contraseña tradicional)
  3. Actualiza contraseña en Firebase Auth
  4. Retorna `{ success: true, message: "Contraseña actualizada correctamente" }`
- **Flujos alternativos:**
  - `oldPassword` incorrecto → 401 `Contraseña actual incorrecta`
  - `newPassword` muy débil (mínimo 6 caracteres) → 400 `La nueva contraseña debe tener mínimo 6 caracteres`
  - `newPassword` igual a la anterior → 400 `La nueva contraseña debe ser diferente a la actual`
  - Token expirado → 401 `No autorizado`
- **Validaciones:** `oldPassword` obligatorio y debe ser correcto, `newPassword` mínimo 6 caracteres, máximo 128, debe ser diferente a la actual, fuerza básica de contraseña
- **Estado:** `PLANEADO` (solo cambio obligatorio cuando el sistema lo requiere; no hay botón voluntario en perfil; endpoint `/auth/password` existe pero es para admin o reset, este `/users/me/password` es para cambio voluntario propio)

### 4. Perfil con datos de tesis y sustentaciones
- **Actor:** Usuario propio
- **Flujo principal:**
  1. GET `/users/me/perfil/tesis` → lista todas las tesis asociadas al usuario con su estado actual
  2. GET `/users/me/perfil/sustentaciones` → lista defensas/sustentaciones donde participó (como jurado o asesor)
  3. Incluye avance de la etapa, fechas importantes, próximos pasos y documentos pendientes (perfil o proyecto, según `specs/014-avances-y-documentos.md`)
- **Flujos alternativos:**
  - Sin datos → 200 `[]` (vacío con mensaje "No hay registros") o 404 depending design
- **Validaciones:** datos según rol y tesis asignadas al usuario
- **Estado:** `PLANEADO` (pending; relación usuario-tesis existe en backend pero vista pending)

---