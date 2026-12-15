import type { MigrationInterface, QueryRunner } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * Carreras y menciones que ofrece la Facultad Nacional de Ingeniería (UTO) en Sistemas e Informática.
 * Fuente: https://www.fni.uto.edu.bo/index.php/carreras/ing-sistemas
 */
export const CARRERAS_FNI: { nombre: string; menciones: string[] }[] = [
  {
    nombre: 'Ingeniería de Sistemas',
    menciones: [
      'Dirección y Gestión de Sistemas Empresariales',
      'Gestión de la Información',
      'Modelamiento y Optimización de Recursos - Procesos',
    ],
  },
  {
    nombre: 'Ingeniería Informática',
    menciones: ['Desarrollo de Software', 'Telemática'],
  },
];

export class CreateCareers1730000024000 implements MigrationInterface {
  name = 'CreateCareers1730000024000';

  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE "careers" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "name" varchar(120) NOT NULL,
        "active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "pk_careers" PRIMARY KEY ("id"),
        CONSTRAINT "uq_careers_name" UNIQUE ("name")
      )
    `);
    await q.query(`
      CREATE TABLE "career_mentions" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "career_id" uuid NOT NULL,
        "name" varchar(120) NOT NULL,
        "active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "pk_career_mentions" PRIMARY KEY ("id"),
        CONSTRAINT "fk_career_mentions_career" FOREIGN KEY ("career_id") REFERENCES "careers" ("id") ON DELETE CASCADE,
        CONSTRAINT "uq_career_mentions_name" UNIQUE ("career_id", "name")
      )
    `);

    for (const carrera of CARRERAS_FNI) {
      const carreraId = uuidv7();
      await q.query(`INSERT INTO "careers" ("id", "name") VALUES ($1, $2)`, [carreraId, carrera.nombre]);
      for (const mencion of carrera.menciones) {
        await q.query(`INSERT INTO "career_mentions" ("id", "career_id", "name") VALUES ($1, $2, $3)`, [
          uuidv7(),
          carreraId,
          mencion,
        ]);
      }
    }
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "career_mentions"`);
    await q.query(`DROP TABLE "careers"`);
  }
}
