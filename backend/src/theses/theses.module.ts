import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity.js';
import { ThesisTutor } from './thesis-tutor.entity.js';
import { Thesis } from './thesis.entity.js';
import { AdvisorsController } from './advisors.controller.js';
import { JuryMember } from './jury-member.entity.js';
import { JuryService } from './jury.service.js';
import { ThesesController } from './theses.controller.js';
import { ThesesService } from './theses.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Thesis, ThesisTutor, JuryMember, User])],
  controllers: [ThesesController, AdvisorsController],
  providers: [ThesesService, JuryService],
  exports: [ThesesService],
})
export class ThesesModule {}
