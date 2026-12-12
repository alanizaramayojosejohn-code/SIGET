## Módulo: Avances, Perfil y Documento del Proyecto

> **Spec maestra del flujo académico.** Define el ciclo completo desde el registro del estudiante
> hasta la programación de la defensa. Las specs `002`, `003`, `009`, `011`, `012`, `013` y `007`
> se alinean a este documento; si hay contradicción, prevalece esta spec.
>
> **Cambio de modelo respecto al flujo anterior:** una tesis ya no se limita a «entregas programadas
> + un informe final». Ahora hay **dos documentos de etapa** (`perfil` y `proyecto`), cada uno con
> **avances libres o programados**, **visualización dentro de la app** (PDF y Word) y
> **observaciones ancladas al documento**. El tutor aprueba cada etapa; el administrador la envía
> al jurado; el jurado la aprueba o la rechaza. Solo con el proyecto aprobado por el jurado se
> programa la defensa.

---

### Glosario

| Término | Significado |
|---|---|
| **Tema** | Título y datos iniciales del proyecto que registra el estudiante. |
| **Perfil** | Documento de perfil del proyecto (protocolo/perfil de investigación). Primera etapa documental. |
| **Proyecto** | Documento completo del proyecto/tesis. Segunda etapa documental; sustituye al antiguo «informe final». |
| **Avance** | Una versión concreta de un documento de etapa. Puede ser **programado** (ligado a una entrega del tutor) o **libre** (subida espontánea del estudiante). |
| **Observación** | Comentario del tutor o del jurado sobre un avance. Puede ser **general** (todo el documento) o **anclada** (una página/zona/texto concreto). |
| **Dictamen** | Decisión formal (`aprobado` / `observado` / `rechazado`) del tutor o del jurado sobre un documento o avance. |
| **Tribunal / Jurado** | Presidente, secretario y vocal designados por el administrador. Revisan perfil y proyecto, y evalúan la defensa. |

---

### Actores y responsabilidades

| Actor | Responsabilidad en el flujo |
|---|---|
| **Administrador / Coordinación** | Registra al estudiante, asigna tutor, designa jurado, envía cada documento aprobado por el tutor al jurado, programa la defensa y puede intervenir en cualquier etapa. |
| **Estudiante** | Registra el tema, sube avances (programados o libres), corrige observaciones, solicita la revisión del tutor y consulta dictámenes. |
| **Tutor (asesor / coasesor / metodólogo)** | Crea entregas programadas, revisa avances, agrega observaciones mientras explora el documento, aprueba u observa cada etapa. No envía al jurado. |
| **Jurado** | Revisa el perfil y el proyecto enviados por el administrador, agrega observaciones y emite dictamen de aprobación o rechazo. |

---

### Flujo de extremo a extremo

```
1. Administrador registra al estudiante
        │
        ▼
2. Estudiante registra su TEMA
        │
        ▼
3. Tutor aprueba el tema ──(observa)──► Estudiante corrige y reenvía
        │ aprobado
        ▼
4. ETAPA PERFIL: el estudiante sube avances
   ├── Entregas programadas por el tutor (con fecha límite)
   └── Avances libres (en cualquier momento)
        │  cada avance se visualiza en la app (PDF/Word)
        │  el tutor agrega observaciones ancladas mientras lo explora
        ▼
5. Estudiante solicita revisión del perfil
        │
        ▼
6. Tutor aprueba el perfil ──(observa)──► Estudiante corrige y reenvía
        │ aprobado
        ▼
7. Administrador envía el perfil al jurado
        │
        ▼
8. Jurado dictamina el perfil ──(rechaza)──► vuelve a la etapa perfil con observaciones
        │ aprueba
        ▼
9. ETAPA PROYECTO: mismo ciclo de avances, observaciones y aprobación del tutor
        │
        ▼
10. Administrador envía el proyecto al jurado
        │
        ▼
11. Jurado dictamina el proyecto ──(rechaza)──► vuelve a la etapa proyecto
        │ aprueba
        ▼
12. Administrador programa la defensa
        │
        ▼
13. Jurado evalúa la defensa y se cierra el acta
        │
        ▼
14. Tesis aprobada / desaprobada / archivada
```

