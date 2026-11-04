import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsers1730000000000 implements MigrationInterface {
  name = 'CreateUsers1730000000000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "user_role" AS ENUM ('universitario', 'docente', 'jurado', 'administrador')`);
    await q.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "firebase_uid" varchar(128) NOT NULL,
        "email" varchar(255) NOT NULL,
        "name" varchar(200) NOT NULL,
        "role" "user_role" NOT NULL DEFAULT 'universitario',
        "active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "pk_users" PRIMARY KEY ("id"),
        CONSTRAINT "uq_users_firebase_uid" UNIQUE ("firebase_uid"),
        CONSTRAINT "uq_users_email" UNIQUE ("email")
      )
    `);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "users"`);
    await q.query(`DROP TYPE "user_role"`);
  }
}
