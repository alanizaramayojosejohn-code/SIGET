import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Un usuario pre-registrado por el administrador aún no tiene cuenta de Firebase: `firebase_uid` queda vacío hasta su primer ingreso. */
export class UsersPreregistration1730000012000 implements MigrationInterface {
  name = 'UsersPreregistration1730000012000';

  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" ALTER COLUMN "firebase_uid" DROP NOT NULL`);
  }

  async down(q: QueryRunner) {
    await q.query(`DELETE FROM "users" WHERE "firebase_uid" IS NULL`);
    await q.query(`ALTER TABLE "users" ALTER COLUMN "firebase_uid" SET NOT NULL`);
  }
}