---

### Modelo funcional de datos

```
Tesis (expediente del estudiante)
  ├── Tema (título, línea, modalidad, período)
  ├── Tutores (asesor, coasesor, metodólogo)
  ├── Jurado (presidente, secretario, vocal)
  ├── DocumentoPerfil      ── 1 por tesis
  │     ├── Avance (v1, v2, v3…)
  │     │     ├── archivoOriginal (PDF o DOCX)
  │     │     ├── archivoRender (PDF para visualización)
  │     │     └── Observaciones (generales y ancladas)
  │     └── Dictámenes (tutor y jurado)
  ├── DocumentoProyecto    ── 1 por tesis
  │     └── (misma estructura que el perfil)
  ├── Entregas programadas (Assignment/Task)
  └── Defensa
```

**Reglas del modelo:**

- Cada documento de etapa tiene **un historial lineal de avances**; cada subida crea la versión
  `n + 1` del documento, sin importar si fue programada o libre.
- Una **entrega programada** es un `Assignment` del tutor con fecha límite y uno o más estudiantes.
  Al subir contra ella se crea un `Avance` con `origen = programada` y `taskId`. El estado de la
  tarea refleja la revisión de ese avance (`pendiente`, `entregado`, `observado`, `aprobado`).
- Un **avance libre** no tiene tarea ni fecha límite; se crea con `origen = libre`. No bloquea ni
  reemplaza a las entregas programadas.
- Las observaciones están **siempre ligadas a una versión** (`avanceId`). Al subir una versión nueva
  no se cierran automáticamente: el tutor las resuelve, las descarta o las marca como atendidas.
- El **dictamen de etapa** (tutor o jurado) se emite sobre el documento, pero referencia la versión
  concreta revisada.

---

### Estados

#### Estados del documento de etapa (`DocumentoTesis.estado`)

| Estado | Quién lo provoca | Puede subir avances | Descripción |
|---|---|---|---|
| `en_desarrollo` | Sistema al aprobar el tema (perfil) o el perfil (proyecto) | Sí | El estudiante trabaja y sube avances. |
| `en_revision_tutor` | Estudiante al solicitar revisión | No | El tutor revisa la última versión. |
| `observado_tutor` | Tutor al observar | Sí | El estudiante corrige y vuelve a subir. |
| `aprobado_tutor` | Tutor al aprobar | No | Esperando que el administrador lo envíe al jurado. |
| `en_revision_jurado` | Administrador al enviar | No | El jurado revisa la versión aprobada. |
| `aprobado_jurado` | Jurado al aprobar | No | Etapa cerrada; se habilita la siguiente. |
| `rechazado_jurado` | Jurado al rechazar | Sí | Vuelve a desarrollo con las observaciones del jurado. |

#### Estado global de la tesis (`Tesis.estado`)

Se conserva el estado global para listados y filtros, pero **la fuente de verdad de la etapa es el
documento**. Correspondencia:

| Estado de tesis | Documento activo | Situación |
|---|---|---|
| `propuesta` | — | Tema registrado, esperando al tutor. |
| `observada` | — | Tema observado por el tutor (sin documento aún). |
| `tema_aprobado` | — | Tema aprobado; se crea el documento `perfil`. |
| `en_desarrollo` | `perfil` | Avances del perfil. |
| `en_revision` | `perfil` | Perfil en revisión del tutor. |
| `jurado` | `perfil` | Perfil enviado al jurado. |
| `en_desarrollo` | `proyecto` | Perfil aprobado; avances del proyecto. |
| `en_revision` | `proyecto` | Proyecto en revisión del tutor. |
| `jurado` | `proyecto` | Proyecto enviado al jurado. |
| `sustentacion` | — | Proyecto aprobado por el jurado; defensa programada o por programar. |
| `aprobada` | — | Defensa aprobada. |
| `desaprobada` | — | Defensa desaprobada. |
| `archivada` | — | Expediente cerrado. |

> Para evitar ambigüedad, la API expone `fase` (`perfil` | `proyecto` | `defensa`) y
> `documento.estado` además de `estado`.

---

### 1. Registrar el tema del proyecto

