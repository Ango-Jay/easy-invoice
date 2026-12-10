import { Inject, Injectable } from '@nestjs/common';
import { getAddress, recoverMessageAddress, type Hex, type PublicClient } from 'viem';
import { parseSiweMessage, validateSiweMessage, verifySiweMessage } from 'viem/siwe';
import { PUBLIC_CLIENT } from '../../../common/blockchain/chain-client';
import type { SignatureVerifier, SiweVerification } from '../contracts/signature-verifier';

/**
 * EOA signatures are checked locally (no RPC). Anything else falls back to viem's
 * ERC-1271 / ERC-6492 verification so smart-contract wallets can also sign in.
 */
@Injectable()
export class ViemSiweVerifierProvider implements SignatureVerifier {
  constructor(@Inject(PUBLIC_CLIENT) private readonly publicClient: PublicClient) {}

  async verifySiwe(params: SiweVerification): Promise<string | null> {
    const parsed = parseSiweMessage(params.message);
    if (!parsed.address || parsed.chainId !== params.chainId) return null;
    const valid = validateSiweMessage({
      message: parsed,
      domain: params.domain,
      nonce: params.nonce,
      time: new Date(),
    });
    if (!valid || !/^0x[0-9a-fA-F]+$/.test(params.signature)) return null;

    const signature = params.signature as Hex;
    try {
      const recovered = await recoverMessageAddress({ message: params.message, signature });
      if (recovered.toLowerCase() === parsed.address.toLowerCase()) return getAddress(recovered);
    } catch {
      // Not a plain EOA signature; try contract-wallet verification below.
    }

    try {
      const ok = await verifySiweMessage(this.publicClient, {
        message: params.message,
        signature,
        domain: params.domain,
        nonce: params.nonce,
        address: parsed.address,
      });
      return ok ? getAddress(parsed.address) : null;
    } catch {
      return null;
    }
  }
}
