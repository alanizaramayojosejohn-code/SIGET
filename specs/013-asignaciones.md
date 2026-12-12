## Módulo: Asignaciones (Tutores y Coordinadores)

> **Actualizado por `specs/014-avances-y-documentos.md`.** Las «entregas» de este módulo son las
> **entregas programadas** del tutor. Conviven con los **avances libres** que el estudiante sube en
> cualquier momento (sección 6), se visualizan dentro de la app (sección 7) y admiten
> **observaciones ancladas** al documento (sección 8). El flujo de aprobación por etapas (perfil y
> proyecto) está en la spec 014.

### 1. Asignar tutor principal a tesis
- **Actor:** Coordinación
- **Precondiciones:** Tesis en estado que permita asignaciones (generalmente `propuesta` o `tema_aprobado`), coordinación con permisos
- **Flujo principal:**
  1. PATCH `/theses/:id` con cuerpo: `{ tutorPrincipalId: "uuid-del-docente" }`
  2. Valida que el docente exista y tenga rol de `teacher` o `professor` en sistema
  3. Verifica que el docente no tenga carga horaria máxima alcanzada (si aplica validación de carga)
  4. Asigna al tutor principal y actualiza la tesis
  5. Retorna tesis con tutor principal asignado y datos del docente (nombre, cargo, email, área)
  6. Notifica al nuevo tutor principal por sistema
- **Flujos alternativos:**
  - Tesis en estado `sustentada` o `archivada` → 409 `No se puede cambiar tutor a tesis finalizada`
  - Docente no encontrado → 404 `Docente no encontrado en el sistema`
  - Docente sin disponibilidad o carga máxima → 400 `El docente no tiene disponibilidad de carga horaria`
  - Usuario sin permisos → 403 `No tiene permisos de coordinación`
  - Intento de asignar tutor a tesis ya con tutor principal → 409 `La tesis ya tiene un tutor principal asignado` (puede ser remplazado o no dependiendo diseño)
- **Validaciones:** `tutorPrincipalId` debe ser usuario activo, no puede ser el propio estudiante, tutor debe ser docente del sistema (no externos sin cuenta), solo uno por tesis (el principal), máximo 1 cambio por período si diseño lo requiere
- **Estado:** `PLANEADO` (pending; backend service existe pero falta pantalla en frontend y integración en vistas estudiante/asesor)

### 2. Agregar coasesor o metodólogo a tesis
- **Actor:** Coordinación
- **Precondiciones:** Tesis con tutor principal asignado, coordinación con permisos
- **Flujo principal:**
  1. PATCH `/theses/:id/tutors` con cuerpo: `{ tutorId: "uuid", rol: "coasesor|metodologo|asesor-externo" }`
  2. Valida que el tutorId exista y sea docente activo
  3. Asigna el rol especificado y agrega a la relación de tutores de la tesis
  4. Retorna tesis con lista actualizada de todos los tutores y sus roles
  5. Valida límite máximo de tutores por tesis (generalmente 3 o 4 total incluyendo principal)
- **Flujos alternativos:**
  - Tesis sin tutor principal previo → 409 `Debe asignar un tutor principal antes de agregar coasesor o metodólogo`
  - Límite de tutores excedido → 400 `Máximo de tutores por tesis alcanzado (máx. 4 total)`
  - Rol inválido → 400 `Rol debe ser: coasesor, metodologo o asesor-externo`
  - Usuario sin permisos → 403 `No tiene permisos`
  - Tesis finalizada → 409 `No se pueden modificar tutores de tesis finalizada`
- **Validaciones:** rol en lista `['coasesor', 'metodologo', 'asesor-externo']`, máximo 4 tutores total por tesis (principal + 3 adicionales), tutor no puede ser estudiante, cada rol tiene permisos diferentes en el flujo
- **Estado:** `PLANEADO` (sin implementar en frontend ni pantalla de gestión de tutores)

### 3. Quitar o cambiar rol de tutor en tesis
- **Actor:** Asesor principal, coordinación
- **Precondiciones:** Tesis con tutores asignados, rol con permisos
- **Flujo principal:**
  1. PATCH `/theses/:id/tutors/:tutorId` con cuerpo: `{ nuevoRol?: "coasesor|metodologo|asesor-externo|principal", accion: "quitar|cambiar" }`
     - O usando endpoint específico: DELETE o PATCH con acción definida
  2. Valida que quien remueve/change tenga permisos (asesor principal o coordinación)
  3. Si `accion: quitar`: remueve el tutor de la relación, verifica quómin mínimo (mantener tutor principal siempre)
  4. Si `accion: cambiar`: cambia el rol del tutor a la nuevoRol especificado
  5. Retorna tesis con lista actualizada de tutores y roles
- **Flujos alternativos:**
  - Intento de quitar el último tutor principal → 409 `No se puede quitar el tutor principal: es obligatorio para la tesis`
  - Quedaría menos de 1 tutor total → 409 `No se puede: quedaría sin tutores asignados`
  - Tesis finalizada → 409 `No se pueden modificar tutores de tesis finalizada`
  - Usuario sin permisos → 403 `No tiene permisos`
  - Rol destino inválido → 400 `Rol destino inválido`
- **Validaciones:** tutores obligatorios mínimo 1 (el principal), quómin de mantener tutor principal siempre, roles válidos, no se puede remover al último tutor que tiene notas o actas asociadas
- **Estado:** `PLANEADO` (pending; backend endpoints partially exist pero sin vista frontend)

