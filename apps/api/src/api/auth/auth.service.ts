import { randomUUID } from 'node:crypto';
import type { AuthSession, NonceResponse } from '@easyfast-invoice/shared-types';
import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { generateSiweNonce, parseSiweMessage } from 'viem/siwe';
import { INVOICE_LEDGER, type InvoiceLedger } from '../../common/blockchain/contracts/invoice-ledger';
import { NONCE_TTL_MS, SIWE_STATEMENT } from './auth.constants';
import type { AccessTokenPayload, AuthenticatedOperator } from './auth.types';
import { AUTH_NONCE_STORE, type NonceStore } from './contracts/nonce.store';
import { SESSION_STORE, type SessionStore } from './contracts/session.store';
import { SIGNATURE_VERIFIER, type SignatureVerifier } from './contracts/signature-verifier';
import type { VerifySignatureDto } from './dto/verify-signature.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly clientUrl: URL;
  private readonly chainId: number;
  private readonly operators: Set<string>;
  private readonly ttlSeconds: number;

  constructor(
    configService: ConfigService,
    private readonly jwtService: JwtService,
    @Inject(AUTH_NONCE_STORE) private readonly nonces: NonceStore,
    @Inject(SESSION_STORE) private readonly sessions: SessionStore,
    @Inject(SIGNATURE_VERIFIER) private readonly verifier: SignatureVerifier,
    @Inject(INVOICE_LEDGER) private readonly ledger: InvoiceLedger,
  ) {
    this.clientUrl = new URL(configService.getOrThrow<string>('clientBaseUrl'));
    this.chainId = configService.getOrThrow<number>('chain.id');
    this.operators = new Set(configService.getOrThrow<string[]>('auth.operatorAddresses'));
    this.ttlSeconds = configService.getOrThrow<number>('auth.accessTokenTtlSeconds');
  }

  get accessTokenTtlSeconds(): number {
    return this.ttlSeconds;
  }

  async issueNonce(): Promise<NonceResponse> {
    const nonce = generateSiweNonce();
    const expiresAt = new Date(Date.now() + NONCE_TTL_MS);
    await this.nonces.issue(nonce, expiresAt);
    return {
      nonce,
      domain: this.clientUrl.host,
      uri: this.clientUrl.origin,
      chainId: this.chainId,
      statement: SIWE_STATEMENT,
      expiresAt: expiresAt.toISOString(),
    };
  }

  /** Verifies a signed SIWE message and returns a session token for allow-listed operators. */
  async verify(dto: VerifySignatureDto): Promise<{ token: string; session: AuthSession }> {
    let nonce: string | undefined;
    try {
      nonce = parseSiweMessage(dto.message).nonce;
    } catch {
      nonce = undefined;
    }
    // Burn the nonce before checking the signature so it can never be replayed.
    if (!nonce || !(await this.nonces.consume(nonce, new Date()))) {
      throw new UnauthorizedException('This sign-in request expired. Please try again.');
    }

    const address = await this.verifier.verifySiwe({
      message: dto.message,
      signature: dto.signature,
      domain: this.clientUrl.host,
      nonce,
      chainId: this.chainId,
    });
    if (!address) throw new UnauthorizedException('The signature could not be verified.');
    if (!this.isOperator(address)) {
      this.logger.warn(`Sign-in refused for non-operator ${address}`);
      throw new UnauthorizedException('This wallet is not allowed to manage invoices.');
    }

    const sid = randomUUID();
    const expiresAt = new Date(Date.now() + this.ttlSeconds * 1000);
    await this.sessions.create({ id: sid, address, expiresAt });
    const payload: AccessTokenPayload = { sub: address, typ: 'access', sid };
    const token = await this.jwtService.signAsync(payload, { expiresIn: this.ttlSeconds });
    this.logger.log(`Operator ${address} signed in`);
    return { token, session: this.session({ address }, expiresAt) };
  }

  /**
   * Validates an access token. It stops working the moment its session is revoked (logout)
   * or its address is removed from OPERATOR_ADDRESSES.
   */
  async authenticate(token: string | undefined): Promise<{ operator: AuthenticatedOperator; expiresAt: Date }> {
    const payload = await this.decode(token);
    if (!payload || payload.typ !== 'access' || !payload.sid || !this.isOperator(payload.sub)) {
      throw new UnauthorizedException();
    }
    if (!(await this.sessions.isActive(payload.sid, new Date()))) throw new UnauthorizedException();
    return { operator: { address: payload.sub }, expiresAt: new Date(payload.exp * 1000) };
  }

  /** Revokes the token's session server-side, so a copied token cannot be reused. */
  async logout(token: string | undefined): Promise<void> {
    const payload = await this.decode(token);
    if (payload?.sid) {
      await this.sessions.revoke(payload.sid, new Date());
      this.logger.log(`Operator ${payload.sub} signed out`);
    }
  }

  private async decode(token: string | undefined): Promise<(AccessTokenPayload & { exp: number }) | null> {
    if (!token) return null;
    try {
      return await this.jwtService.verifyAsync(token);
    } catch {
      return null;
    }
  }

  session(operator: AuthenticatedOperator, expiresAt: Date): AuthSession {
    return {
      address: operator.address,
      issuerAddress: this.ledger.issuerAddress,
      expiresAt: expiresAt.toISOString(),
    };
  }

  private isOperator(address: string): boolean {
    return this.operators.has(address.toLowerCase());
  }
}
