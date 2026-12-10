import { defineInvoiceChain, erc20Abi, invoiceManagerAbi, statusFromIndex, type OnChainStatus } from '@easyfast-invoice/invoice-core';
import type { ChainConfig } from '@easyfast-invoice/shared-types';
import { createPublicClient, http, type Address, type Chain, type Hash, type Hex, type PublicClient } from 'viem';

export type OnChainInvoice = {
  id: bigint;
  issuer: Address;
  /** null = open to anyone except the issuer. */
  payer: Address | null;
  amount: bigint;
  amountPaid: bigint;
  dueDate: bigint;
  paidAt: bigint;
  lateFeeBps: number;
  metadataHash: Hex;
  status: OnChainStatus;
  /** Principal plus any late fee that applies right now. */
  owed: bigint;
  remaining: bigint;
};

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

/**
 * Read-only view of the invoice contract for the browser. Every read goes to the RPC
 * in the chain config, never through our API, so the pay page checks the chain itself.
 */
export class ChainReader {
  readonly chain: Chain;
  readonly client: PublicClient;
  readonly contract: Address;
  readonly token: Address;

  constructor(config: ChainConfig) {
    this.chain = defineInvoiceChain({
      chainId: config.chainId,
      name: config.chainName,
      rpcUrl: config.rpcUrl,
      blockExplorerUrl: config.blockExplorerUrl,
    });
    this.client = createPublicClient({ chain: this.chain, transport: http(config.rpcUrl, { batch: true }) });
    this.contract = config.invoiceContract as Address;
    this.token = config.tokenAddress as Address;
  }

  async getInvoice(id: bigint): Promise<OnChainInvoice> {
    const base = { address: this.contract, abi: invoiceManagerAbi } as const;
    const [stored, statusIndex, due] = await Promise.all([
      this.client.readContract({ ...base, functionName: 'invoices', args: [id] }),
      this.client.readContract({ ...base, functionName: 'statusOf', args: [id] }),
      this.client.readContract({ ...base, functionName: 'amountDue', args: [id] }),
    ]);
    const [issuer, payer, amount, amountPaid, dueDate, paidAt, lateFeeBps, , metadataHash] = stored;
    const [owed, remaining] = due;
    return {
      id,
      issuer,
      payer: payer === ZERO_ADDRESS ? null : payer,
      amount,
      amountPaid,
      dueDate,
      paidAt,
      lateFeeBps,
      metadataHash,
      status: statusFromIndex(statusIndex),
      owed,
      remaining,
    };
  }

  async getTokenState(owner: Address): Promise<{ balance: bigint; allowance: bigint }> {
    const [balance, allowance] = await Promise.all([
      this.client.readContract({ address: this.token, abi: erc20Abi, functionName: 'balanceOf', args: [owner] }),
      this.client.readContract({
        address: this.token,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [owner, this.contract],
      }),
    ]);
    return { balance, allowance };
  }

  /** Latest block timestamp, so due-date logic uses chain time rather than the device clock. */
  async getChainTime(): Promise<bigint> {
    const block = await this.client.getBlock();
    return block.timestamp;
  }

  async waitForSuccess(hash: Hash): Promise<void> {
    const receipt = await this.client.waitForTransactionReceipt({ hash });
    if (receipt.status !== 'success') {
      throw new Error('The transaction was mined but reverted.');
    }
  }
}
