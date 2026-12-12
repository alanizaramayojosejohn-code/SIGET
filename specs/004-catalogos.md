## Módulo: Catálogos (Catálogos Maestros)

### 1. Gestión de líneas de investigación
- **Actor:** Admin, coordinación (al crear tesis/evaluaciones)
- **Precondiciones:** Usuario con rol `admin` o `coordinator`, sesión válida
- **Flujo principal:**
  1. GET `/catalogs/lines` → lista todas las líneas de investigación activas
  2. POST `/catalogs/lines` con `nombre`, `descripción` (opcional) → crea nueva línea (admin solo)
  3. PATCH `/catalogs/lines/:id` con `nombre` y/o `descripción` → actualiza línea (admin solo)
  4. PATCH `/catalogs/lines/:id/desactivar` → inactiva línea (no la borra, la marca como inactiva)
- **Flujos alternativos:**
  - Nombre vacío → 400 `Nombre de línea es obligatorio`
  - Nombre ya existe → 409 `Línea de investigación ya existe`
  - Usuario no es admin → 403 `No tiene permisos para gestionar catálogos`
- **Validaciones:** nombre máximo 150 caracteres, descripción máximo 500 caracteres, nombre único por periodo académico activo
- **Estado:** `PLANEADO` (hoy `line` y `period` son texto libre en forms; no hay validación ni catálogo estructurado)

### 2. Gestión de periodos académicos
- **Actor:** Admin, coordinación
- **Flujo principal:**
  1. GET `/catalogs/periods` → lista periodos activos y futuros
  2. POST `/catalogs/periods` con `nombre`, `fechaInicio`, `fechaFin` → crea nuevo periodo (admin solo)
  3. PATCH `/catalogs/periods/:id` con `estado` (abierto/cerrado) → actualiza periodo
  4. PATCH `/catalogs/periods/:id/cerrar` → cierra periodo (no acepta nuevas tesis)
- **Flujos alternativos:**
  - Fechas inválidas (fin < inicio) → 400 `Fecha fin debe ser posterior a fecha inicio`
  - Solapamiento con periodo existente → 409 `Período se solapa con uno existente`
  - Usuario no es admin → 403 `No tiene permisos`
- **Validaciones:** `fechaInicio` debe ser anterior a `fechaFin`, no puede solaparse con periodos activos, nombre único, fecha inicio debe ser futura o presente
- **Estado:** `PLANEADO` (hoy `period` es texto libre; no hay validación de fechas ni estructura)

### 3. Gestión de modalidades
- **Actor:** Admin, coordinación
- **Flujo principal:**
  1. GET `/catalogs/modalities` → lista todas las modalidades registradas
  2. POST `/catalogs/modalities` con `clave`, `nombre`, `descripción` → crea modalidad (admin solo)
  3. PATCH `/catalogs/modalities/:id` → actualiza modalidad
  4. PATCH `/catalogs/modalities/:id/desactivar` → inactiva modalidad
- **Flujos alternativos:**
  - Clave vacía → 400 `Clave de modalidad es obligatoria`
  - Clave ya existe → 409 `Modalidad ya existe`
- **Validaciones:** clave máxima 20 caracteres, nombre máximo 100 caracteres, descripción opcional máximo 500, clave única en el sistema (no case-sensitive)
- **Estado:** `PLANEADO` (aún no hay catálogo de modalidades estructurado; se registran en form libre)

### 4. Validación de combinación catálogo-tesis
- **Actor:** Sistema (backend al crear/actualizar tesis)
- **Flujo principal:**
  1. Al crear/actualizar tesis, valida que `lineaInvestigacion` existe en `/catalogs/lines` activo
  2. Valida que `periodo` existe en `/catalogs/periods` y esté en estado `abierto`
  3. Valida que `modalidad` existe en `/catalogs/modalities`
- **Validaciones:** si la línea/periodo/modalidad no existe o está inactiva → 422 `Datos de catálogo inválidos o inactivos`
- **Estado:** `PLANEADO` (validación pending; hoy los forms aceptan cualquier texto libre)

---