### 4. Obtener tutores de un estudiante (lista `/theses/mine`)
- **Actor:** Estudiante, docente, coordinación, jurado (con permisos)
- **Precondiciones:** Usuario autenticado, ver según rol
- **Flujo principal:**
  1. GET `/theses/mine` → retorna las tesis del usuario logueado junto con sus tutores completos
  2. Para cada tesis: muestra tutor principal, coasesores, metodólogos, sus cargos, áreas, emails y teléfono si aplica
  3. Incluye información de contacto y datos académicos de cada tutor
- **Flujos alternativos:**
  - Usuario no es estudiante → 403 `No tiene permisos para ver tesis y tutores estudiantiles`
  - Estudiante sin tesis asignadas → 200 `[]` con mensaje "No tiene tesis asignadas"
- **Validaciones:** información mostrada según rol del consultante (estudiante ve sus tutores, docente ve tusis de sus alumnos, coordinación ve todas, jurado ver limitado)
- **Estado:** `PARCIAL` (backend endpoint GET `/theses/mine` existe pero store/frontend deduce tutores incompletos, falta integrar service y mostrar datos completos de cada tutor)

### 5. Validación de tutor disponible
- **Actor:** Sistema (backend al asignar tutores)
- **Flujo principal:**
  1. Antes de asignar tutor (principal o co), valida que el docente tenga disponibilidad:
     - Carga horaria actual < límite máximo por período
     - No tenga un número máximo de tesis simultáneas
     - No haya conflictos de horario (si el sistema tiene horas de clase programadas)
- **Validaciones:** si no tiene disponibilidad → 422 `El docente no tiene disponibilidad para asignar más tesis`, detallando la causa
- **Estado:** `PLANEADO` (pending validación en thesis.service.ts o assignments.service.ts)

### 6. Subir un avance libre (sin entrega programada)
- **Actor:** Estudiante
- **Precondiciones:** Tesis con tema aprobado; documento de etapa (`perfil` o `proyecto`) en `en_desarrollo`, `observado_tutor` o `rechazado_jurado`
- **Flujo principal:**
  1. POST `/theses/:id/documents/:tipo/advances` (multipart) con el archivo PDF/DOCX y un comentario opcional
  2. El sistema valida formato, tamaño y estado del documento
  3. Guarda el original y genera la versión PDF de visualización (`archivoRender`)
  4. Crea el avance con la versión `n + 1` y `origen = libre`
  5. Notifica al tutor y lo muestra en su bandeja de revisión
- **Flujos alternativos:**
  - Documento en revisión del tutor o del jurado → 409 `El documento está en revisión; espera el dictamen`
  - Formato no permitido → 400 `Solo se aceptan PDF o Word (.docx)`
  - Archivo mayor a 50 MB → 413 `El archivo supera el máximo permitido`
  - Falla la conversión de Word → se conserva el original, se marca `renderPendiente` y se ofrece descarga
- **Validaciones:** un archivo por avance, PDF/DOCX, máximo 50 MB, comentario máximo 1000 caracteres
- **Estado:** `PLANEADO` (hoy toda subida exige una tarea/entrega programada)

### 7. Visualizar un avance dentro de la aplicación
- **Actor:** Estudiante, tutor, jurado y administrador con acceso a la tesis
- **Precondiciones:** El avance existe y el usuario tiene acceso a la tesis
- **Flujo principal:**
  1. El usuario abre `/documentos/:avanceId`
  2. PDF: visor de páginas con zoom, búsqueda, navegación y pantalla completa
  3. Word: se muestra el PDF convertido; si no hay conversión, se avisa y se ofrece descarga
  4. Barra lateral con las observaciones del avance y botón para crear una nueva
  5. Descarga del original disponible en todo momento
- **Flujos alternativos:**
  - Archivo no disponible → 404 `El archivo ya no está disponible`
  - Navegador sin soporte de PDF → se ofrece descarga
  - Sin permiso → 403 `No tienes acceso a este documento`
- **Validaciones:** descarga autenticada, acceso limitado a la tesis, URLs no indexables
- **Estado:** `PLANEADO` (hoy los archivos se abren en pestaña nueva o se descargan)

### 8. Observaciones ancladas mientras se explora el documento
- **Actor:** Tutor o jurado
- **Precondiciones:** El avance está abierto en el visor y el actor tiene permiso de revisión
- **Flujo principal:**
  1. El revisor selecciona texto o hace clic en una zona de la página
  2. El sistema abre el cuadro de observación con página, coordenadas y texto seleccionado
  3. El revisor escribe el detalle y guarda la observación anclada
  4. También puede crear una observación general sin anclaje
  5. El estudiante ve el resaltado en el visor y la observación en la lista lateral
  6. Estudiante y revisor pueden responder, resolver o descartar; las bloqueantes impiden aprobar
- **Flujos alternativos:**
  - Selección vacía → se guarda como observación general
  - Documento sin PDF de visualización → solo observaciones generales
  - Observación duplicada en la misma selección → 409 `Ya existe una observación en esa selección`
- **Validaciones:** detalle 3–1000 caracteres, página válida, coordenadas normalizadas 0–1, máximo 100 observaciones por avance
- **Estado:** `PLANEADO` (hoy las observaciones son texto general asociado a una revisión)

---