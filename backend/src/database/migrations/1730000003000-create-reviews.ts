import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReviews1730000003000 implements MigrationInterface {
  name = 'CreateReviews1730000003000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "review_decision" AS ENUM ('aprobado','observado')`);

    await q.query(`
      CREATE TABLE "reviews" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "task_id" uuid NOT NULL,
        "submission_id" uuid NOT NULL,
        "reviewer_id" uuid NOT NULL,
        "decision" "review_decision" NOT NULL,
        "comment" text NOT NULL DEFAULT '',
        CONSTRAINT "pk_reviews" PRIMARY KEY ("id"),
        CONSTRAINT "fk_reviews_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_reviews_submission" FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_reviews_reviewer" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        -- Una versión se revisa una sola vez.
        CONSTRAINT "uq_reviews_submission" UNIQUE ("submission_id")
      )
    `);
    await q.query(`CREATE INDEX "ix_reviews_task" ON "reviews" ("task_id")`);

    await q.query(`
      CREATE TABLE "observations" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "review_id" uuid NOT NULL,
        "task_id" uuid NOT NULL,
        "detail" text NOT NULL,
        "resolved" boolean NOT NULL DEFAULT false,
        "resolved_at" timestamptz,
        CONSTRAINT "pk_observations" PRIMARY KEY ("id"),
        CONSTRAINT "fk_observations_review" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_observations_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE
      )
    `);
    await q.query(`CREATE INDEX "ix_observations_task" ON "observations" ("task_id")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "observations"`);
    await q.query(`DROP TABLE "reviews"`);
    await q.query(`DROP TYPE "review_decision"`);
  }
}
