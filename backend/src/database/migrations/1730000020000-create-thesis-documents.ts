import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Documentos de etapa (`perfil` y `proyecto`), sus avances versionados, las observaciones
 * ancladas y los dictámenes del tutor y del jurado.
 */
export class CreateThesisDocuments1730000020000 implements MigrationInterface {
  name = 'CreateThesisDocuments1730000020000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "document_type" AS ENUM ('perfil','proyecto')`);
    await q.query(
      `CREATE TYPE "document_status" AS ENUM ('en_desarrollo','en_revision_tutor','observado_tutor','aprobado_tutor','en_revision_jurado','aprobado_jurado','rechazado_jurado')`,
    );
    await q.query(`CREATE TYPE "advance_origin" AS ENUM ('programada','libre')`);
    await q.query(`CREATE TYPE "observation_kind" AS ENUM ('general','anclada')`);
    await q.query(`CREATE TYPE "observation_status" AS ENUM ('abierta','atendida','resuelta','descartada')`);
    await q.query(`CREATE TYPE "decision_stage" AS ENUM ('tutor','jurado')`);
    await q.query(`CREATE TYPE "decision_kind" AS ENUM ('aprobado','observado','rechazado')`);

    await q.query(`
      CREATE TABLE "thesis_documents" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "thesis_id" uuid NOT NULL,
        "type" "document_type" NOT NULL,
        "status" "document_status" NOT NULL DEFAULT 'en_desarrollo',
        "current_version" int NOT NULL DEFAULT 0,
        "approved_advance_id" uuid,
        CONSTRAINT "pk_thesis_documents" PRIMARY KEY ("id"),
        CONSTRAINT "uq_thesis_documents_stage" UNIQUE ("thesis_id", "type"),
        CONSTRAINT "fk_thesis_documents_thesis" FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE CASCADE
      )
    `);
    await q.query(`CREATE INDEX "ix_thesis_documents_thesis" ON "thesis_documents" ("thesis_id")`);

    await q.query(`
      CREATE TABLE "document_advances" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "document_id" uuid NOT NULL,
        "version" int NOT NULL,
        "original_name" varchar(255) NOT NULL,
        "storage_key" varchar(300) NOT NULL,
        "mime_type" varchar(100) NOT NULL,
        "size_bytes" int NOT NULL,
        "comment" text NOT NULL DEFAULT '',
        "origen" "advance_origin" NOT NULL DEFAULT 'libre',
        "task_id" uuid,
        "uploaded_by" uuid NOT NULL,
        CONSTRAINT "pk_document_advances" PRIMARY KEY ("id"),
        CONSTRAINT "uq_document_advances_version" UNIQUE ("document_id", "version"),
        CONSTRAINT "fk_document_advances_document" FOREIGN KEY ("document_id") REFERENCES "thesis_documents"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_document_advances_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_document_advances_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_document_advances_document" ON "document_advances" ("document_id")`);

    await q.query(`
      ALTER TABLE "thesis_documents"
        ADD CONSTRAINT "fk_thesis_documents_approved_advance"
        FOREIGN KEY ("approved_advance_id") REFERENCES "document_advances"("id") ON DELETE SET NULL
    `);

    await q.query(`
      CREATE TABLE "advance_observations" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "advance_id" uuid NOT NULL,
        "document_id" uuid NOT NULL,
        "author_id" uuid NOT NULL,
        "detail" text NOT NULL,
        "kind" "observation_kind" NOT NULL DEFAULT 'general',
        "page" int,
        "anchor" jsonb,
        "blocking" boolean NOT NULL DEFAULT true,
        "status" "observation_status" NOT NULL DEFAULT 'abierta',
        "reply" text NOT NULL DEFAULT '',
        "replied_at" timestamptz,
        "resolved_by" uuid,
        "resolved_at" timestamptz,
        CONSTRAINT "pk_advance_observations" PRIMARY KEY ("id"),
        CONSTRAINT "fk_advance_observations_advance" FOREIGN KEY ("advance_id") REFERENCES "document_advances"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_advance_observations_document" FOREIGN KEY ("document_id") REFERENCES "thesis_documents"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_advance_observations_author" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_advance_observations_resolver" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await q.query(`CREATE INDEX "ix_advance_observations_advance" ON "advance_observations" ("advance_id")`);
    await q.query(`CREATE INDEX "ix_advance_observations_document" ON "advance_observations" ("document_id")`);

    await q.query(`
      CREATE TABLE "document_decisions" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "document_id" uuid NOT NULL,
        "advance_id" uuid NOT NULL,
        "stage" "decision_stage" NOT NULL,
        "decision" "decision_kind" NOT NULL,
        "comment" text NOT NULL DEFAULT '',
        "actor_id" uuid NOT NULL,
        CONSTRAINT "pk_document_decisions" PRIMARY KEY ("id"),
        CONSTRAINT "uq_document_decisions_vote" UNIQUE ("advance_id", "stage", "actor_id"),
        CONSTRAINT "fk_document_decisions_document" FOREIGN KEY ("document_id") REFERENCES "thesis_documents"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_document_decisions_advance" FOREIGN KEY ("advance_id") REFERENCES "document_advances"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_document_decisions_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_document_decisions_document" ON "document_decisions" ("document_id")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "document_decisions"`);
    await q.query(`DROP TABLE "advance_observations"`);
    await q.query(`ALTER TABLE "thesis_documents" DROP CONSTRAINT "fk_thesis_documents_approved_advance"`);
    await q.query(`DROP TABLE "document_advances"`);
    await q.query(`DROP TABLE "thesis_documents"`);
    await q.query(`DROP TYPE "decision_kind"`);
    await q.query(`DROP TYPE "decision_stage"`);
    await q.query(`DROP TYPE "observation_status"`);
    await q.query(`DROP TYPE "observation_kind"`);
    await q.query(`DROP TYPE "advance_origin"`);
    await q.query(`DROP TYPE "document_status"`);
    await q.query(`DROP TYPE "document_type"`);
  }
}
