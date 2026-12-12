## Módulo: Flujo de Propuesta / Plan de Tesis

> **Actualizado por `specs/014-avances-y-documentos.md`.** El tema lo aprueba el **tutor** (no
> coordinación) y, una vez aprobado, se abre la etapa documental del **perfil**. Las secciones de
> esta spec describen el registro del tema; el ciclo de avances, observaciones y dictámenes vive en
> la spec 014.

### 1. Presentar propuesta de tesis
- **Actor:** Estudiante
- **Precondiciones:** Usuario autenticado con rol `student`, sesión válida, haberse inscrito en el período académico actual
- **Flujo principal:**
  1. POST `/thesis` con datos: título, línea investigación (de catálogo activo), período, modalidad (de catálogo), tutor principal (docente en sistema)
  2. Valida que todos los datos vengan de catálogos activos (línea y período deben estar `abiertos`)
  3. Guarda tesis con estado inicial `propuesta`
  4. Retorna la tesis creada con ID y estado `propuesta`, y notifica al tutor asignado
- **Flujos alternativos:**
  - Línea de investigación no existe o está inactiva → 400 `Línea de investigación inválida o no activa`
  - Período no existe o está cerrado → 400 `Período académico inválido o cerrado`
  - Modalidad no existe → 400 `Modalidad inválida`
  - Título vacío o muy largo → 400 `Título inválido (máx. 200 caracteres)`
  - Tutor principal no es docente activo → 400 `El tutor principal debe ser un docente activo del sistema`
  - Usuario ya tiene tesis en `propuesta` estado → 409 `Ya tiene una tesis en estado propuesta`
- **Validaciones:** título único por estudiante y período, estudiante no puede tener más de una tesis en `propuesta` simultánea, todos los campos obligatorios, datos provenientes obligatoriamente de catálogos `/catalogs/lines`, `/catalogs/periods`, `/catalogs/modalities`
- **Estado:** `PLANEADO` (actualmente solo se crean tesis por importación masiva de estudiantes; no hay pantalla ni formulario en frontend para que el estudiante presente propuesta)

### 2. Dictaminar tema de tesis (tutor)
- **Actor:** Tutor asesor de la tesis
- **Precondiciones:** Tesis en estado `propuesta`; el actor es el asesor principal de la tesis
- **Flujo principal:**
  1. PATCH `/theses/:id` con `decision: "aprobado" | "observado"` (o `estado: "tema_aprobado" | "observada"`)
  2. Si `aprobado`: la tesis pasa a `tema_aprobado` y el sistema crea el `DocumentoPerfil` en `en_desarrollo`
  3. Si `observado`: exige un comentario y la tesis pasa a `observada`; el estudiante corrige y reenvía
  4. Registra en auditoría quién dictaminó y cuándo
  5. Retorna la tesis con su nuevo estado y la etapa documental habilitada
- **Flujos alternativos:**
  - Tesis no está en `propuesta` → 409 `El tema ya fue dictaminado`
  - Actor no es el asesor de la tesis → 403 `Solo el asesor principal puede dictaminar el tema`
  - Observar sin comentario → 400 `Indica qué debe corregir el estudiante`
  - Intento de pasar a `sustentacion` directamente → 409 `Flujo inválido: primero debe completarse el perfil y el proyecto`
- **Validaciones:** solo el asesor puede dictaminar; una aprobación por tema; el estudiante puede reenviar tras corregir; coordinación puede intervenir como excepción administrativa
- **Estado:** `PARCIAL` (el cambio de estado existe en backend, pero hoy está reservado a coordinación; falta la acción del tutor y la creación automática del documento de perfil)

### 3. Transición de propuesta a observada
- **Actor:** Tutor asesor de la tesis
- **Precondiciones:** Tesis en estado `propuesta`; el tutor detecta requerimientos pendientes
- **Flujo principal:**
  1. PATCH `/theses/:id` con estado `observada` y un comentario obligatorio
  2. El sistema traslada la tesis a `observada`
  3. Se notifica al estudiante sobre las observaciones a resolver
  4. El estudiante corrige y reenvía; el tutor vuelve a dictaminar
- **Flujos alternativos:**
  - Tesis ya en otro estado → 409 `Transición inválida`
  - Observar sin comentario → 400 `Indica qué debe corregir el estudiante`
- **Validaciones:** el comentario es obligatorio; el estudiante ve las observaciones en su expediente; coordinación puede intervenir como excepción administrativa
- **Estado:** `PLANEADO` (el estado existe en backend; falta la acción del tutor en pantalla y el registro de observaciones)

### 4. Validación de prerequisitos para propuesta
- **Actor:** Sistema (backend al crear tesis)
- **Flujo principal:**
  1. Antes de guardar tesis en `propuesta`, valida que el estudiante cumpla prerequisitos:
     - Estar inscrito en el período académico actual
     - No tener más de X tesis simultáneas (límite de carga)
     - La línea de investigación tenga cupo disponible (si aplica)
     - El tutor principal tenga carga horaria disponible
- **Validaciones:** si falla alguna validación → 422 `No cumple prerequisitos para presentar propuesta`, detallando cuál requisito no cumplió
- **Estado:** `PLANEADO` (pending implementación en thesis.service.ts)

---