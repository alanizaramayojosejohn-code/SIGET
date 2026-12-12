import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateStudentAdvisors1730000017000 implements MigrationInterface {
  name = 'CreateStudentAdvisors1730000017000';

  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE "student_advisors" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "student_id" uuid NOT NULL,
        "tutor_id" uuid NOT NULL,
        "role" "thesis_tutor_role" NOT NULL DEFAULT 'asesor',
        CONSTRAINT "pk_student_advisors" PRIMARY KEY ("id"),
        CONSTRAINT "uq_student_advisors_pair" UNIQUE ("student_id", "tutor_id"),
        CONSTRAINT "fk_student_advisors_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_student_advisors_tutor" FOREIGN KEY ("tutor_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await q.query(`CREATE INDEX "ix_student_advisors_tutor" ON "student_advisors" ("tutor_id")`);
    // Un estudiante tiene un único asesor principal, aun sin tesis registrada.
    await q.query(
      `CREATE UNIQUE INDEX "uq_student_advisors_asesor" ON "student_advisors" ("student_id") WHERE "role" = 'asesor'`,
    );
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "student_advisors"`);
  }
}
