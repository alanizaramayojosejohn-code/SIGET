import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { FileStorage } from './file-storage.js';
import { LocalDiskStorage } from './local-disk.storage.js';

const uploads = MulterModule.registerAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    // Sin `dest`: multer guarda en memoria; el servicio decide dónde persistir.
    limits: { fileSize: config.get<number>('MAX_UPLOAD_MB')! * 1024 * 1024, files: 1 },
  }),
});

/** Almacenamiento de archivos y recepción de subidas (`multipart/form-data`) con su límite de tamaño. */
@Module({
  imports: [uploads],
  providers: [{ provide: FileStorage, useClass: LocalDiskStorage }],
  exports: [FileStorage, uploads],
})
export class StorageModule {}
