export const SIGNATURE_VERIFIER = Symbol('SIGNATURE_VERIFIER');

export type SiweVerification = {
  message: string;
  signature: string;
  /** Expected host, e.g. "localhost:3000". */
  domain: string;
  /** Expected nonce; must match the one in the message. */
  nonce: string;
  chainId: number;
};

/** Port for verifying Sign-In with Ethereum (EIP-4361) messages. */
export interface SignatureVerifier {
  /** Returns the checksummed signer address, or null if the message or signature is invalid. */
  verifySiwe(params: SiweVerification): Promise<string | null>;
}
