import { AgentKeyEntity } from '../api/agent-keys/entities/agent-key.entity';
import { AuthNonceEntity } from '../api/auth/entities/auth-nonce.entity';
import { AuthSessionEntity } from '../api/auth/entities/auth-session.entity';
import { InvoiceEntity } from '../api/invoices/entities/invoice.entity';
import { PaymentRequestEntity } from '../api/payments/entities/payment-request.entity';

/** Listed explicitly because the API is bundled by webpack (globs don't survive bundling). */
export const entities = [InvoiceEntity, PaymentRequestEntity, AgentKeyEntity, AuthNonceEntity, AuthSessionEntity];
