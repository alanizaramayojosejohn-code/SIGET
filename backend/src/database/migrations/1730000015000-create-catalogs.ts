import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCatalogs1730000015000 implements MigrationInterface {
  name = 'CreateCatalogs1730000015000';

  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE "research_lines" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "name" varchar(120) NOT NULL,
        "active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "pk_research_lines" PRIMARY KEY ("id")
      )
    `);
    // Sin duplicados que solo difieran en mayúsculas o espacios.
    await q.query(`CREATE UNIQUE INDEX "ux_research_lines_name" ON "research_lines" (lower(btrim("name")))`);

    await q.query(`
      CREATE TABLE "academic_periods" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "code" varchar(8) NOT NULL,
        "starts_on" date NOT NULL,
        "ends_on" date NOT NULL,
        "current" boolean NOT NULL DEFAULT false,
        CONSTRAINT "pk_academic_periods" PRIMARY KEY ("id"),
        CONSTRAINT "uq_academic_periods_code" UNIQUE ("code"),
        CONSTRAINT "ck_academic_periods_code" CHECK ("code" ~ '^[0-9]{4}-(I|II)$'),
        CONSTRAINT "ck_academic_periods_dates" CHECK ("ends_on" > "starts_on")
      )
    `);
    // Un solo periodo vigente a la vez.
    await q.query(`CREATE UNIQUE INDEX "ux_academic_periods_current" ON "academic_periods" ("current") WHERE "current"`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "academic_periods"`);
    await q.query(`DROP TABLE "research_lines"`);
  }
}
