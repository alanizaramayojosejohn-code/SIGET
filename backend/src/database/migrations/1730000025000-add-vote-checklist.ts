import type { MigrationInterface, QueryRunner } from 'typeorm';

/** El voto del tribunal sobre un perfil lleva el formulario de evaluación (checklist) que lo respalda. */
export class AddVoteChecklist1730000025000 implements MigrationInterface {
  name = 'AddVoteChecklist1730000025000';

  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "submission_votes" ADD COLUMN "checklist" jsonb`);
  }

  async down(q: QueryRunner) {
    await q.query(`ALTER TABLE "submission_votes" DROP COLUMN "checklist"`);
  }
}
