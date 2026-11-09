import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserLastAccess1730000011000 implements MigrationInterface {
  name = 'AddUserLastAccess1730000011000';

  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" ADD COLUMN "last_access_at" timestamptz`);
  }

  async down(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" DROP COLUMN "last_access_at"`);
  }
}
