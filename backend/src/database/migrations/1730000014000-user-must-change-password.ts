import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Las cuentas creadas en lote nacen con una contraseña provisional: deben cambiarla en su primer ingreso. */
export class UserMustChangePassword1730000014000 implements MigrationInterface {
  name = 'UserMustChangePassword1730000014000';

  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" ADD COLUMN "must_change_password" boolean NOT NULL DEFAULT false`);
  }

  async down(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" DROP COLUMN "must_change_password"`);
  }
}
