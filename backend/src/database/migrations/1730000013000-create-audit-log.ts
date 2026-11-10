import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuditLog1730000013000 implements MigrationInterface {
  name = 'CreateAuditLog1730000013000';

  async up(q: QueryRunner) {
    await q.query(`CREATE TYPE "audit_action" AS ENUM ('create','update','delete')`);
    await q.query(`
      CREATE TABLE "audit_log" (
        "id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "entity" varchar(60) NOT NULL,
        "entity_id" uuid NOT NULL,
        "thesis_id" uuid,
        "action" "audit_action" NOT NULL,
        "actor_id" uuid,
        "changes" jsonb NOT NULL,
        CONSTRAINT "pk_audit_log" PRIMARY KEY ("id"),
        CONSTRAINT "fk_audit_log_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await q.query(`CREATE INDEX "ix_audit_log_thesis" ON "audit_log" ("thesis_id", "created_at")`);
    await q.query(`CREATE INDEX "ix_audit_log_entity" ON "audit_log" ("entity", "entity_id")`);
    await q.query(`CREATE INDEX "ix_audit_log_actor" ON "audit_log" ("actor_id")`);
    // Historial inmutable: no se permite editar ni borrar filas.
    await q.query(`
      CREATE FUNCTION "audit_log_immutable"() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'audit_log es solo de inserción';
      END;
      $$ LANGUAGE plpgsql
    `);
    await q.query(
      `CREATE TRIGGER "trg_audit_log_immutable" BEFORE UPDATE OR DELETE ON "audit_log" FOR EACH ROW WHEN (pg_trigger_depth() = 0) EXECUTE FUNCTION "audit_log_immutable"()`,
    );
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "audit_log"`);
    await q.query(`DROP FUNCTION "audit_log_immutable"()`);
    await q.query(`DROP TYPE "audit_action"`);
  }
}