- **Actor:** Estudiante
- **Precondiciones:** Estudiante registrado y activo (`specs/006-estudiantes.md`), con al menos un
  tutor asignado (asesor principal). No debe tener otra tesis activa.
- **Flujo principal:**
  1. El estudiante completa `POST /theses` con título, línea de investigación, modalidad, período y
     una descripción breve del tema.
  2. El sistema valida catálogos, tutor activo y unicidad.
  3. La tesis se crea en estado `propuesta` y se notifica al tutor.
- **Flujos alternativos:**
  - Estudiante ya tiene tesis activa → 409 `Ya tienes un expediente activo`.
  - Tutor no asignado → 409 `Necesitas un tutor asignado antes de registrar el tema`.
  - Datos inválidos → 400 con el detalle del campo.
- **Validaciones:** título 5–200 caracteres; línea y modalidad de catálogo activo; período abierto;
  descripción máximo 2000 caracteres.
- **Estado:** `PARCIAL` (el backend crea tesis; falta formulario de registro del tema para el
  estudiante y la validación de tutor previo).

### 2. Aprobar u observar el tema (tutor)

- **Actor:** Tutor asesor de la tesis
- **Precondiciones:** Tesis en `propuesta`; el actor es el asesor principal.
- **Flujo principal:**
  1. El tutor revisa el tema y elige `aprobar` u `observar`.
  2. **Aprobar:** la tesis pasa a `tema_aprobado` y el sistema crea el `DocumentoPerfil` en
     `en_desarrollo`.
  3. **Observar:** exige un comentario; la tesis pasa a `observada` y se notifica al estudiante.
  4. Todo cambio queda en auditoría e historial.
- **Flujos alternativos:**
  - Tesis no está en `propuesta` → 409 `El tema ya fue dictaminado`.
  - Actor no es el asesor → 403 `Solo el asesor principal puede dictaminar el tema`.
  - Observar sin comentario → 400 `Indica qué debe corregir el estudiante`.
- **Validaciones:** una sola aprobación por tema; el estudiante puede reenviar tras corregir.
- **Estado:** `PARCIAL` (existe el cambio de estado y el asesor principal puede aprobar el tema;
  falta la acción guiada de «observar con comentario» y la notificación al estudiante).

### 3. Crear una entrega programada (tutor)

- **Actor:** Tutor
- **Precondiciones:** Tesis con tema aprobado; el tutor es asesor/coasesor de la tesis.
- **Flujo principal:**
  1. El tutor crea una entrega con título, indicaciones, fecha límite y estudiantes destinatarios.
  2. Puede adjuntar material de ayuda (PDF, DOCX, PPTX, XLSX, ZIP, imágenes).
  3. El sistema crea una tarea `pendiente` por cada estudiante y notifica.
  4. El estudiante sube el avance contra la tarea; se crea un `Avance` con `origen = programada`.
  5. El tutor revisa, observa o aprueba ese avance.
- **Flujos alternativos:**
  - Fecha límite en el pasado → 400 `La fecha límite debe ser futura`.
  - Estudiante sin tesis/tema aprobado → 409 `El estudiante aún no inicia la etapa documental`.
  - Subida después de la fecha → se permite, marcada como `tarde`.
- **Validaciones:** título 3–200 caracteres; al menos un destinatario; máximo de materiales vigente.
- **Estado:** `COMPLETO` (backend y frontend de entregas programadas ya existen; falta integrarlas
  al modelo de documentos y al visor).

### 4. Subir un avance libre (estudiante)

- **Actor:** Estudiante
- **Precondiciones:** Documento de etapa en `en_desarrollo`, `observado_tutor` o `rechazado_jurado`;
  la tesis pertenece al estudiante.
- **Flujo principal:**
  1. El estudiante elige la etapa activa (`perfil` o `proyecto`) y sube **un archivo** PDF o DOCX.
  2. Puede añadir un comentario breve («qué cambió», «avance de la sección 2»).
  3. El sistema valida formato y tamaño, guarda el original y genera una versión PDF de
     visualización (`archivoRender`).
  4. Se crea el `Avance` con la versión `n + 1`, `origen = libre`.
  5. Se notifica al tutor y el avance aparece en su bandeja.
