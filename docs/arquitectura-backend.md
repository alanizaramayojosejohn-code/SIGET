# Arquitectura del backend (SIGET)

> Documento normativo. Todo nuevo módulo o endpoint debe seguir estas reglas.
> Última actualización: 2026-12 — revisión alineada con el backend ya migrado a Express.

## 1. Por qué existe este documento

El backend creció con acoplamiento entre módulos y servicios:

- Los controllers llamaban directamente a repositorios y entidades de TypeORM.
- La lógica de negocio se dispersaba entre services, controllers y dto sin una frontera clara.
- No existía una capa de servicio estandarizada: algunos módulos usaban `service.ts`, otros nombres personalizados.
- Las entidades de TypeORM se exponían directamente en los DTOs sin mapeo explícito.
- No había validación de contrato en tiempo de compilación entre el backend y el frontend.

Consecuencias: lógica duplicada, cambios que rompen varias pantallas, dificultad para probar unidades y una doble fuente de verdad (código vs. contrato de API).

Con esta revisión el backend ya migró de NestJS a Express (ver `docs/migracion-nest-a-express.md`) y la arquitectura de tres capas se aplica sobre esa base. Este documento se mantiene como norma viva.

## 2. Decisión: tres capas + infraestructura

```
controllers  (HTTP + validación de entrada)
  │ usa
  ▼
services     (lógica de negocio, orquestación)
  │ usa
  ▼
repositories (acceso a datos, TypeORM — inyectado desde el composition root)
```

Apoyo transversal: `database/` (configuración y entidades base), `types/`, `config/`, `storage/`, `health/`, `core/`.

### 2.1 Responsabilidad de cada capa

| Capa | Responsabilidad | Puede contener | No puede contener |
|------|-----------------|----------------|-------------------|
| `controllers/` | Recibir petición HTTP, validar entrada, orquestar service. | `dto`, `services`, decoradores HTTP | Lógica de negocio pura, acceso a BD directo, `res.send()` |
| `services/` | Contener lógica de negocio transversal y orquestación por módulo. | repositorios, otros services, utilidades de dominio | `req`, `res`, decoradores HTTP, plantillas de vista |
| `repositories/` | CRUD simple, queries con filtros orden-paginación. | TypeORM `Repository`, QueryBuilder | Lógica de negocio, cálculos complejos, transformaciones de DTO |

Regla de decisión:
- ¿Necesita validar entrada HTTP? → **controller**.
- ¿Contiene lógica de negocio reutilizable o transversal? → **service**.
- ¿Solo necesita traer/guardar un registro? → **repository**.

Nota: en Express la capa de repositorios se materializa como la inyección de `Repository<Entity>` desde el composition root (`src/container.ts`); los services reciben los repositorios por constructor y no crean conexiones ni `DataSource` propios.

## 3. Reglas de dependencia

```
controllers → services, dtos, decoradores HTTP
services    → repositories, types, config, storage
repositories→ database/entities, snake-naming.strategy
ui / lib    → independientes del dominio
```

Prohibido:

- `controller → repository` directo (siempre vía service).
- `service → controller`, `service → vue`, `service → ui`.
- `repository → service`, `repository → controller`.
- Cualquier `import` de `@/views` o `@/services` desde `database/` o `repositories`.
- Controllers que contienen lógica `if/else` por estados (mover a service).

Si un controller necesita negocio, debe llamar a un service; nunca contener la lógica inline.

## 4. Estructura de carpetas

```
backend/src/
├── main.express.ts
├── app.ts                  # createApp: middlewares globales, montaje /api, error handler
├── container.ts            # composition root: repos, servicios y routers
├── config/                 # env + validación
├── db/                     # DataSource de TypeORM
├── database/               # base entity, snake-naming.strategy, migraciones
├── core/
│   ├── auth/               # authenticate, authorize, Firebase, token verifier
│   ├── audit/              # contexto ALS de auditoría
│   ├── http/               # errores, validación, uuid param, docs, protected router
│   ├── uploads/            # multer
│   └── logger.ts
├── modules/<feature>/      # un módulo por caso de uso
│   ├── <feature>.controller.ts
│   ├── <feature>.service.ts
│   ├── <feature>.repository.ts
│   ├── dto/
│   ├── constantes.ts       # constantes del dominio
│   └── vistas.ts           # mappers de salida (o aVista)
├── types/
└── <dominio>/              # entidades TypeORM (ver docs/migracion-nest-a-express.md)
```

