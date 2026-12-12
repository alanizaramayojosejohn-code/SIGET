## Módulo: Defensas / Sustentaciones

> **Actualizado por `specs/014-avances-y-documentos.md`.** La defensa solo se programa cuando el
> **documento del proyecto** fue aprobado por el jurado. Ya no basta con que la tesis esté «en
> revisión».

### 1. Crear sustentación
- **Actor:** Coordinación, administrador
- **Precondiciones:** Documento `proyecto` en `aprobado_jurado` (tesis en `sustentacion`), jurado
  completo (presidente, secretario y vocal), fecha futura
- **Flujo principal:**
  1. POST `/defenses` con `thesisId`, `date`, `time`, `room`, `juryMembers` (lista de IDs de jurados)
  2. Valida que el proyecto esté aprobado por el jurado y que la tesis esté en `sustentacion`
  3. Valida que la fecha sea posterior a la fecha actual
  4. Valida disponibilidad de jurado (no haya conflictos de agenda)
  5. Crea registro de defensa y asigna estado `programada`
  6. Retorna defensa creada con código y detalles
- **Flujos alternativos:**
  - Proyecto no aprobado por el jurado → 409 `El proyecto debe estar aprobado por el jurado para programar la defensa`
  - Tesis no está en estado permitivo → 409 `Tesis no está en fase de defensa`
  - Fecha en el pasado → 400 `Fecha debe ser futura`
  - Jurado incompleto (mínimo 3) → 400 `Jurado incompleto, mínimo 3 jurados requeridos`
  - Conflicto de agenda de jurado → 409 `Algún jurado tiene conflicto de agenda en esa fecha/hora`
- **Validaciones:** thesisId debe existir y estar en estado correcto, date/time obligatorios, room obligatorio, juradoMust ser lista no vacía, máximo 7 jurados, al menos 3 deben ser jurados definitivos
- **Estado:** `COMPLETO` (POST `/defenses` con el jurado designado en la tesis, conflicto de agenda,
  fecha futura obligatoria y proyecto `aprobado_jurado` como precondición)

### 2. Listar defensas
- **Actor:** Cualquier rol con permisos
- **Flujo principal:**
  1. GET `/defense` con filtros opcionales: `state`, `dateFrom`, `dateTo`, `thesisId`, `juryMember`
  2. Paginación automática (limit/offset)
  3. Retorna lista de defensas con estado, tesis asociada, fecha, jurado principal
- **Flujos alternativos:**
  - Filtros inválidos → 400 `Filtros inválidos`
- **Validaciones:** fechas deben ser formato ISO, si se proveen `dateFrom` y `dateTo` esta última debe ser ≥ que la primera
- **Estado:** `COMPLETO` (filtros por estado, tesis, jurado, rango de fechas y acta; paginación; la vista permite buscar, filtrar por rango y por jurado)

### 3. Reprogramar defensa
- **Actor:** Coordinación
- **Precondiciones:** Defensa en estado `programada` o `hold`, coordinación autorizada
- **Flujo principal:**
  1. PATCH `/defense/:id` con nueva `date` y/o `time`
  2. Valida disponibilidad de sala y jurado para la nueva fecha
  3. Valida que la defensa no haya sido cancelada ya
  4. Actualiza fecha y hora, notifica a todos los participantes por sistema
  5. Retorna defensa actualizada
- **Flujos alternativos:**
  - Defensa en estado `sustentada` o `cancelada` → 409 `No se puede reprogramar una defensa finalizada`
  - Nueva fecha en el pasado → 400 `Fecha debe ser posterior a la fecha actual`
  - Sala o jurado no disponibles en nueva fecha → 409 `Sala o jurado no disponibles`
- **Validaciones:** nueva fecha debe ser posterior a la fecha actual, no puede ser la misma fecha y hora exacta si ya hay inscripciones, máximo 2 reprogramaciones por defensa
- **Estado:** `COMPLETO` (PATCH `/defenses/:id`, máximo 2 reprogramaciones, validación de choque de jurado y notificación a los participantes)

### 4. Cancelar defensa
- **Actor:** Coordinación
- **Precondiciones:** Defensa en estado `programada` o `hold`
- **Flujo principal:**
  1. PATCH `/defense/:id/hold` → pone en `hold` (pausa)
  2. O PATCH `/defense/:id/close` → cancela definitivamente
  3. Actualiza estado a `hold` o `cancelled`
  4. Notifica a todos los participantes
  5. Si se cancela, libera jurados y sala para otros usos
- **Flujos alternativos:**
  - Defensa ya cancelada o sustentada → 409 `No se puede cancelar una defensa finalizada`
- **Validaciones:** solo coordinación puede cancelar, no si ya hay acta cerrada associated
- **Estado:** `COMPLETO` (DELETE `/defenses/:id` cancela y libera la tesis; POST `/defenses/:id/hold` da la defensa por realizada; ambos notifican)

### 5. Dar nota a defensa
- **Actor:** Jurado
- **Precondiciones:** Jurado asignado a la defensa, defensa en estado `programada` o `sustentación en curso`
- **Flujo principal:**
  1. PUT `/defense/:id/score` con `note` (0-100) y `observations` (texto opcional)
  2. Guarda nota individual del jurado para esa defensa
  3. Calcula nota preliminar (promedio de jurados participantes)
  4. Si todas las notas fueron ingresadas, marca que "todas las notas completadas"
  5. Retorna defensa con nota actualizada
- **Flujos alternativos:**
  - Jurado no asignado a esta defensa → 403 `No tiene permiso para calificar esta defensa`
  - Nota fuera de rango (0-100) → 400 `Nota debe estar entre 0 y 100`
  - Defensa en estado `sustentada` o `cancelada` → 409 `No se pueden agregar notas a defensa finalizada`
- **Validaciones:** nota numérica decimal o entero en rango 0-100, observaciones máximo 500 caracteres, cada jurado solo puede ingresar una nota por defensa
- **Estado:** `COMPLETO` (PUT `/defenses/:id/score` con nota 0–20 —escala vigesimal del sistema— y observaciones; integrado en la vista de Actas del jurado)

### 6. Cerrar acta de sustentación
- **Actor:** Coordinación
- **Precondiciones:** Todas las notas del jurado fueron ingresadas, defensa en estado `sustentación en curso`
- **Flujo principal:**
  1. PATCH `/defense/:id/close` → cierra la acta definitivamente
  2. Fija nota final (promedio ponderado de todas las notas del jurado)
  3. Genera y asocia acta PDF a la defensa
  4. Actualiza estado de tesis a `sustentada` o `archivada` según resultado
  5. Dispara notificaciones automáticas a estudiante y asesor con enlace a acta
  6. Retorna defensa cerrada con nota final y enlace a acta
- **Flujos alternativos:**
  - No todas las notas fueron ingresadas → 409 `Primero debe ingresar la nota de todos los jurados`
  - Defensa ya cerrada → 409 `La acta ya fue cerrada previamente`
  - Tesis ya en estado `sustentada` → 409 `Tesis ya tiene acta de sustentación registrada`
- **Validaciones:** todas las notas del jurado deben estar en el sistema (count = total jurados), coordinación autorizada, tesis en estado `sustentacion` (proyecto previamente aprobado por el jurado) para poder cerrar
- **Estado:** `COMPLETO` (POST `/defenses/:id/close`: promedio, resultado de la tesis, acta imprimible/PDF desde el navegador y notificaciones)

---