- **Flujos alternativos:**
  - Documento en revisión del tutor o del jurado → 409 `El documento está en revisión; espera el
    dictamen antes de subir otra versión`.
  - Formato no permitido → 400 `Solo se aceptan PDF o Word (.docx)`.
  - Tamaño excedido → 413 `El archivo supera el máximo permitido (50 MB)`.
  - Conversión de Word fallida → se guarda el original y se marca `renderPendiente`; el visor
    muestra un aviso y ofrece descarga.
- **Validaciones:** un archivo por avance; PDF o DOCX; máximo 50 MB; comentario máximo 1000
  caracteres; el avance no puede quedar vacío.
- **Estado:** `E2E` (avance libre con PDF/DOCX, comentario, versión incremental y bloqueo de
  subidas mientras el documento está en revisión; cubierto en `test/documents.e2e-spec.ts`).

### 5. Visualizar un avance dentro de la aplicación

- **Actor:** Estudiante, tutor, jurado y administrador con acceso a la tesis
- **Precondiciones:** El avance existe y el usuario tiene acceso a la tesis.
- **Flujo principal:**
  1. El usuario abre el avance en el visor integrado (`/documentos/:avanceId`).
  2. **PDF:** se muestra con un visor de páginas (zoom, navegación, búsqueda, pantalla completa).
  3. **Word (.docx):** se muestra el PDF generado en la subida; si la conversión falló, se avisa y
     se ofrece descargar el original.
  4. El visor muestra la barra lateral de observaciones del avance y permite crear una nueva.
  5. El usuario puede descargar el archivo original en cualquier momento.
- **Flujos alternativos:**
  - Archivo corrupto o no disponible → 404 `El archivo ya no está disponible`.
  - Navegador sin soporte de PDF → se ofrece descarga.
  - Sin permiso → 403 `No tienes acceso a este documento`.
- **Validaciones:** el visor nunca expone archivos de otras tesis; las URLs de archivo requieren
  token; no se indexan en buscadores.
- **Estado:** `COMPLETO` (visor integrado: PDF en `iframe` y DOCX renderizado con `mammoth` en el
  navegador, con descarga autenticada. Pendiente la barra de anotaciones sobre el PDF y la
  conversión DOCX→PDF en servidor).

### 6. Agregar observaciones mientras se explora el documento

- **Actor:** Tutor o jurado
- **Precondiciones:** El avance está visible en el visor y el actor tiene permiso de revisión.
- **Flujo principal:**
  1. El revisor selecciona texto o hace clic en una zona de la página.
  2. El sistema abre un cuadro de observación con la cita y la página como contexto.
  3. El revisor escribe el detalle y guarda.
  4. La observación queda **anclada** al avance, con página, coordenadas normalizadas y texto
     seleccionado.
  5. También puede crear una **observación general** sin anclaje (botón «Observación general»).
  6. El estudiante ve la observación resaltada en el visor y en la lista lateral.
- **Flujos alternativos:**
  - Selección vacía y sin anclaje → se guarda como observación general.
  - Documento sin render PDF → solo se permiten observaciones generales.
  - Observación duplicada exacta → 409 `Ya existe una observación en esa selección`.
- **Validaciones:** detalle 3–1000 caracteres; página dentro del documento; coordenadas 0–1;
  máximo 100 observaciones por avance.
- **Estado:** `PARCIAL` (observaciones generales y ancladas por página + cita, con marca de
  bloqueante. Pendiente el anclaje por selección/coordenadas normalizadas y la detección de
  duplicados exactos).

### 7. Resolver, responder o descartar observaciones

- **Actor:** Estudiante (responder/levantar), tutor o jurado (resolver/descartar)
- **Precondiciones:** La observación existe y el actor tiene acceso al avance.
- **Flujo principal:**
  1. El estudiante puede **responder** una observación («corregido en la sección 2») y marcarla
     como **atendida**.
  2. El tutor o jurado puede **resolverla** o **descartarla** con un comentario.
  3. Las observaciones abiertas de tipo bloqueante impiden aprobar el documento.
  4. El historial conserva autor, fecha y estado final.
