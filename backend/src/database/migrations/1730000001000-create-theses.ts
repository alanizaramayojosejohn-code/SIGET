import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTheses1730000001000 implements MigrationInterface {
  name = 'CreateTheses1730000001000';

  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" ADD COLUMN "student_code" varchar(20), ADD COLUMN "area" varchar(120)`);
    await q.query(`ALTER TABLE "users" ADD CONSTRAINT "uq_users_student_code" UNIQUE ("student_code")`);

    await q.query(`CREATE TYPE "thesis_status" AS ENUM ('propuesta','observada','tema_aprobado','en_desarrollo','en_revision','jurado','sustentacion','aprobada','desaprobada','archivada')`);
    await q.query(`CREATE TYPE "thesis_modality" AS ENUM ('tesis','trabajo_investigacion','suficiencia_profesional')`);
    await q.query(`CREATE TYPE "thesis_tutor_role" AS ENUM ('asesor','coasesor','metodologo')`);
    await q.query(`CREATE SEQUENCE "thesis_code_seq" START 1`);

    await q.query(`
      CREATE TABLE "theses" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "code" varchar(20) NOT NULL,
        "title" varchar(500) NOT NULL,
        "line" varchar(120) NOT NULL,
        "modality" "thesis_modality" NOT NULL,
        "status" "thesis_status" NOT NULL DEFAULT 'propuesta',
        "period" varchar(10) NOT NULL,
        "student_id" uuid NOT NULL,
        CONSTRAINT "pk_theses" PRIMARY KEY ("id"),
        CONSTRAINT "uq_theses_code" UNIQUE ("code"),
        CONSTRAINT "uq_theses_student" UNIQUE ("student_id"),
        CONSTRAINT "fk_theses_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_theses_status" ON "theses" ("status")`);

    await q.query(`
      CREATE TABLE "thesis_tutors" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "thesis_id" uuid NOT NULL,
        "tutor_id" uuid NOT NULL,
        "role" "thesis_tutor_role" NOT NULL,
        CONSTRAINT "pk_thesis_tutors" PRIMARY KEY ("id"),
        CONSTRAINT "uq_thesis_tutors_pair" UNIQUE ("thesis_id", "tutor_id"),
        CONSTRAINT "fk_thesis_tutors_thesis" FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_thesis_tutors_tutor" FOREIGN KEY ("tutor_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_thesis_tutors_tutor" ON "thesis_tutors" ("tutor_id")`);
    // Una tesis tiene un único asesor principal.
    await q.query(`CREATE UNIQUE INDEX "uq_thesis_tutors_asesor" ON "thesis_tutors" ("thesis_id") WHERE "role" = 'asesor'`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "thesis_tutors"`);
    await q.query(`DROP TABLE "theses"`);
    await q.query(`DROP SEQUENCE "thesis_code_seq"`);
    await q.query(`DROP TYPE "thesis_tutor_role"`);
    await q.query(`DROP TYPE "thesis_modality"`);
    await q.query(`DROP TYPE "thesis_status"`);
    await q.query(`ALTER TABLE "users" DROP CONSTRAINT "uq_users_student_code"`);
    await q.query(`ALTER TABLE "users" DROP COLUMN "area", DROP COLUMN "student_code"`);
  }
}
