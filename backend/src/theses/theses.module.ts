import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity.js';
import { TesisTutor } from './thesis-tutor.entity.js';
import { Tesis } from './thesis.entity.js';
import { AsesoresController } from './advisors.controller.js';
import { MiembroJurado } from './jury-member.entity.js';
import { JuradoService } from './jury.service.js';
import { TesisController } from './theses.controller.js';
import { TesisService } from './theses.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Tesis, TesisTutor, MiembroJurado, User])],
  controllers: [TesisController, AsesoresController],
  providers: [TesisService, JuradoService],
  exports: [TesisService],
})
export class TesisModule {}
