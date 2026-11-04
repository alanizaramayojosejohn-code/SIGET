import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateJury1730000005000 implements MigrationInterface {
  name = 'CreateJury1730000005000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "jury_role" AS ENUM ('presidente','secretario','vocal')`);
    await q.query(`
      CREATE TABLE "jury_members" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "thesis_id" uuid NOT NULL,
        "juror_id" uuid NOT NULL,
        "role" "jury_role" NOT NULL,
        CONSTRAINT "pk_jury_members" PRIMARY KEY ("id"),
        CONSTRAINT "uq_jury_members_juror" UNIQUE ("thesis_id", "juror_id"),
        CONSTRAINT "uq_jury_members_role" UNIQUE ("thesis_id", "role"),
        CONSTRAINT "fk_jury_members_thesis" FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_jury_members_juror" FOREIGN KEY ("juror_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_jury_members_juror" ON "jury_members" ("juror_id")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "jury_members"`);
    await q.query(`DROP TYPE "jury_role"`);
  }
}