- **Flujos alternativos:**
  - Observación ya resuelta → operación idempotente.
  - Estudiante intenta resolver una observación del jurado → 403 `Solo el jurado puede cerrar
    esta observación`.
- **Validaciones:** no se puede aprobar con observaciones bloqueantes abiertas; toda resolución
  deja rastro.
- **Estado:** `E2E` (responder/atender, resolver, descartar y bloqueo de aprobación con
  observaciones bloqueantes abiertas; cubierto en `test/documents.e2e-spec.ts`).

### 8. Solicitar revisión y aprobar el perfil (tutor)

- **Actor:** Estudiante (solicita), tutor (dictamina)
- **Precondiciones:** Documento `perfil` en `en_desarrollo` u `observado_tutor`, con al menos un
  avance.
- **Flujo principal:**
  1. El estudiante pulsa «Enviar perfil a revisión».
  2. El documento pasa a `en_revision_tutor` y se congela la subida de avances.
  3. El tutor revisa la última versión y elige:
     - **Aprobar:** `aprobado_tutor`; se notifica al administrador para enviarlo al jurado.
     - **Observar:** `observado_tutor`; exige al menos una observación abierta y se notifica al
       estudiante.
  4. Si el tutor aprueba con observaciones menores, estas quedan registradas pero no bloquean.
- **Flujos alternativos:**
  - Sin avances → 409 `Sube al menos un avance antes de solicitar revisión`.
  - Observaciones bloqueantes abiertas → 409 `Resuelve las observaciones pendientes antes de
    enviar`.
  - El tutor no es el asesor → 403.
- **Validaciones:** solo el estudiante dueño solicita; solo el asesor dictamina; una solicitud
  activa a la vez.
- **Estado:** `E2E` (solicitud de revisión, congelación de subidas, dictamen del tutor y reapertura
  tras observar; cubierto en `test/documents.e2e-spec.ts`).

### 9. Enviar el perfil al jurado (administrador)

- **Actor:** Administrador / coordinación
- **Precondiciones:** Documento `perfil` en `aprobado_tutor`; jurado designado (presidente,
  secretario y vocal).
- **Flujo principal:**
  1. El administrador revisa la versión aprobada y pulsa «Enviar al jurado».
  2. El sistema fija una **instantánea** de la versión aprobada y la asocia a cada jurado.
  3. El documento pasa a `en_revision_jurado`; la tesis a `jurado`.
  4. Se notifica a los tres jurados y al estudiante.
- **Flujos alternativos:**
  - Sin jurado designado → 409 `Designa el jurado antes de enviar el documento`.
  - Documento no aprobado por el tutor → 409 `El tutor debe aprobar el documento primero`.
  - Envío repetido → 409 `El documento ya está en revisión del jurado`.
- **Validaciones:** el jurado debe estar completo y no incluir tutores de la tesis; se envía
  exactamente la versión aprobada, no borradores posteriores.
- **Estado:** `E2E` (solo el administrador envía; exige jurado completo y versión aprobada por el
  tutor; cubierto en `test/documents.e2e-spec.ts`).

### 10. Dictamen del jurado sobre el perfil

- **Actor:** Jurado (presidente, secretario y vocal)
- **Precondiciones:** Documento `perfil` en `en_revision_jurado`; el actor es miembro del jurado.
- **Flujo principal:**
  1. Cada jurado revisa el perfil en el visor y agrega observaciones si lo considera.
  2. Cada jurado emite su voto: `aprobado` o `rechazado`, con comentario obligatorio si rechaza.
  3. En cuanto se alcanza la mayoría (2 de 3), el sistema calcula el resultado:
     - **Mayoría aprobatoria:** `aprobado_jurado`.
     - **Mayoría rechazante:** `rechazado_jurado`.
     Si aún no hay mayoría, el resultado queda `pendiente`.
  4. Si se aprueba, se crea el `DocumentoProyecto` en `en_desarrollo` y la tesis pasa a la etapa
     proyecto.
  5. Si se rechaza, el documento pasa a `rechazado_jurado`, las observaciones del jurado se
     notifican al estudiante y al tutor, y el ciclo de corrección se reanuda. El estudiante corrige,
     el tutor vuelve a aprobar y el administrador reenvía la nueva versión al jurado.
