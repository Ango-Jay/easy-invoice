import { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1796900768338 implements MigrationInterface {
  name = 'Init1796900768338';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(
      `CREATE TABLE "agent_keys" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(80) NOT NULL, "prefix" character varying(16) NOT NULL, "secretHash" character varying(64) NOT NULL, "createdBy" character varying(120) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "lastUsedAt" TIMESTAMP WITH TIME ZONE, "revokedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_67086ed5029554008a44376542a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_agent_keys_secret_hash" ON "agent_keys"  ("secretHash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "auth_nonces" ("nonce" character varying(96) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "consumedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a7080c443def2e46ba5c4b87f38" PRIMARY KEY ("nonce"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "invoices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "chainInvoiceId" numeric(78,0), "anchorStatus" character varying(16) NOT NULL DEFAULT 'pending', "issuerAddress" character varying(42) NOT NULL, "payerAddress" character varying(42), "invoiceNumber" character varying(64) NOT NULL, "customerName" character varying(200) NOT NULL, "document" jsonb NOT NULL, "documentHash" character varying(66) NOT NULL, "amount" numeric(78,0) NOT NULL, "dueDate" TIMESTAMP WITH TIME ZONE NOT NULL, "lateFeeBps" smallint NOT NULL, "createdBlock" numeric(78,0), "createTxHash" character varying(66), "publicToken" character varying(64) NOT NULL, "createdBy" character varying(120) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_668cef7c22a427fd822cc1be3ce" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_invoices_chain_id" ON "invoices"  ("chainInvoiceId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_invoices_number" ON "invoices"  ("invoiceNumber") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_invoices_public_token" ON "invoices"  ("publicToken") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_invoices_issuer_created" ON "invoices"  ("issuerAddress", "createdAt", "id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "chainInvoiceId" numeric(78,0) NOT NULL, "amount" numeric(78,0), "maxAmount" numeric(78,0) NOT NULL, "paidAmount" numeric(78,0), "reason" character varying(500), "requestedBy" character varying(120) NOT NULL, "status" character varying(16) NOT NULL DEFAULT 'pending', "txHash" character varying(66), "error" character varying(500), "decidedBy" character varying(120), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "decidedAt" TIMESTAMP WITH TIME ZONE, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_9299e570c6d9babbe54752e16ec" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_payment_requests_invoice" ON "payment_requests"  ("chainInvoiceId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_payment_requests_decided" ON "payment_requests"  ("decidedAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_payment_requests_status_created" ON "payment_requests"  ("status", "createdAt") `,
    );
    // At most one pending request per invoice, enforced by the database (race-proof).
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payment_requests_one_pending" ON "payment_requests" ("chainInvoiceId") WHERE "status" = 'pending'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."uq_payment_requests_one_pending"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_payment_requests_status_created"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_payment_requests_decided"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_payment_requests_invoice"`,
    );
    await queryRunner.query(`DROP TABLE "payment_requests"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_invoices_issuer_created"`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_invoices_public_token"`);
    await queryRunner.query(`DROP INDEX "public"."uq_invoices_number"`);
    await queryRunner.query(`DROP INDEX "public"."uq_invoices_chain_id"`);
    await queryRunner.query(`DROP TABLE "invoices"`);
    await queryRunner.query(`DROP TABLE "auth_nonces"`);
    await queryRunner.query(`DROP INDEX "public"."uq_agent_keys_secret_hash"`);
    await queryRunner.query(`DROP TABLE "agent_keys"`);
  }
}
