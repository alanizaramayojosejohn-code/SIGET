import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AssignmentsModule } from './assignments/assignments.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { DefensesModule } from './defenses/defenses.module.js';
import { EvaluationsModule } from './evaluations/evaluations.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { ScheduleModule } from './schedule/schedule.module.js';
import { AuditModule } from './audit/audit.module.js';
import { ImportsModule } from './imports/imports.module.js';
import { CatalogsModule } from './catalogs/catalogs.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './database/database.module.js';
import { ThesesModule } from './theses/theses.module.js';
import { validateEnv } from './config/env.validation.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }), DatabaseModule, AuthModule, ThesesModule, AssignmentsModule, ReviewsModule, ScheduleModule, ReportsModule, EvaluationsModule, DefensesModule, AuditModule, ImportsModule, CatalogsModule, NotificationsModule],
  controllers: [HealthController],
})
export class AppModule {}