- **Flujos alternativos:**
  - Voto duplicado → 409 `Ya emitiste tu dictamen para esta versión`.
  - Intento de votar sin ser jurado → 403.
  - Empate: con un jurado de tres no es posible; siempre hay mayoría de 2.
- **Validaciones:** un voto por jurado y versión; el rechazo exige comentario; la etapa se cierra
  al alcanzar la mayoría, sin esperar los tres votos.
- **Estado:** `E2E` (voto individual, mayoría 2 de 3, voto duplicado y cierre de la etapa; cubierto
  en `test/documents.e2e-spec.ts`).

### 11. Avances y aprobación del documento del proyecto

- **Actor:** Estudiante y tutor
- **Precondiciones:** Perfil `aprobado_jurado`; documento `proyecto` en `en_desarrollo`.
- **Flujo principal:**
  1. Se repite el ciclo de la etapa perfil: entregas programadas y avances libres.
  2. El tutor revisa en el visor y agrega observaciones ancladas.
  3. El estudiante corrige y solicita revisión.
  4. El tutor aprueba (`aprobado_tutor`) u observa (`observado_tutor`).
  5. El administrador envía el proyecto aprobado al jurado (`en_revision_jurado`).
- **Flujos alternativos:** los mismos de las secciones 4, 6, 7 y 8.
- **Validaciones:** no se puede iniciar el proyecto sin perfil aprobado por el jurado; no se puede
  enviar al jurado sin aprobación del tutor.
- **Estado:** `E2E` (mismo ciclo que el perfil sobre el documento `proyecto`, abierto solo tras
  aprobar el perfil; cubierto en `test/documents.e2e-spec.ts`).

### 12. Dictamen del jurado sobre el proyecto y programación de la defensa

- **Actor:** Jurado (dictamen), administrador (programación)
- **Precondiciones:** Documento `proyecto` en `en_revision_jurado`; jurado completo.
- **Flujo principal:**
  1. El jurado aplica el mismo mecanismo de voto que en el perfil.
  2. Si **rechaza**, el proyecto pasa a `rechazado_jurado` y se reanuda el ciclo: correcciones,
     nueva aprobación del tutor y reenvío del administrador.
  3. Si **aprueba**, el documento queda `aprobado_jurado` y la tesis pasa a `sustentacion`.
  4. El administrador programa la defensa: fecha, hora, modalidad (presencial/virtual), lugar o
     enlace y jurado.
  5. Se notifica a estudiante, tutor y jurado.
- **Flujos alternativos:**
  - Proyecto no aprobado por el jurado → 409 `El proyecto debe estar aprobado por el jurado para
    programar la defensa`.
  - Fecha en el pasado → 400.
  - Conflicto de agenda del jurado → 409.
- **Validaciones:** fecha futura; jurado sin conflictos; lugar o enlace obligatorio según
  modalidad; una defensa activa por tesis.
- **Estado:** `E2E` (dictamen del proyecto por mayoría, transición automática a `sustentacion` y
  precondición en `POST /defenses`; cubierto en `test/documents.e2e-spec.ts`).

---

### Reglas de negocio transversales

1. **Dos etapas, un solo ciclo.** Perfil y proyecto usan exactamente el mismo mecanismo de avances,
   observaciones, aprobación del tutor, envío del administrador y dictamen del jurado. Cambia el
   documento, no el flujo.
2. **El tutor no envía al jurado.** Solo aprueba. El envío es una acción exclusiva del
   administrador, que fija la versión aprobada.
3. **El jurado no ve borradores.** Solo ve la versión aprobada por el tutor y enviada por el
   administrador.
4. **Las observaciones son por versión.** Una versión nueva no borra las observaciones anteriores;
   se conservan como historial y el revisor las cierra explícitamente.
5. **Aprobar exige observaciones cerradas.** No se puede aprobar un documento con observaciones
   bloqueantes abiertas.
6. **El avance libre no reemplaza la entrega programada.** Son dos orígenes del mismo historial;
   ambos crean versiones y ambos son revisables.
7. **La defensa no se programa sin proyecto aprobado por el jurado.** Es el único requisito de
   entrada a la etapa de defensa.
