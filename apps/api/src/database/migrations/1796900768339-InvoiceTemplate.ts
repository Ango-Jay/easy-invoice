import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InvoiceTemplate1796900768339 implements MigrationInterface {
  name = 'InvoiceTemplate1796900768339';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invoices" ADD "templateId" character varying(32) NOT NULL DEFAULT 'minimal'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "templateId"`);
  }
}
