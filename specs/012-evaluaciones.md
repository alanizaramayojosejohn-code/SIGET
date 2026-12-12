## Módulo: Dictámenes y Evaluaciones del Jurado

> **Actualizado por `specs/014-avances-y-documentos.md`.** Se distinguen dos momentos:
> **(a)** el dictamen de **aprobación de etapa** (perfil o proyecto), que es un voto
> `aprobado`/`rechazado` sobre el documento enviado por el administrador, y
> **(b)** la **evaluación de la defensa** con rúbrica y nota. Las secciones 1–5 de esta spec
> describen el modelo de evaluación; el dictamen de etapa se detalla en la sección 6.

### 1. Obtener dictámenes de una tesis (todo el jurado)
- **Actor:** Admin (ver todas), Asesor (ver las de sus tesis), Estudiante (ver las asignadas)
- **Precondiciones:** Token JWT válido, rol con permisos según contexto
- **Flujo principal:**
  1. GET `/theses/:id/evaluations` → retorna lista completa de todos los dictámenes evaluaciones asociadas a una tesis
  2. Incluye para cada dictamen: jurado que evaluó, notas por criterio de rúbrica, observaciones generales, fecha de evaluación, veredicto si existe
  3. Paginación opcional si hay muchos dictámenes
  4. Retorna array de objetos de evaluación con datos completos
- **Flujos alternativos:**
  - Tesis no encontrada → 404 `Tesis no encontrada`
  - Usuario sin permisos para ver evaluaciones de esta tesis → 403 `No tiene permisos para ver las evaluaciones de esta tesis`
  - Tesis sin evaluaciones registradas → 200 `[]` (lista vacía) con mensaje "Aún no hay dictámenes registrados"
- **Validaciones:** tesis debe existir, usuario debe tener mínimo nivel de rol permitido (estudiante solo ve las suyas, asesor las de sus tesis, admin todas), formato de respuesta consistente
- **Estado:** `PARCIAL` (endpoint existe en backend `GET /theses/:id/evaluations` pero solo se usa en panel del administrador; estudiante y asesor no ven estos dictámenes en sus vistas, falta integrar en stores/views)

### 2. Registrar nuevo dictamen/evaluación
- **Actor:** Jurado, Asesor
- **Precondiciones:** Jurado asignado a la tesis, tesis en estado que permita evaluaciones (generalmente `en_revision` o `sustentacion`)
- **Flujo principal:**
  1. POST `/theses/:id/evaluation` con cuerpo: `{ rúbrica: [{criterio, nota, peso}], observaciones: texto, veredicto?: "aprobado|no_aprobado|condicional" }`
  2. Valida que el jurado esté asignado a esta tesis
  3. Guarda la evaluación vinculada a tesis y jurado
  4. Calcula nota preliminar suma de (nota × peso) de todos los criterios
  5. Si es la primera evaluación, la registra; si ya existe, actualiza o retorna error "ya evaluada" dependiendo diseño
  6. Retorna evaluación registrada con ID y nota calculada
  7. Dispara verificación si ya llegaron todas las evaluaciones (para cerrar o dar veredicto)
- **Flujos alternativos:**
  - Jurado no asignado a esta tesis → 403 `No tiene permiso para evaluar esta tesis`
  - Tesis en estado que no permite evaluaciones → 409 `No se pueden ingresar evaluaciones en este estado`
  - Rúbrica vacía o incompleta → 400 `Rúbrica obligatoria con al menos un criterio`
  - Nota fuera de rango → 400 `Notas deben estar en rango 0-100`
  - Usuario ya ha evaluado esta misma tesis → 409 `Ya ha registrado su evaluación para esta tesis` (evitar duplicados)
- **Validaciones:** rúbrica obligatoria con criterios y notas, peso total de criterios debe ser 100 o validarse suma, observaciones máximo 500 caracteres, veredicto opcional pero si se provee debe ser valor válido, máximo un dictamen por jurado por tesis
- **Estado:** `PLANEADO` (aunque service/backend puede tener endpoints, falta integrar en vistas estudiante/asesor y no hay consistencia con rúbrica fija en `stores/jurado.ts:97`)

### 3. Dar veredicto final de evaluación
- **Actor:** Coordinación, jurado principal
- **Precondiciones:** Todas las evaluaciones del jurado han sido ingresadas para la tesis
- **Flujo principal:**
  1. POST `/theses/:id/evaluation/verdict` con cuerpo: `{ veredicto: "aprobado|no_aprobado|condicional", observacionesFinales: texto }`
  2. Sistema valida que todas las notas del jurado estén ingresadas
  3. Calcula nota final promedio ponderado
  4. Actualiza estado de la tesis según el veredicto:
     - `aprobado` → transita a `sustentacion` (o continúa flujo)
     - `no_aprobado` → transita a `archivada` o requiere reescritura
     - `condicional` → requiere correcciones, transita a `observada` o `propuesta`
  5. Dispara notificaciones automáticas al estudiante y asesor con veredicto
  6. Retorna veredicto registrado y nuevo estado de tesis
