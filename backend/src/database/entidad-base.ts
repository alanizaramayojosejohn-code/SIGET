import { CreateDateColumn, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * Base de todas las entidades: clave primaria UUIDv7 (ordenable por tiempo de creación,
 * lo que mantiene los índices compactos) y marcas de creación/actualización.
 * El id se genera en la aplicación, así también funciona con `insert()` y bases sin `uuidv7()`.
 */
export abstract class EntidadBase {
  @PrimaryColumn('uuid')
  id: string = uuidv7();

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  actualizadoEn: Date;
}
