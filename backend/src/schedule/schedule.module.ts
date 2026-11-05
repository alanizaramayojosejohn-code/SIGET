import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Assignment } from '../assignments/assignment.entity.js';
import { Task } from '../assignments/task.entity.js';
import { Defense } from '../defenses/defense.entity.js';
import { ThesisTutor } from '../theses/thesis-tutor.entity.js';
import { Thesis } from '../theses/thesis.entity.js';
import { CalendarEvent } from './event.entity.js';
import { ScheduleController } from './schedule.controller.js';
import { ScheduleService } from './schedule.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([CalendarEvent, Task, Assignment, Defense, Thesis, ThesisTutor])],
  controllers: [ScheduleController],
  providers: [ScheduleService],
})
export class ScheduleModule {}
