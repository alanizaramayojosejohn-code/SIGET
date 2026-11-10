import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotifications1730000016000 implements MigrationInterface {
  name = 'CreateNotifications1730000016000';

  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE "notifications" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "user_id" uuid NOT NULL,
        "kind" varchar(30) NOT NULL,
        "title" varchar(200) NOT NULL,
        "detail" varchar(500) NOT NULL DEFAULT '',
        "link" varchar(300),
        "read_at" timestamptz,
        CONSTRAINT "pk_notifications" PRIMARY KEY ("id"),
        CONSTRAINT "fk_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await q.query(`CREATE INDEX "ix_notifications_user_created" ON "notifications" ("user_id", "created_at" DESC)`);
    await q.query(`CREATE INDEX "ix_notifications_user_unread" ON "notifications" ("user_id") WHERE "read_at" IS NULL`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "notifications"`);
  }
}
