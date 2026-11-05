import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDefenses1730000008000 implements MigrationInterface {
  name = 'CreateDefenses1730000008000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "defense_mode" AS ENUM ('presencial','virtual')`);
    await q.query(`CREATE TYPE "defense_status" AS ENUM ('programada','realizada')`);
    await q.query(`
      CREATE TABLE "defenses" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "thesis_id" uuid NOT NULL,
        "starts_at" timestamptz NOT NULL,
        "mode" "defense_mode" NOT NULL,
        "place" varchar(200) NOT NULL,
        "note" text NOT NULL DEFAULT '',
        "status" "defense_status" NOT NULL DEFAULT 'programada',
        "held_at" timestamptz,
        "scheduled_by" uuid NOT NULL,
        CONSTRAINT "pk_defenses" PRIMARY KEY ("id"),
        CONSTRAINT "uq_defenses_thesis" UNIQUE ("thesis_id"),
        CONSTRAINT "fk_defenses_thesis" FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_defenses_scheduler" FOREIGN KEY ("scheduled_by") REFERENCES "users"("id") ON DELETE RESTRICT,
        -- Solo una sustentación realizada tiene fecha de realización.
        CONSTRAINT "ck_defenses_held" CHECK (
          (status = 'programada' AND held_at IS NULL) OR (status = 'realizada' AND held_at IS NOT NULL)
        )
      )
    `);
    await q.query(`CREATE INDEX "ix_defenses_starts_at" ON "defenses" ("starts_at")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "defenses"`);
    await q.query(`DROP TYPE "defense_status"`);
    await q.query(`DROP TYPE "defense_mode"`);
  }
}
