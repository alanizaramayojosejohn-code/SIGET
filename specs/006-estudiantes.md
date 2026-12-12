## Módulo: Estudiantes

> **Punto de entrada del flujo académico** definido en `specs/014-avances-y-documentos.md`: el
> administrador registra al estudiante, le asigna un tutor y el estudiante registra su tema. Sin
> estudiante activo y tutor asignado no se puede iniciar el ciclo de perfil y proyecto.

### 1. Registro de nuevo estudiante (por coordinación)
- **Actor:** Coordinación (admin)
- **Precondiciones:** Usuario con rol `coordinator` o `admin`, sesión válida
- **Flujo principal:**
  1. POST `/students` con `nombre`, `email`, `carrera`, `códigoIdentificacion`, `fechaIngreso` (opcional)
  2. Valida que el email no esté ya registrado en el sistema
  3. Valida que el código identificador sea único
  4. Asigna rol `student` por defecto y estado `activo`
  5. Crea cuenta en Firebase Auth si no existe
  6. Retorna estudiante creado con ID y credenciales temporales
- **Flujos alternativos:**
  - Email ya registrado → 409 `Email ya está en uso`
  - Código identificador duplicado → 409 `Código identificador ya existe`
  - Datos obligatorios faltantes → 400 `Todos los campos obligatorios deben completarse: nombre, email, carrera`
  - Formato de email inválido → 400 `Formato de email inválido`
- **Validaciones:** email debe tener formato válido, código identificador máximo 20 caracteres, nombre máximo 100 caracteres, carrera obligatoria (lista catálogo o texto libre), fechaIngreso debe ser fecha pasada o presente (no futura)
- **Estado:** `PARCIAL` (existe alta de usuario desde el panel de administración e importación masiva; falta el registro guiado específico de estudiante con datos académicos y asignación de tutor)

### 2. Listar estudiantes (con filtros)
- **Actor:** Admin, coordinación
- **Precondiciones:** Rol `admin` o `coordinator`
- **Flujo principal:**
  1. GET `/students` con query opcionales: `rol`, `area`, `search` (por nombre o código), `estado` (activo/inactivo)
  2. Paginación automática (limit/offset)
  3. Retorna lista compacta de estudiantes con datos básicos
- **Flujos alternativos:**
  - Filtros inválidos → 400 `Filtros inválidos`
- **Validaciones:** campos de filtro opcionales, `search` busca en nombre, email y código identificador, `estado` filtra por activo o inactivo
- **Estado:** `PLANEADO` (endpoint pending; hoy no hay lista de estudiantes en pantalla, solo en importaciones masivas)

### 3. Obtener estudiante por ID
- **Actor:** Cualquier rol con permisos adecuados
- **Flujo principal:**
  1. GET `/students/:id` → retorna datos completos del estudiante
  2. Incluye: datos personales, datos académicos, tesis asignadas, tutores, contacto
- **Flujos alternativos:**
  - Estudiante no encontrado → 404 `Estudiante no encontrado`
  - Usuario sin permisos para ver datos completos → 403 `No tiene permisos para ver este estudiante`
- **Validaciones:** id debe ser UUID válido o string numérico según configuración, datos sensibles (correo, teléfono) solo para roles con necesidad
- **Estado:** `PLANEADO` (endpoint pending; datos básicos existen en usuario model pero vista completa pending)

### 4. Actualizar datos de estudiante (perfil propio)
- **Actor:** Estudiante (propio perfil)
- **Precondiciones:** Usuario autenticado con rol `student` editando su propio registro
- **Flujo principal:**
  1. PATCH `/students/me` con datos parciales a actualizar: `nombre`, `teléfono`, `dirección`, `fotoPerfil` (opcional)
  2. Valida cambios permitidos por rol (solo el propio estudiante puede editar su perfil)
  3. Guarda actualizaciones en BD y actualiza Firebase si cambian datos críticos
  4. Retorna estudiante actualizado con datos no sensibles ocultos por seguridad
- **Flujos alternativos:**
  - Usuario intenta editar perfil de otro → 403 `No tiene permisos para editar este perfil`
  - Datos inválidos → 400 `Datos de actualización inválidos`
  - Email cambiando y ya está en uso por otro estudiante → 409 `Email ya está en uso por otro estudiante`
- **Validaciones:** `nombre` máximo 100 caracteres, `teléfono` formato internacional opcional, `fotoPerfil` URL válida o base64, no se pueden cambiar rol ni `email` desde estaendpoint (use `/users/:id` para admin)
- **Estado:** `PLANEADO` (no hay vista de perfil en frontend; edición obligatoria solo cuando el sistema lo exige, no voluntaria)

### 5. Cambiar contraseña de estudiante (propia)
- **Actor:** Estudiante
- **Precondiciones:** Usuario autenticado con rol `student`
- **Flujo principal:**
  1. PATCH `/students/me/password` con `oldPassword` y `newPassword`
  2. Verifica contraseña actual contra Firebase Auth
  3. Actualiza contraseña en Firebase Auth
  4. Retorna éxito o error de verificación
- **Flujos alternativos:**
  - `oldPassword` incorrecto → 401 `Contraseña actual incorrecta`
  - `newPassword` muy débil (mínimo 6 caracteres) → 400 `La nueva contraseña debe tener mínimo 6 caracteres`
  - Nueva contraseña igual a la anterior → 400 `La nueva contraseña debe ser diferente a la actual`
- **Validaciones:** `oldPassword` obligatorio para verificación, `newPassword` mínimo 6 caracteres, máximo 128 caracteres
- **Estado:** `PLANEADO` (solo cambio obligatorio cuando el sistema lo requiere; no hay botón voluntario en perfil)

### 6. Validación de estudiante para tesis
- **Actor:** Sistema (backend al asignar tutor o crear tesis)
- **Flujo principal:**
  1. Validar que el estudiante existe y tiene estado `activo`
  2. Validar que no tenga más de X tesis asignadas simultáneamente (límite de carga)
  3. Validar que cumpla prerequisitos para la línea de investigación seleccionada
- **Validaciones:** estudiante inactivo → 409 `Estudiante inactivo, no puede ser asignado a tesis`; límite de tesis excedido → 400 `Estudiante tiene máximo de tesis permitidas simultáneamente`; prerequisitos no cumplidos → 400 `Estudiante no cumple prerequisitos para esta línea de investigación`
- **Estado:** `PLANEADO` (validación pending en service de tesis al crear/asignar)

### 7. Obtener tesis de un estudiante específico
- **Actor:** Docente, coordinación, jurado (con permisos)
- **Flujo principal:**
  1. GET `/students/:id/theses` → retorna todas las tesis asociadas a este estudiante
  2. Incluye: estado actual, tutores, jurado, fechas importantes, avance
- **Flujos alternativos:**
  - Estudiante no encontrado → 404
  - Usuario sin permisos → 403
- **Validaciones:** estudiante debe existir y estar activo, datos mostrados según rol del consultante
- **Estado:** `PLANEADO` (endpoint pending; relación tesis-estudiante existe en backend pero vista pending)

---