8. **Todo queda auditado.** Subidas, observaciones, dictámenes, envíos y programación de defensa
   registran actor, fecha y versión.
9. **Un solo expediente activo por estudiante.** El registro de un segundo tema se rechaza.
10. **La versión aprobada es inmutable.** Si el estudiante sube una versión nueva después de la
    aprobación, se abre un nuevo ciclo de revisión; la versión enviada al jurado no cambia.

---

### Contrato HTTP propuesto

> Los nombres de campo del contrato actual (`status`, `submissions`, `observations`, `decision`,
> `comment`) se conservan donde ya existen. Los endpoints nuevos siguen el estilo de
> `backend/src/modules/`.

| Método | Ruta | Actor | Descripción |
|---|---|---|---|
| `POST` | `/theses` | Estudiante | Registrar tema (existente, ampliar validaciones). |
| `PATCH` | `/theses/:id` | Tutor | Aprobar/observar tema (nuevo permiso para el asesor). |
| `GET` | `/theses/:id/documents` | Con acceso | Perfil y proyecto con su estado y versión vigente. |
| `POST` | `/theses/:id/documents/:tipo/advances` | Estudiante | Subir avance libre (multipart). |
| `GET` | `/theses/:id/documents/:tipo/advances` | Con acceso | Historial de versiones. |
| `GET` | `/theses/advances/:id/file` | Con acceso | Archivo original (`?inline=true` para el visor; descarga por defecto). |
| `POST` | `/theses/advances/:id/observations` | Tutor/Jurado | Crear observación general o anclada. |
| `GET` | `/theses/advances/:id/observations` | Con acceso | Listar observaciones del avance. |
| `PATCH` | `/theses/advance-observations/:id` | Autor/Estudiante | Resolver, descartar o responder. |
| `POST` | `/theses/:id/documents/:tipo/submit` | Estudiante | Solicitar revisión del tutor. |
| `POST` | `/theses/:id/documents/:tipo/tutor-decision` | Tutor | Aprobar u observar la etapa. |
| `POST` | `/theses/:id/documents/:tipo/send-to-jury` | Administrador | Enviar versión aprobada al jurado. |
| `POST` | `/theses/:id/documents/:tipo/jury-decision` | Jurado | Voto individual de aprobación/rechazo. |
| `GET` | `/theses/:id/documents/:tipo/jury-result` | Con acceso | Resultado consolidado del jurado. |
| `POST` | `/assignments` | Tutor | Crear entrega programada (existente). |
| `POST` | `/tasks/:id/submissions` | Estudiante | Subir avance programado (existente, adaptar a documentos). |
| `POST` | `/defenses` | Administrador | Programar defensa (existente, nueva precondición). |

**Compatibilidad:** `GET /theses/:id/report` y `POST /theses/:id/report` se mantienen como alias
del documento `proyecto` durante la migración; se marcan como obsoletos cuando el frontend use
`/documents`.

---

### Requisitos de UI/UX

- **Bandeja del tutor:** avances nuevos, avances observados, documentos listos para aprobar y
  documentos aprobados pendientes de envío (solo lectura para el tutor).
- **Bandeja del estudiante:** etapa actual, próximas entregas, avances libres recientes,
  observaciones abiertas y estado del dictamen.
- **Visor de documento:** página, zoom, búsqueda, descarga, barra lateral de observaciones,
  creación de observación anclada y general, y filtros por estado/autor.
- **Indicadores:** chip de etapa (`Perfil` / `Proyecto` / `Defensa`), estado del documento, versión
  vigente y contador de observaciones abiertas.
- **Accesibilidad:** navegación por teclado en el visor, contraste de resaltados, textos alternativos
  y avisos por lector de pantalla al crear una observación.
- **Responsive:** el visor debe funcionar en tablet y móvil; en móvil la lista de observaciones se
  abre como panel inferior.

---

### Requisitos no funcionales

- **Formatos:** PDF y DOCX. Los DOCX se convierten a PDF para visualización; el original siempre se
  conserva.
