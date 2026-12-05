import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type {
  DataSource,
  EntitySubscriberInterface,
  InsertEvent,
  ObjectLiteral,
  RemoveEvent,
  UpdateEvent,
} from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { currentActorId } from './audit-context.js';
import { diffFields, snapshotFields } from './audit-diff.js';
import { AuditLog, type AuditAction, type FieldChanges } from './audit-log.entity.js';

type Row = Record<string, unknown>;
type AnyEvent = InsertEvent<ObjectLiteral> | UpdateEvent<ObjectLiteral> | RemoveEvent<ObjectLiteral>;

/**
 * Registra en `audit_log` cada alta, cambio y baja hecha con `save()` / `remove()` de cualquier
 * entidad, dentro de la misma transacción. Las operaciones `update()` / `delete()` por criterio
 * no pasan por aquí: en servicios que cambian datos auditables se usa `save()` / `remove()`.
 */
@Injectable()
export class AuditSubscriber implements EntitySubscriberInterface {
  constructor(@InjectDataSource() dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  async afterInsert(event: InsertEvent<ObjectLiteral>) {
    const row = event.entity as Row;
    const fields = event.metadata.columns.map((c) => c.propertyName);
    await this.write(event, 'create', row.id as string, row, snapshotFields(fields, row, 'create'));
  }

  async afterUpdate(event: UpdateEvent<ObjectLiteral>) {
    const after = event.entity as Row | undefined;
    const before = event.databaseEntity as Row | undefined;
    if (!after || !before) return;
    const fields = event.updatedColumns.map((c) => c.propertyName);
    const changes = diffFields(fields, before, after);
    await this.write(event, 'update', (after.id ?? before.id) as string, { ...before, ...after }, changes);
  }

  async afterRemove(event: RemoveEvent<ObjectLiteral>) {
    const row = (event.databaseEntity ?? event.entity) as Row;
    const fields = event.metadata.columns.map((c) => c.propertyName);
    await this.write(event, 'delete', (event.entityId ?? row.id) as string, row, snapshotFields(fields, row, 'delete'));
  }

  private async write(event: AnyEvent, action: AuditAction, entityId: string, row: Row, changes: FieldChanges) {
    // Los avisos son un efecto derivado de otros cambios (ya auditados), no un dato de negocio.
    if (event.metadata.target === AuditLog || event.metadata.tableName === 'notifications' || !entityId) return;
    if (Object.keys(changes).length === 0) return;

    const table = event.metadata.tableName;
    const thesisId = table === 'theses' ? entityId : (((row.tesisId ?? row.thesisId) as string | null | undefined) ?? null);

    const entry = Object.assign(new AuditLog(), {
      entity: table,
      entityId,
      thesisId,
      action,
      actorId: currentActorId(),
      changes,
    });
    // `insert` evita la lectura previa de `save`; el JSON de `changes` no encaja en el tipo parcial de TypeORM.
    await event.manager.insert(AuditLog, entry as unknown as QueryDeepPartialEntity<AuditLog>);
  }
}
