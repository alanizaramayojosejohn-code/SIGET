import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEvents1730000004000 implements MigrationInterface {
  name = 'CreateEvents1730000004000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "event_kind" AS ENUM ('reunion','hito')`);
    await q.query(`
      CREATE TABLE "events" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "kind" "event_kind" NOT NULL,
        "title" varchar(200) NOT NULL,
        "detail" text NOT NULL DEFAULT '',
        "starts_at" timestamptz NOT NULL,
        "location" varchar(200),
        "thesis_id" uuid,
        "created_by" uuid NOT NULL,
        CONSTRAINT "pk_events" PRIMARY KEY ("id"),
        CONSTRAINT "fk_events_thesis" FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_events_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT,
        -- Un hito es global (sin tesis); una reunión pertenece a una tesis.
        CONSTRAINT "ck_events_kind_thesis" CHECK (
          (kind = 'hito' AND thesis_id IS NULL) OR (kind = 'reunion' AND thesis_id IS NOT NULL)
        )
      )
    `);
    await q.query(`CREATE INDEX "ix_events_starts_at" ON "events" ("starts_at")`);
    await q.query(`CREATE INDEX "ix_events_thesis" ON "events" ("thesis_id")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "events"`);
    await q.query(`DROP TYPE "event_kind"`);
  }
}
