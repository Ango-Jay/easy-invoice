import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AuthSessions1796900768340 implements MigrationInterface {
  name = 'AuthSessions1796900768340';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "auth_sessions" ("id" uuid NOT NULL, "address" character varying(42) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "revokedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_auth_sessions_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_auth_sessions_address" ON "auth_sessions" ("address")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_auth_sessions_address"`);
    await queryRunner.query(`DROP TABLE "auth_sessions"`);
  }
}
