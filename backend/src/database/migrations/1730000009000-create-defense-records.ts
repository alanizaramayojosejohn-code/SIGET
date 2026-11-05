import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDefenseRecords1730000009000 implements MigrationInterface {
  name = 'CreateDefenseRecords1730000009000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "defense_result" AS ENUM ('aprobado','desaprobado')`);
    await q.query(`
      ALTER TABLE "defenses"
        ADD COLUMN "closed_at" timestamptz,
        ADD COLUMN "final_score" numeric(4,1),
        ADD COLUMN "result" "defense_result",
        -- El acta se cierra con su nota final y su resultado, y solo si la sustentación ya se realizó.
        ADD CONSTRAINT "ck_defenses_closed" CHECK (
          (closed_at IS NULL AND final_score IS NULL AND result IS NULL)
          OR (closed_at IS NOT NULL AND final_score IS NOT NULL AND result IS NOT NULL AND status = 'realizada')
        ),
        ADD CONSTRAINT "ck_defenses_final_score" CHECK (final_score IS NULL OR (final_score >= 0 AND final_score <= 20))
    `);

    await q.query(`
      CREATE TABLE "defense_scores" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "defense_id" uuid NOT NULL,
        "juror_id" uuid NOT NULL,
        "score" numeric(4,1) NOT NULL,
        CONSTRAINT "pk_defense_scores" PRIMARY KEY ("id"),
        CONSTRAINT "uq_defense_scores_juror" UNIQUE ("defense_id", "juror_id"),
        CONSTRAINT "fk_defense_scores_defense" FOREIGN KEY ("defense_id") REFERENCES "defenses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_defense_scores_juror" FOREIGN KEY ("juror_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "ck_defense_scores_range" CHECK (score >= 0 AND score <= 20)
      )
    `);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "defense_scores"`);
    await q.query(`ALTER TABLE "defenses" DROP CONSTRAINT "ck_defenses_final_score", DROP CONSTRAINT "ck_defenses_closed"`);
    await q.query(`ALTER TABLE "defenses" DROP COLUMN "result", DROP COLUMN "final_score", DROP COLUMN "closed_at"`);
    await q.query(`DROP TYPE "defense_result"`);
  }
}