## 5. Convención de nombres

**Idioma:** dominio, funciones, models, variables y documentos en español. Términos técnicos reservados en inglés.

| Elemento | Patrón | Ejemplo |
|----------|--------|---------|
| Controlador | `<dominio>.controller.ts`, clase `<Dominio>Controller` | `modules/tesis/tesis.controller.ts` → `TesisController` |
| Servicio | `<dominio>.service.ts`, clase `<Dominio>Service` | `modules/tesis/tesis.service.ts` → `TesisService` |
| DTO | en `dto/`, con nombre de dominio y sufijo técnico `Dto` | `modules/tesis/dto/crear-tesis.dto.ts` → `CrearTesisDto` |
| Función / mapper de salida | verbo en español | `aVista`, `listar`, `crear`, `tutoresDeEstudiante` |
| Variable | español descriptivo | `repositorioTesis`, `usuario`, `estudiante` |

No usar:

- `servicio.ts` genérico (usar nombre de dominio).
- `modelo.ts` (TypeORM usa entities).
- `repositorio.ts` como archivo (usar TypeORM Repository inyectado).
- Mezclar inglés y español en el mismo identificador.

Convenciones de infraestructura en inglés que no son dominio: `modules`, `core`, `config`, `db`, `database`, `types`, `service`, `controller`, `dto`, `entity`, `repository`, `middleware`, `main`.

Contrato HTTP: rutas y campos JSON que consume el frontend se declaran en español (p. ej. `estado`, `titulo`, `periodo`) según el contrato vigente por módulo.

## 6. Contrato API a frontend

Cada service expone funciones que el frontend consume a través de `@/services/<dominio>.service.ts`; el cliente HTTP vive en `@/services/http` y los models de respuesta en `@/models/*`.

| Service | Endpoints principales |
|---------|----------------------|
| `auth.service.ts` | `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me` |
| `usuarios.service.ts` | `GET/POST /users`, `GET/PATCH /users/:id` |
| `tesis.service.ts` | `GET/POST /theses`, `GET /theses/mine`, `GET/PATCH /theses/:id` |
| `evaluaciones.service.ts` | `GET /rubric`, evaluaciones por tesis |
| `asignaciones.service.ts` / `tareas.service.ts` / `observaciones.service.ts` | tareas, submissions, reviews, observaciones |
| `defensas.service.ts` | defensas, actas, score/close |
| `agenda.service.ts` / `eventos.service.ts` | schedule y eventos |
| `catalogos.service.ts` | líneas, periodos |
| `notificaciones.service.ts` | listar, marcar leída |
| `reportes.service.ts` | informes, exportaciones |
| `auditoria.service.ts` | historial y audit |

Regla: **nunca** exponer TypeORM entities directamente. Siempre mapear a DTOs / vistas en el service.

## 7. Mapa de módulos a controladores y services

```
auth/           → auth.controller.ts, auth.service.ts, dto/
usuarios/       → usuarios.controller.ts, usuarios.service.ts, dto/
tesis/          → tesis.controller.ts, tesis.service.ts, jurado.service.ts, asesores.controller.ts, dto/, constantes.ts, vistas.ts
evaluaciones/  → evaluaciones.controller.ts, evaluaciones.service.ts, dto/
defensas/       → defensas.controller.ts, defensas.service.ts, dto/, constantes.ts, vistas.ts
asignaciones/  → asignaciones.controller.ts, tareas.controller.ts, tareas.service.ts, areas.controller.ts, dto/, constantes.ts, vistas.ts
cronograma/    → cronograma.controller.ts, cronograma.service.ts, dto/
catalogs/      → catalogos.controller.ts, catalogos.service.ts, dto/
notificaciones/→ notificaciones.controller.ts, notificaciones.service.ts, dto/
reportes/      → reportes.controller.ts, reportes.service.ts, dto/
auditoria/     → auditoria.controller.ts, auditoria.service.ts, dto/
documentos/    → documentos.controller.ts, documentos.service.ts, dto/
revisiones/    → revisiones.controller.ts, revisiones.service.ts, dto/
salud/          → salud.controller.ts
almacenamiento/→ almacenamiento-archivos, almacenamiento-disco-local, subidas
importaciones/ → importaciones.controller.ts, importaciones.service.ts, dto/
```

