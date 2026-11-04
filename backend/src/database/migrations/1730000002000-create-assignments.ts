import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAssignments1730000002000 implements MigrationInterface {
  name = 'CreateAssignments1730000002000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "task_status" AS ENUM ('pendiente','entregado','observado','aprobado')`);

    await q.query(`
      CREATE TABLE "assignments" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "title" varchar(200) NOT NULL,
        "description" text NOT NULL DEFAULT '',
        "due_at" timestamptz NOT NULL,
        "created_by" uuid NOT NULL,
        CONSTRAINT "pk_assignments" PRIMARY KEY ("id"),
        CONSTRAINT "fk_assignments_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_assignments_creator" ON "assignments" ("created_by")`);

    await q.query(`
      CREATE TABLE "tasks" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "assignment_id" uuid NOT NULL,
        "thesis_id" uuid NOT NULL,
        "status" "task_status" NOT NULL DEFAULT 'pendiente',
        CONSTRAINT "pk_tasks" PRIMARY KEY ("id"),
        CONSTRAINT "uq_tasks_pair" UNIQUE ("assignment_id", "thesis_id"),
        CONSTRAINT "fk_tasks_assignment" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_tasks_thesis" FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_tasks_thesis" ON "tasks" ("thesis_id")`);

    await q.query(`
      CREATE TABLE "submissions" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "task_id" uuid NOT NULL,
        "version" int NOT NULL,
        "original_name" varchar(255) NOT NULL,
        "storage_key" varchar(300) NOT NULL,
        "mime_type" varchar(100) NOT NULL,
        "size_bytes" int NOT NULL,
        "comment" text NOT NULL DEFAULT '',
        "late" boolean NOT NULL DEFAULT false,
        "submitted_by" uuid NOT NULL,
        CONSTRAINT "pk_submissions" PRIMARY KEY ("id"),
        CONSTRAINT "uq_submissions_version" UNIQUE ("task_id", "version"),
        CONSTRAINT "fk_submissions_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_submissions_submitter" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "submissions"`);
    await q.query(`DROP TABLE "tasks"`);
    await q.query(`DROP TABLE "assignments"`);
    await q.query(`DROP TYPE "task_status"`);
  }
}
