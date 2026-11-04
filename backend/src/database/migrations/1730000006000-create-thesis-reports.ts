import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateThesisReports1730000006000 implements MigrationInterface {
  name = 'CreateThesisReports1730000006000';

  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE "thesis_reports" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "thesis_id" uuid NOT NULL,
        "version" int NOT NULL,
        "original_name" varchar(255) NOT NULL,
        "storage_key" varchar(300) NOT NULL,
        "mime_type" varchar(100) NOT NULL,
        "size_bytes" int NOT NULL,
        "comment" text NOT NULL DEFAULT '',
        "uploaded_by" uuid NOT NULL,
        CONSTRAINT "pk_thesis_reports" PRIMARY KEY ("id"),
        CONSTRAINT "uq_thesis_reports_version" UNIQUE ("thesis_id", "version"),
        CONSTRAINT "fk_thesis_reports_thesis" FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_thesis_reports_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "thesis_reports"`);
  }
}