- **Flujos alternativos:**
  - No todas las notas fueron ingresadas → 409 `Primero debe ingresar la nota de todos los jurados antes de dar veredicto`
  - Tesis ya tiene veredicto → 409 `Esta tesis ya tiene un veredicto dictaminado`
  - Usuario sin permisos → 403 `No tiene permisos para dar veredicto`
- **Validaciones:** veredicto obligatorio en lista `['aprobado', 'no_aprobado', 'condicional']`, observacionesFinales opcional máximo 1000 caracteres, todas las evaluaciones del jurado deben tener nota completada, transición de estado según tabla de flujos de tesis
- **Estado:** `PLANEADO` (pending; servicio de veredicto pendiente en backend y ninguna vista lo usa)

### 4. Rúbrica de evaluación (consultar)
- **Actor:** Cualquier rol con permisos
- **Flujo principal:**
  1. GET `/rubric` → retorna la rúbrica completa de criterios y pesos para la evaluación de tesis
  2. Incluye: lista de criterios, peso de cada criterio (porcentaje o valor numérico), rango de notas (0-100), descripciones de cada criterio, veredictos posibles
  3. La rúbrica puede variar por período académico (catálogo) o ser fija por sistema
  4. Retorna objeto con `criteria[]`, `verdicts[]`, `scale` (0-100)
- **Flujos alternativos:**
  - Periodo académico inválido → 400 `Período no encontrado`
- **Validaciones:** criterios y pesos deben sumar 100% (o validarse según diseño), veredictos en lista permitida
- **Estado:** `PARCIAL` (rúbrica fija en frontend `stores/jurado.ts:97`, riesgo de desincronización si cambia en backend; endpoint GET `/rubric` existe pero no se usa de forma consistente en todas las pantallas)

### 5. Observaciones en evaluación
- **Actor:** Jurado, Asesor
- **Flujo principal:**
  1. PATCH `/theses/:id/evaluation/observations` con cuerpo: `{ observaciones: texto }`
  2. Asocia observaciones al registro de evaluación de la tesis
  3. Notifica a interesados (estudiante, asesor) sobre nuevas observaciones
  4. Retorna registro actualizado
- **Flujos alternativos:**
  - Tesis no encontrada → 404
  - Usuario sin permisos → 403
  - Tesis en estado que no permite observaciones → 409
- **Validaciones:** texto obligatorio, máximo 1000 caracteres, vinculado a tesis y usuario que escribe
- **Estado:** `PLANEADO` (endpoint pending; servicio existe parcialmente pero falta integración en flujos)

### 6. Dictamen de aprobación de etapa (perfil / proyecto)
- **Actor:** Jurado (presidente, secretario y vocal)
- **Precondiciones:** Documento de etapa en `en_revision_jurado`; el actor es miembro del jurado de
  la tesis; el documento fue enviado por el administrador con la aprobación previa del tutor
- **Flujo principal:**
  1. GET `/theses/:id/documents/:tipo` → el jurado ve la versión aprobada y sus observaciones
  2. El jurado explora el documento en el visor y agrega observaciones generales o ancladas
  3. POST `/theses/:id/documents/:tipo/jury-decision` con `{ decision: "aprobado" | "rechazado", comment }`
  4. Cada jurado emite un voto por versión; el rechazo exige al menos una observación
  5. Con los tres votos, el sistema calcula el resultado por mayoría (2 de 3)
  6. **Aprobado:** `aprobado_jurado`; si era perfil, se crea el documento `proyecto`; si era
     proyecto, la tesis pasa a `sustentacion`
  7. **Rechazado:** `rechazado_jurado`; se notifica al estudiante y al tutor y se reanuda el ciclo
- **Flujos alternativos:**
  - Voto duplicado → 409 `Ya emitiste tu dictamen para esta versión`
  - Actor no es jurado de la tesis → 403 `No tienes permiso para dictaminar este documento`
  - Documento no está en revisión del jurado → 409 `El documento no está listo para dictamen`
  - Rechazo sin comentario/observación → 400 `Indica qué debe corregirse`
- **Validaciones:** un voto por jurado y versión; el resultado solo se calcula con los tres votos;
  la versión dictaminada es la enviada por el administrador y no cambia
- **Estado:** `PLANEADO` (hoy el jurado evalúa el informe final con rúbrica y nota, no aprueba
  etapas)

---