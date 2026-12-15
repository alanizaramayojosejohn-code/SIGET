import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * El tribunal ya no tiene cargos (presidente, secretario, vocal) y la defensa se califica con una
 * sola nota final de 0 a 100 en lugar de tres notas sobre 20 promediadas. Se aprueba con 51.
 */
export class JuryWithoutRolesAndFinalGrade1730000026000 implements MigrationInterface {
  name = 'JuryWithoutRolesAndFinalGrade1730000026000';

  async up(q: QueryRunner) {
    // Tribunal sin cargos.
    await q.query(`ALTER TABLE "jury_members" DROP CONSTRAINT "uq_jury_members_role"`);
    await q.query(`ALTER TABLE "jury_members" DROP COLUMN "role"`);
    await q.query(`DROP TYPE "jury_role"`);

    // Una sola calificación final, con observaciones y quién la registró.
    await q.query(`ALTER TABLE "defenses" DROP CONSTRAINT "ck_defenses_final_score"`);
    await q.query(`ALTER TABLE "defenses" DROP CONSTRAINT "ck_defenses_closed"`);

    // Las actas ya cerradas conservan su resultado; su nota pasa de la escala de 20 a la de 100.
    await q.query(`ALTER TABLE "defenses" ALTER COLUMN "final_score" TYPE numeric(5,1)`);
    await q.query(`UPDATE "defenses" SET "final_score" = "final_score" * 5 WHERE "final_score" IS NOT NULL`);
    await q.query(
      `UPDATE "defenses" SET "result" = CASE WHEN "final_score" >= 51 THEN 'aprobado'::"defense_result" ELSE 'desaprobado'::"defense_result" END WHERE "final_score" IS NOT NULL`,
    );

    await q.query(`
      ALTER TABLE "defenses"
        ADD COLUMN "final_observations" text NOT NULL DEFAULT '',
        ADD COLUMN "graded_by" uuid,
        ADD CONSTRAINT "fk_defenses_graded_by" FOREIGN KEY ("graded_by") REFERENCES "users"("id") ON DELETE RESTRICT,
        ADD CONSTRAINT "ck_defenses_final_observations" CHECK (char_length("final_observations") <= 500),
        ADD CONSTRAINT "ck_defenses_final_score" CHECK (final_score IS NULL OR (final_score >= 0 AND final_score <= 100)),
        ADD CONSTRAINT "ck_defenses_closed" CHECK (
          (closed_at IS NULL AND final_score IS NULL AND result IS NULL)
          OR (closed_at IS NOT NULL AND final_score IS NOT NULL AND result IS NOT NULL AND status = 'realizada')
        )
    `);

    await q.query(`DROP TABLE "defense_scores"`);
  }

  async down(q: QueryRunner) {
    await q.query(`
      CREATE TABLE "defense_scores" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "defense_id" uuid NOT NULL,
        "juror_id" uuid NOT NULL,
        "score" numeric(4,1) NOT NULL,
        "observations" text NOT NULL DEFAULT '',
        CONSTRAINT "pk_defense_scores" PRIMARY KEY ("id"),
        CONSTRAINT "uq_defense_scores_juror" UNIQUE ("defense_id", "juror_id"),
        CONSTRAINT "fk_defense_scores_defense" FOREIGN KEY ("defense_id") REFERENCES "defenses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_defense_scores_juror" FOREIGN KEY ("juror_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "ck_defense_scores_range" CHECK (score >= 0 AND score <= 20),
        CONSTRAINT "ck_defense_scores_observations" CHECK (char_length("observations") <= 500)
      )
    `);

    await q.query(`
      ALTER TABLE "defenses"
        DROP CONSTRAINT "ck_defenses_closed",
        DROP CONSTRAINT "ck_defenses_final_score",
        DROP CONSTRAINT "ck_defenses_final_observations",
        DROP CONSTRAINT "fk_defenses_graded_by",
        DROP COLUMN "graded_by",
        DROP COLUMN "final_observations"
    `);
    await q.query(`UPDATE "defenses" SET "final_score" = round("final_score" / 5, 1) WHERE "final_score" IS NOT NULL`);
    await q.query(`ALTER TABLE "defenses" ALTER COLUMN "final_score" TYPE numeric(4,1)`);
    await q.query(
      `UPDATE "defenses" SET "result" = CASE WHEN "final_score" >= 11 THEN 'aprobado'::"defense_result" ELSE 'desaprobado'::"defense_result" END WHERE "final_score" IS NOT NULL`,
    );
    await q.query(`
      ALTER TABLE "defenses"
        ADD CONSTRAINT "ck_defenses_final_score" CHECK (final_score IS NULL OR (final_score >= 0 AND final_score <= 20)),
        ADD CONSTRAINT "ck_defenses_closed" CHECK (
          (closed_at IS NULL AND final_score IS NULL AND result IS NULL)
          OR (closed_at IS NOT NULL AND final_score IS NOT NULL AND result IS NOT NULL AND status = 'realizada')
        )
    `);

    await q.query(`CREATE TYPE "jury_role" AS ENUM ('presidente','secretario','vocal')`);
    await q.query(`ALTER TABLE "jury_members" ADD COLUMN "role" "jury_role"`);
    await q.query(`
      UPDATE "jury_members" jm SET "role" = (ARRAY['presidente','secretario','vocal'])[r.n]::"jury_role"
        FROM (SELECT id, row_number() OVER (PARTITION BY thesis_id ORDER BY id) AS n FROM "jury_members") r
       WHERE r.id = jm.id AND r.n <= 3
    `);
    await q.query(`ALTER TABLE "jury_members" ALTER COLUMN "role" SET NOT NULL`);
    await q.query(`ALTER TABLE "jury_members" ADD CONSTRAINT "uq_jury_members_role" UNIQUE ("thesis_id", "role")`);
  }
}
