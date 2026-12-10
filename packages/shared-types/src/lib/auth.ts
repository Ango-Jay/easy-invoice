export interface NonceResponse {
  nonce: string;
  /** Fields the client must use when building the SIWE message. */
  domain: string;
  uri: string;
  chainId: number;
  statement: string;
  expiresAt: string;
}

export interface VerifySignatureRequest {
  message: string;
  signature: string;
}

export interface AuthSession {
  address: string;
  /** The wallet that signs invoice transactions on the server. */
  issuerAddress: string;
  expiresAt: string;
}
