import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity.js';
import { ThesisTutor } from './thesis-tutor.entity.js';
import { Thesis } from './thesis.entity.js';
import { ThesesController } from './theses.controller.js';
import { ThesesService } from './theses.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Thesis, ThesisTutor, User])],
  controllers: [ThesesController],
  providers: [ThesesService],
})
export class ThesesModule {}
