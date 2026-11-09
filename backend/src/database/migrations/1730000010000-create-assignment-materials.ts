import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAssignmentMaterials1730000010000 implements MigrationInterface {
  name = 'CreateAssignmentMaterials1730000010000';

  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE "assignment_materials" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "assignment_id" uuid NOT NULL,
        "original_name" varchar(255) NOT NULL,
        "storage_key" varchar(300) NOT NULL,
        "mime_type" varchar(100) NOT NULL,
        "size_bytes" int NOT NULL,
        "kind" varchar(12) NOT NULL,
        CONSTRAINT "pk_assignment_materials" PRIMARY KEY ("id"),
        CONSTRAINT "ck_assignment_materials_kind" CHECK ("kind" IN ('documento','imagen')),
        CONSTRAINT "fk_assignment_materials_assignment" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE
      )
    `);
    await q.query(`CREATE INDEX "ix_assignment_materials_assignment" ON "assignment_materials" ("assignment_id")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "assignment_materials"`);
  }
}
