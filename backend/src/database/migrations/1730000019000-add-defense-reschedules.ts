import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDefenseReschedules1730000019000 implements MigrationInterface {
  name = 'AddDefenseReschedules1730000019000';

  async up(q: QueryRunner) {
    await q.query(`
      ALTER TABLE "defenses"
        ADD COLUMN "reschedule_count" integer NOT NULL DEFAULT 0,
        -- Se pueden reprogramar como máximo dos veces; el servicio lo valida antes de guardar.
        ADD CONSTRAINT "ck_defenses_reschedules" CHECK ("reschedule_count" >= 0 AND "reschedule_count" <= 2)
    `);
  }

  async down(q: QueryRunner) {
    await q.query(`
      ALTER TABLE "defenses"
        DROP CONSTRAINT "ck_defenses_reschedules",
        DROP COLUMN "reschedule_count"
    `);
  }
}
