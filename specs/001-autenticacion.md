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