## 8. Capa de repositorios (TypeORM)

Cada módulo debe tener acceso a sus repositorios (inyectados desde el composition root).

Responsabilidades del repositorio:

- `find(filters?, options?)`: búsqueda con filtros.
- `findOne(filters)`: registro único o lanza `NotFoundError`.
- `save(entity)`: guardar (insert o update).
- `remove(entity)`: eliminar.
- `count(filters?)`: conteo con filtros opcionales.

Queries de dominio (p. ej. `findByTutor`) se implementan en el service con el `Repository` inyectado o en un wrapper del módulo.

## 9. Validación de contrato

- Los DTOs de entrada (`@Body()`, `@Param()`, `@Query()`) definen el contrato de entrada.
- Los DTOs de salida de los services son el contrato de salida al frontend.
- No se comparten entities de TypeORM entre capas.
- Se usa `class-validator` y `class-transformer` en los DTOs de entrada.

## 10. Plan de migración (estados actuales)

| Fase | Tareas | Estado |
|------|--------|--------|
| **Fase 0** | Preparación Express (dependencias, `tsconfig.build.json`, config) | **Hecha** |
| **Fase 1** | Núcleo Express (`core/http`, `core/auth`, `db`, `app/container`, smoke test) | **Hecha** |
| **Fase 2** | Módulos básicos (users, catalogs, notifications) | **Hecha** |
| **Fase 3** | Tesis y flujo académico (theses, advisors, assignments, tasks, reviews, defenses, imports, reports, audit) | **Hecha** |
| **Fase 4** | Resto de módulos (evaluations, schedule, storage) | **Hecha** |
| **Fase 5** | Limpieza (bootstrap Nest eliminado, decorators/DTOs Nest eliminados, duplicados borrados) | **Hecha** |
| **Fase 6** | Cierre: `npm run start:express` oficial, scripts/config Nest eliminados, README y CI actualizados | **Hecha** |

## 11. Checklist de revisión (PR)

- [ ] El controller no contiene lógica de negocio inline (todo delegado a service).
- [ ] El service no importa `req`, `res`, decoradores HTTP.
- [ ] El service usa DTOs / vistas de salida, no entities de TypeORM directamente.
- [ ] Los DTOs tienen validación `@IsString()`, `@IsNumber()`, etc. donde corresponda.
- [ ] Nombres de dominio en español; solo términos técnicos reservados en inglés.
- [ ] `npm run build:express` (`tsc -p tsconfig.build.json`) pasa sin errores.
- [ ] No hay imports de `@/views` ni `@/services` desde `database/` o `repositories`.

## 12. Dónde vive este documento y por qué

Ubicación: `docs/arquitectura-backend.md` en la raíz del repositorio.

Por qué:

- Es transversal: lo consultan quienes tocan `backend/` y quienes ajustan contratos en `frontend/`.
- Queda junto a `arquitectura-frontend.md`, `especificaciones-funcionales.md` y `migracion-nest-a-express.md`, que ya describen trabajo de ambas partes.
- `docs/` es el lugar convencional para decisiones de arquitectura; una carpeta dentro de `backend/` se perdería al empaquetar o desplegar solo ese directorio.

---

**Próximo paso:** una vez actualizado este documento, se continúa con la fase de endurecimiento: mappers / DTOs de salida en los services que aún devuelven entidades (`usuarios`, `reportes`, `revisiones`) y la decisión final de la capa de repositorios.
