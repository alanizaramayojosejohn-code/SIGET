import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEvaluations1730000007000 implements MigrationInterface {
  name = 'CreateEvaluations1730000007000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "evaluation_verdict" AS ENUM ('aprobado','observado','desaprobado')`);
    await q.query(`
      CREATE TABLE "evaluations" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "thesis_id" uuid NOT NULL,
        "juror_id" uuid NOT NULL,
        "report_id" uuid NOT NULL,
        "scores" jsonb NOT NULL DEFAULT '{}',
        "verdict" "evaluation_verdict",
        "final_score" numeric(4,1),
        "submitted_at" timestamptz,
        CONSTRAINT "pk_evaluations" PRIMARY KEY ("id"),
        CONSTRAINT "uq_evaluations_round" UNIQUE ("thesis_id", "juror_id", "report_id"),
        CONSTRAINT "fk_evaluations_thesis" FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_evaluations_juror" FOREIGN KEY ("juror_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_evaluations_report" FOREIGN KEY ("report_id") REFERENCES "thesis_reports"("id") ON DELETE CASCADE,
        -- Un dictamen siempre lleva su nota final y su fecha; sin dictamen no hay ninguna de las dos.
        CONSTRAINT "ck_evaluations_verdict" CHECK (
          (verdict IS NULL AND final_score IS NULL AND submitted_at IS NULL)
          OR (verdict IS NOT NULL AND final_score IS NOT NULL AND submitted_at IS NOT NULL)
        ),
        CONSTRAINT "ck_evaluations_score_range" CHECK (final_score IS NULL OR (final_score >= 0 AND final_score <= 20))
      )
    `);
    await q.query(`CREATE INDEX "ix_evaluations_juror" ON "evaluations" ("juror_id")`);

    await q.query(`
      CREATE TABLE "evaluation_observations" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "evaluation_id" uuid NOT NULL,
        "detail" text NOT NULL,
        CONSTRAINT "pk_evaluation_observations" PRIMARY KEY ("id"),
        CONSTRAINT "fk_evaluation_observations_evaluation" FOREIGN KEY ("evaluation_id") REFERENCES "evaluations"("id") ON DELETE CASCADE
      )
    `);
    await q.query(`CREATE INDEX "ix_evaluation_observations_evaluation" ON "evaluation_observations" ("evaluation_id")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "evaluation_observations"`);
    await q.query(`DROP TABLE "evaluations"`);
    await q.query(`DROP TYPE "evaluation_verdict"`);
  }
}
