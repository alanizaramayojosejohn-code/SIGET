import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Rediseño del proceso del proyecto de grado:
 *  - el estudiante gana carrera y mención; la tesis gana descripción del tema;
 *  - el documento admite `en_designacion` (perfil listo, a la espera del administrador) y
 *    `rechazado_jurado` pasa a ser `observado_jurado`; el tribunal decide aprobado/observado;
 *  - cada avance lleva su estado de revisión (lo cierra el tutor);
 *  - se eliminan las entregas/revisiones de tareas, el informe final y las evaluaciones con
 *    rúbrica: todo se maneja como avances de los documentos de etapa.
 */
export class ProjectProcessRedesign1730000021000 implements MigrationInterface {
  name = 'ProjectProcessRedesign1730000021000';

  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" ADD COLUMN "career" varchar(120)`);
    await q.query(`ALTER TABLE "users" ADD COLUMN "mention" varchar(120)`);
    await q.query(`ALTER TABLE "theses" ADD COLUMN "description" text NOT NULL DEFAULT ''`);
    await q.query(`ALTER TABLE "theses" ADD COLUMN "topic_feedback" text NOT NULL DEFAULT ''`);

    // Enum de estados del documento: se recrea porque Postgres no permite quitar valores.
    await q.query(`ALTER TABLE "thesis_documents" ALTER COLUMN "status" DROP DEFAULT`);
    await q.query(`ALTER TYPE "document_status" RENAME TO "document_status_old"`);
    await q.query(
      `CREATE TYPE "document_status" AS ENUM ('en_desarrollo','en_revision_tutor','observado_tutor','aprobado_tutor','en_designacion','en_revision_jurado','aprobado_jurado','observado_jurado')`,
    );
    await q.query(`
      ALTER TABLE "thesis_documents" ALTER COLUMN "status" TYPE "document_status"
      USING (CASE "status"::text WHEN 'rechazado_jurado' THEN 'observado_jurado' ELSE "status"::text END)::"document_status"
    `);
    await q.query(`ALTER TABLE "thesis_documents" ALTER COLUMN "status" SET DEFAULT 'en_desarrollo'`);
    await q.query(`DROP TYPE "document_status_old"`);

    // Decisión del tribunal: aprobado u observado (el voto "rechazado" desaparece).
    await q.query(`UPDATE "document_decisions" SET "decision" = 'observado' WHERE "decision" = 'rechazado'`);
    await q.query(`ALTER TYPE "decision_kind" RENAME TO "decision_kind_old"`);
    await q.query(`CREATE TYPE "decision_kind" AS ENUM ('aprobado','observado')`);
    await q.query(`
      ALTER TABLE "document_decisions" ALTER COLUMN "decision" TYPE "decision_kind"
      USING "decision"::text::"decision_kind"
    `);
    await q.query(`DROP TYPE "decision_kind_old"`);

    // Revisión de cada avance por el tutor.
    await q.query(`CREATE TYPE "advance_review_status" AS ENUM ('pendiente','revisado','observado')`);
    await q.query(`ALTER TABLE "document_advances" ADD COLUMN "review_status" "advance_review_status" NOT NULL DEFAULT 'pendiente'`);
    await q.query(`ALTER TABLE "document_advances" ADD COLUMN "reviewed_by" uuid`);
    await q.query(`ALTER TABLE "document_advances" ADD COLUMN "reviewed_at" timestamptz`);
    await q.query(`
      ALTER TABLE "document_advances"
        ADD CONSTRAINT "fk_document_advances_reviewer"
        FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL
    `);

    // Módulos que desaparecen.
    await q.query(`DROP TABLE "evaluation_observations"`);
    await q.query(`DROP TABLE "evaluations"`);
    await q.query(`DROP TYPE "evaluation_verdict"`);
    await q.query(`DROP TABLE "thesis_reports"`);
    await q.query(`DROP TABLE "observations"`);
    await q.query(`DROP TABLE "reviews"`);
    await q.query(`DROP TYPE "review_decision"`);
    await q.query(`DROP TABLE "submissions"`);
  }

  async down() {
    throw new Error('Migración irreversible: elimina las tablas de entregas, informes y evaluaciones.');
  }
}
