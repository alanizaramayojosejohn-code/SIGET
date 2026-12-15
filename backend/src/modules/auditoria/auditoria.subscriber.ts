import type {
  DataSource,
  EntitySubscriberInterface,
  InsertEvent,
  ObjectLiteral,
  RemoveEvent,
  UpdateEvent,
} from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { idActorActual } from '../../core/auditoria/contexto-auditoria.js';
import { diferenciarCampos, instantaneaCampos } from './diferencias-auditoria.js';
import { RegistroAuditoria, type AccionAuditoria, type CambiosCampos } from './registro-auditoria.entity.js';

type Fila = Record<string, unknown>;
type EventoTypeorm = InsertEvent<ObjectLiteral> | UpdateEvent<ObjectLiteral> | RemoveEvent<ObjectLiteral>;

/**
 * Registra en `registro_auditoria` cada alta, cambio y baja hecha con `save()` / `remove()` de
 * cualquier entidad, dentro de la misma transacción. Las operaciones `update()` / `delete()` por
 * criterio no pasan por aquí: en servicios que cambian datos auditables se usa `save()` / `remove()`.
 */
export class AuditoriaSubscriber implements EntitySubscriberInterface {
  constructor(dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  async afterInsert(evento: InsertEvent<ObjectLiteral>) {
    const fila = evento.entity as Fila;
    const campos = evento.metadata.columns.map((c) => c.propertyName);
    await this.escribir(evento, 'crear', fila.id as string, fila, instantaneaCampos(campos, fila, 'crear'));
  }

  async afterUpdate(evento: UpdateEvent<ObjectLiteral>) {
    const despues = evento.entity as Fila | undefined;
    const antes = evento.databaseEntity as Fila | undefined;
    if (!despues || !antes) return;
    const campos = evento.updatedColumns.map((c) => c.propertyName);
    const cambios = diferenciarCampos(campos, antes, despues);
    await this.escribir(evento, 'actualizar', (despues.id ?? antes.id) as string, { ...antes, ...despues }, cambios);
  }

  async afterRemove(evento: RemoveEvent<ObjectLiteral>) {
    const fila = (evento.databaseEntity ?? evento.entity) as Fila | undefined;
    // Un `delete` por criterio no trae la entidad: no hay qué auditar.
    if (!fila) return;
    const campos = evento.metadata.columns.map((c) => c.propertyName);
    await this.escribir(
      evento,
      'eliminar',
      (evento.entityId ?? fila.id) as string,
      fila,
      instantaneaCampos(campos, fila, 'eliminar'),
    );
  }

  private async escribir(
    evento: EventoTypeorm,
    accion: AccionAuditoria,
    entidadId: string,
    fila: Fila,
    cambios: CambiosCampos,
  ) {
    // Los avisos son un efecto derivado de otros cambios (ya auditados), no un dato de negocio.
    if (evento.metadata.target === RegistroAuditoria || evento.metadata.tableName === 'notificaciones' || !entidadId) {
      return;
    }
    if (Object.keys(cambios).length === 0) return;

    const tabla = evento.metadata.tableName;
    const tesisId = tabla === 'tesis' ? entidadId : ((fila.tesisId as string | null | undefined) ?? null);

    const registro = Object.assign(new RegistroAuditoria(), {
      entidad: tabla,
      entidadId,
      tesisId,
      accion,
      actorId: idActorActual(),
      cambios,
    });
    // `insert` evita la lectura previa de `save`; el JSON de `cambios` no encaja en el tipo parcial de TypeORM.
    await evento.manager.insert(RegistroAuditoria, registro as unknown as QueryDeepPartialEntity<RegistroAuditoria>);
  }
}
