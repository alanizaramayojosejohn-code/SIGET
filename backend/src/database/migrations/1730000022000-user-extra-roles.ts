import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Un usuario puede tener más de un rol (p. ej. docente y jurado): `role` es el principal y `extra_roles` los demás. */
export class UserExtraRoles1730000022000 implements MigrationInterface {
  name = 'UserExtraRoles1730000022000';

  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" ADD COLUMN "extra_roles" "user_role"[] NOT NULL DEFAULT '{}'`);
  }

  async down(q: QueryRunner) {
    await q.query(`ALTER TABLE "users" DROP COLUMN "extra_roles"`);
  }
}
