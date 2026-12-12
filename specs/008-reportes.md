## Módulo: Reportes y Exportaciones

### 1. Exportar listado de tesis (XLSX)
- **Actor:** Admin, coordinación
- **Precondiciones:** Rol con permisos de reporte (admin o coordinator), sesión válida
- **Flujo principal:**
  1. GET `/reports/theses?format=xlsx&period=&line=&state=` → descarga archivo XLSX
  2. Parámetros opcionales: `period` (catálogo periods), `line` (catálogo lines), `state` (estado de tesis)
  3. El archivo XLSX incluye columnas: ID tesis, título, estudiante (nombre/código), tutores principales, estado, período académico, línea investigación, fecha creación
  4. Descarga automática o vista previa en browser
- **Flujos alternativos:**
  - Formato inválido → 400 `Formato debe ser xlsx`
  - Parámetros inválidos → 400 `Filtros inválidos, revisar valores en catálogos`
  - Usuario sin permisos → 403 `No tiene permisos para generar reportes`
- **Validaciones:** al menos un filtro recomendado (sin filtros trae todo el periodo), formato archivo .xlsx verificado en headers
- **Estado:** `PLANEADO` (endpoint pending; servicios de exportación XLSX no implementados aún)

### 2. Exportar listado de usuarios (XLSX)
- **Actor:** Admin
- **Precondiciones:** Rol `admin` en token
- **Flujo principal:**
  1. GET `/reports/users?format=xlsx&role=&area=` → descarga archivo XLSX
  2. Parámetros opcionales: `role` (rol del usuario), `area` (área departamental)
  3. Columnas: ID usuario, nombre completo, email, rol, área, fecha ingreso, estado activo/inactivo
  4. Descarga automática
- **Flujos alternativos:**
  - Usuario sin permisos → 403 `No tiene permisos`
  - Formato inválido → 400 `Formato xlsx requerido`
- **Validaciones:** campos de filtro deben ser valores válidos en catálogos o roles del sistema
- **Estado:** `PLANEADO`

### 3. Exportar cronograma de sustentaciones (XLSX/PDF)
- **Actor:** Admin, coordinación
- **Precondiciones:** Rol con permisos de reportes
- **Flujo principal:**
  1. GET `/reports/schedule?format=xlsx|pdf` → descarga en formato solicitado
  2. XLSX/PDF incluye: fecha, hora, tesis título, estudiante, jurado(s) asignados, sala, estado (programada/sustentada/cancelada)
  3. PDF incluye formato profesional con marca de agua, firma digital simulada
- **Flujos alternativos:**
  - Formato no soportado → 400 `Formatos disponibles: xlsx o pdf`
  - Usuario sin permisos → 403 `No tiene permisos`
- **Validaciones:** fecha rango opcional, si no se provee trae todo el cronograma actual
- **Estado:** `PLANEADO` (reportes existiendo en PENDIENTES.md pero sin implementación de PDF/XLSX)

### 4. Generar acta de sustentación en PDF
- **Actor:** Coordinación (después de cerrar defensa)
- **Precondiciones:** Defensa en estado `close` (acta cerrada), todas las notas del jurado ingresadas
- **Flujo principal:**
  1. POST `/reports/acta?defenseId=` → genera y descarga PDF del acta de sustentación
  2. El PDF incluye: datos de la tesis (título, estudiante, código), datos del jurado (nombres, cargos), fecha y hora de defensa, sala, notas individuales de cada jurado, nota final promedio, observaciones generales, lugar y firma
  3. Retorna enlace de descarga y guarda registro en BD asociado a la defensa
- **Flujos alternativos:**
  - Defensa no encontrada → 404 `Defensa no encontrada`
  - Defensa sin acta cerrada → 409 `Primero debe cerrar la defensa con PATCH /defense/:id/close`
  - No todas las notas fueron ingresadas → 409 `Debe ingresar la nota de todos los jurados antes de generar el acta`
  - Usuario sin permisos → 403 `No tiene permisos`
- **Validaciones:** `defenseId` debe ser UUID/numérico válido y existir en sistema, defensa debe tener estado `close`, mínimo 3 notas de jurado ingresadas para acta válida
- **Estado:** `PLANEADO` (solo crear defensa, no generar acta PDF en backend)

### 5. Resumen estadístico del periodo
- **Actor:** Admin, coordinación
- **Flujo principal:**
  1. GET `/reports/summary?period=` → JSON/HTML con estadísticas del periodo académico
  2. Métricas incluidas: total de tesis por estado (propuesta, en_revision, sustentada, archivada), total por línea investigación, promedio de avance, distribución por modalidad, cantidad de defensas realizadas, notas promedio del periodo
- **Flujos alternativos:**
  - Periodo inválido → 400 `Período académico inválido`
  - Usuario sin permisos → 403 `No tiene permisos`
- **Validaciones:** `period` debe ser un período activo en catálogos `/catalogs/periods`, si no se provee trae el periodo actual/activo
- **Estado:** `PLANEADO`

---