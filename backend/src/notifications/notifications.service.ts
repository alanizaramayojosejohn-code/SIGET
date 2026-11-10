import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository, type FindOptionsWhere } from 'typeorm';
import type { User } from '../users/user.entity.js';
import type { ListNotificationsQuery } from './dto/notification.dto.js';
import { Notification } from './notification.entity.js';

const view = (n: Notification) => ({
  id: n.id,
  kind: n.kind,
  title: n.title,
  detail: n.detail,
  link: n.link,
  createdAt: n.createdAt,
  readAt: n.readAt,
});

@Injectable()
export class NotificationsService {
  constructor(@InjectRepository(Notification) private readonly notifications: Repository<Notification>) {}

  /** Mis avisos, el más reciente primero, con el total de no leídos (para el contador de la campana). */
  async list(user: User, query: ListNotificationsQuery) {
    const where: FindOptionsWhere<Notification> = { userId: user.id };
    if (query.unread) where.readAt = IsNull();
    const [rows, total] = await this.notifications.findAndCount({
      where,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    const unread = await this.notifications.countBy({ userId: user.id, readAt: IsNull() });
    return { data: rows.map(view), total, unread, page: query.page, limit: query.limit };
  }

  /** Marca un aviso propio como leído (idempotente). */
  async markRead(user: User, id: string) {
    const n = await this.notifications.findOneBy({ id, userId: user.id });
    if (!n) throw new NotFoundException('Notificación no encontrada');
    if (!n.readAt) {
      n.readAt = new Date();
      await this.notifications.save(n);
    }
    return view(n);
  }

  async markAllRead(user: User) {
    const { affected } = await this.notifications.update({ userId: user.id, readAt: IsNull() }, { readAt: new Date() });
    return { updated: affected ?? 0 };
  }
}
