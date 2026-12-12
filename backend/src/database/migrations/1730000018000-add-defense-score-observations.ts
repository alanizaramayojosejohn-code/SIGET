import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDefenseScoreObservations1730000018000 implements MigrationInterface {
  name = 'AddDefenseScoreObservations1730000018000';

  async up(q: QueryRunner) {
    await q.query(`
      ALTER TABLE "defense_scores"
        ADD COLUMN "observations" text NOT NULL DEFAULT '',
        ADD CONSTRAINT "ck_defense_scores_observations" CHECK (char_length("observations") <= 500)
    `);
  }

  async down(q: QueryRunner) {
    await q.query(`
      ALTER TABLE "defense_scores"
        DROP CONSTRAINT "ck_defense_scores_observations",
        DROP COLUMN "observations"
    `);
  }
}
