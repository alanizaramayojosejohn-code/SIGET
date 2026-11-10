import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import type { User } from '../users/user.entity.js';
import { auditContext } from './audit-context.js';

/**
 * Abre el contexto de auditoría con el usuario autenticado. Corre después de los guards
 * (que dejan `request.user`) y envuelve todo el manejador, incluidas sus operaciones asíncronas.
 */
@Injectable()
export class AuditContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const user = context.switchToHttp().getRequest<{ user?: User }>().user;
    return new Observable((subscriber) =>
      auditContext.run({ actorId: user?.id ?? null }, () => next.handle().subscribe(subscriber)),
    );
  }
}
