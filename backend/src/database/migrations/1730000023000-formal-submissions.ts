import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Separa el trabajo en borrador del envío formal:
 *  - los avances (`document_advances`) son borradores que revisa el tutor;
 *  - cada envío de perfil o proyecto a los tribunales es una fila de `formal_submissions`
 *    (versionada, apuntando al avance que se envía);
 *  - los votos de los tribunales pasan a `submission_votes`, ligados al envío.
 * El paso de aprobación del tutor sobre la etapa desaparece: el tutor aprueba el avance.
 */
export class FormalSubmissions1730000023000 implements MigrationInterface {
  name = 'FormalSubmissions1730000023000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "submission_status" AS ENUM ('en_designacion','en_revision_jurado','observado','aprobado')`);

    await q.query(`
      CREATE TABLE "formal_submissions" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "document_id" uuid NOT NULL,
        "version" int NOT NULL,
        "advance_id" uuid NOT NULL,
        "status" "submission_status" NOT NULL,
        "sent_by" uuid NOT NULL,
        CONSTRAINT "pk_formal_submissions" PRIMARY KEY ("id"),
        CONSTRAINT "uq_formal_submissions_version" UNIQUE ("document_id", "version"),
        CONSTRAINT "fk_formal_submissions_document" FOREIGN KEY ("document_id") REFERENCES "thesis_documents"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_formal_submissions_advance" FOREIGN KEY ("advance_id") REFERENCES "document_advances"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_formal_submissions_sender" FOREIGN KEY ("sent_by") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_formal_submissions_document" ON "formal_submissions" ("document_id")`);

    await q.query(`
      CREATE TABLE "submission_votes" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "submission_id" uuid NOT NULL,
        "actor_id" uuid NOT NULL,
        "decision" "decision_kind" NOT NULL,
        "comment" text NOT NULL DEFAULT '',
        CONSTRAINT "pk_submission_votes" PRIMARY KEY ("id"),
        CONSTRAINT "uq_submission_votes_actor" UNIQUE ("submission_id", "actor_id"),
        CONSTRAINT "fk_submission_votes_submission" FOREIGN KEY ("submission_id") REFERENCES "formal_submissions"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_submission_votes_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_submission_votes_submission" ON "submission_votes" ("submission_id")`);

    // Lo que ya estaba con coordinación o con el tribunal pasa a ser el primer envío formal.
    await q.query(`
      INSERT INTO "formal_submissions" ("id", "document_id", "version", "advance_id", "status", "sent_by")
      SELECT gen_random_uuid(), d."id", 1, d."approved_advance_id",
             (CASE d."status"::text
                WHEN 'en_designacion' THEN 'en_designacion'
                WHEN 'en_revision_jurado' THEN 'en_revision_jurado'
                WHEN 'aprobado_jurado' THEN 'aprobado'
                ELSE 'observado'
              END)::"submission_status",
             a."uploaded_by"
        FROM "thesis_documents" d
        JOIN "document_advances" a ON a."id" = d."approved_advance_id"
       WHERE d."approved_advance_id" IS NOT NULL
         AND d."status"::text IN ('en_designacion','en_revision_jurado','aprobado_jurado','observado_jurado')
    `);
    await q.query(`
      INSERT INTO "submission_votes" ("id", "submission_id", "actor_id", "decision", "comment")
      SELECT gen_random_uuid(), s."id", v."actor_id", v."decision", v."comment"
        FROM "document_decisions" v
        JOIN "formal_submissions" s ON s."advance_id" = v."advance_id"
       WHERE v."stage" = 'jurado'
    `);

    await q.query(`DROP TABLE "document_decisions"`);
    await q.query(`DROP TYPE "decision_stage"`);

    // Estados del documento sin los pasos del tutor.
    await q.query(`ALTER TABLE "thesis_documents" ALTER COLUMN "status" DROP DEFAULT`);
    await q.query(`ALTER TYPE "document_status" RENAME TO "document_status_old"`);
    await q.query(
      `CREATE TYPE "document_status" AS ENUM ('en_desarrollo','en_designacion','en_revision_jurado','aprobado_jurado','observado_jurado')`,
    );
    await q.query(`
      ALTER TABLE "thesis_documents" ALTER COLUMN "status" TYPE "document_status"
      USING (CASE WHEN "status"::text IN ('en_revision_tutor','observado_tutor','aprobado_tutor') THEN 'en_desarrollo' ELSE "status"::text END)::"document_status"
    `);
    await q.query(`ALTER TABLE "thesis_documents" ALTER COLUMN "status" SET DEFAULT 'en_desarrollo'`);
    await q.query(`DROP TYPE "document_status_old"`);
  }

  async down() {
    throw new Error('Migración irreversible: reemplaza los dictámenes por envíos formales y votos.');
  }
}
