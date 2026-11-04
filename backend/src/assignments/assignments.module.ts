import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StorageModule } from '../storage/storage.module.js';
import { ThesisTutor } from '../theses/thesis-tutor.entity.js';
import { Thesis } from '../theses/thesis.entity.js';
import { Assignment } from './assignment.entity.js';
import { AssignmentsController } from './assignments.controller.js';
import { AssignmentsService } from './assignments.service.js';
import { Submission } from './submission.entity.js';
import { Task } from './task.entity.js';
import { TasksController } from './tasks.controller.js';
import { TasksService } from './tasks.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Assignment, Task, Submission, Thesis, ThesisTutor]),
    StorageModule,
  ],
  controllers: [AssignmentsController, TasksController],
  providers: [AssignmentsService, TasksService],
  exports: [TasksService],
})
export class AssignmentsModule {}