- **Tamaño máximo:** 50 MB por archivo.
- **Conversión:** asíncrona o al momento de la subida; si falla, el avance no se pierde.
- **Seguridad:** descarga autenticada, control por tesis, URLs no adivinables, sin indexación.
- **Rendimiento:** el visor no debe cargar el documento completo si es muy grande; paginación o
  carga por rangos.
- **Auditoría:** cada acción crítica genera un registro consultable por coordinación.

---

### Estado de implementación

**Leyenda:** `PLANEADO` (sin implementar) → `PARCIAL` (parte del flujo) → `COMPLETO` (backend y
frontend) → `E2E` (además cubierto por pruebas end-to-end).

| Funcionalidad | Estado actual | Brecha principal |
|---|---|---|
| Registro de estudiante | `PARCIAL` | Existe alta de usuario e importación; falta el flujo guiado de registro + asignación de tutor. |
| Registro del tema por el estudiante | `PARCIAL` | Falta formulario y validación de tutor previo. |
| Aprobación del tema por el tutor | `PARCIAL` | El asesor principal ya aprueba; falta la acción guiada de observar con comentario y su notificación. |
| Entregas programadas | `COMPLETO` | Deben integrarse al modelo de documentos. |
| Avances libres | `E2E` | Cubierto en `test/documents.e2e-spec.ts`. |
| Visor PDF/Word en la app | `COMPLETO` | Visor PDF/DOCX integrado; pendiente la barra de anotaciones sobre el PDF. |
| Observaciones ancladas | `PARCIAL` | Anclaje por página y cita; falta selección/coordenadas y detección de duplicados. |
| Ciclo de aprobación del perfil | `E2E` | Cubierto en `test/documents.e2e-spec.ts`. |
| Envío del perfil al jurado | `E2E` | Cubierto en `test/documents.e2e-spec.ts`. |
| Dictamen del jurado por etapa | `E2E` | Mayoría 2 de 3; cubierto en `test/documents.e2e-spec.ts`. |
| Ciclo del documento del proyecto | `E2E` | Cubierto en `test/documents.e2e-spec.ts`. |
| Programación de defensa | `E2E` | Exige proyecto `aprobado_jurado`; cubierto en `test/documents.e2e-spec.ts`. |

---

### Plan de implementación sugerido

| Fase | Entregable | Depende de |
|---|---|---|
| 1 | Modelo de `DocumentoTesis` + `Avance` + migración de `ThesisReport` al documento `proyecto`; estados y permisos. | — |
| 2 | Subida de avances libres y programados; conversión DOCX→PDF; descarga autenticada. | Fase 1 |
| 3 | Visor PDF/Word en la app con barra de observaciones. | Fase 2 |
| 4 | Observaciones ancladas, respuestas, resolución y bloqueo de aprobación. | Fase 3 |
| 5 | Solicitud de revisión, dictamen del tutor y envío del administrador al jurado. | Fases 1–4 |
| 6 | Dictamen del jurado por etapa y transición perfil → proyecto → defensa. | Fase 5 |
| 7 | Notificaciones del nuevo flujo y bandejas por rol. | Fases 5–6 |
| 8 | Endurecer la programación de defensa con la precondición del proyecto aprobado. | Fase 6 |

**Criterio de aceptación del flujo completo:** un estudiante registra su tema, el tutor lo aprueba,
sube avances libres y programados, el tutor los revisa con observaciones ancladas, aprueba el perfil,
el administrador lo envía al jurado, el jurado lo aprueba, se repite con el proyecto, el jurado lo
aprueba y el administrador programa la defensa, sin usar descargas externas ni correos.

---

### Preguntas abiertas (a validar con negocio)

1. ¿El jurado del perfil es el mismo que el de la defensa o puede cambiar entre etapas?
2. ¿La aprobación del jurado es por mayoría simple (2 de 3) o requiere unanimidad?
3. ¿El tutor puede aprobar una etapa con observaciones menores abiertas?
4. ¿Se permite más de un archivo por avance (anexos) o solo el documento principal?
5. ¿Qué ocurre si la defensa es desaprobada: nueva defensa, retorno a proyecto o archivo?
6. ¿El perfil y el proyecto comparten una única numeración de versiones o cada etapa numera desde 1?
7. ¿Se permite que el estudiante suba avances mientras el tutor tiene el documento en revisión?
