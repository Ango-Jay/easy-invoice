import {
  describeContractError,
  erc20Abi,
  invoiceManagerAbi,
  statusFromIndex,
} from '@easyfast-invoice/invoice-core';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BaseError,
  ContractFunctionRevertedError,
  createWalletClient,
  http,
  parseEventLogs,
  parseGwei,
  zeroAddress,
  type Account,
  type Address,
  type Chain,
  type Hex,
  type PublicClient,
  type WalletClient,
} from 'viem';
import { ChainError } from '../../errors/domain-errors';
import type {
  CreateLedgerInvoiceInput,
  LedgerInvoice,
  LedgerPayInput,
  LedgerPaymentScan,
  LedgerTx,
} from '../blockchain.types';
import { CHAIN, PUBLIC_CLIENT } from '../chain-client';
import type { InvoiceLedger } from '../contracts/invoice-ledger';
import { TRANSACTION_SIGNER, type TransactionSigner } from '../contracts/transaction-signer';

/** InvoiceLedger backed by the InvoiceManager contract through viem. */
@Injectable()
export class EvmInvoiceLedgerProvider implements InvoiceLedger {
  private readonly logger = new Logger(EvmInvoiceLedgerProvider.name);
  private readonly contract: Address;
  private readonly token: Address;
  private readonly scanRange: bigint;
  private readonly wallet: WalletClient;
  private readonly account: Account;
  /** Empty for EIP-1559 (viem estimates fees). For legacy, a fixed gas price so eth_gasPrice is never called. */
  private readonly feeOverrides: { type?: 'legacy'; gasPrice?: bigint };
  /** Serialises writes so concurrent requests never race on the account nonce. */
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(
    configService: ConfigService,
    @Inject(PUBLIC_CLIENT) private readonly publicClient: PublicClient,
    @Inject(CHAIN) chain: Chain,
    @Inject(TRANSACTION_SIGNER) signer: TransactionSigner,
  ) {
    this.contract = configService.getOrThrow<Address>('chain.invoiceContract');
    this.token = configService.getOrThrow<Address>('chain.tokenAddress');
    this.scanRange = BigInt(configService.getOrThrow<number>('chain.logScanBlockRange'));
    this.account = signer.getAccount();
    this.feeOverrides =
      configService.getOrThrow<string>('chain.txType') === 'legacy'
        ? {
            type: 'legacy',
            gasPrice: parseGwei(configService.getOrThrow<string>('chain.legacyGasPriceGwei')),
          }
        : {};
    this.wallet = createWalletClient({
      account: this.account,
      chain,
      transport: http(chain.rpcUrls.default.http[0]),
    });
  }

  get issuerAddress(): Address {
    return this.account.address;
  }

  async createInvoice(input: CreateLedgerInvoiceInput) {
    return this.serialWrite(async () => {
      const receipt = await this.write('createInvoice', [
        input.payer ?? zeroAddress,
        input.amount,
        BigInt(Math.floor(input.dueDate.getTime() / 1000)),
        input.lateFeeBps,
        input.metadataHash,
        input.uri,
      ]);
      const [created] = parseEventLogs({
        abi: invoiceManagerAbi,
        eventName: 'InvoiceCreated',
        logs: receipt.logs,
      });
      if (!created) throw new ChainError('Invoice transaction succeeded but no InvoiceCreated event was found');
      return { txHash: receipt.transactionHash, blockNumber: receipt.blockNumber, chainInvoiceId: created.args.id };
    });
  }

  async cancelInvoice(chainInvoiceId: bigint): Promise<LedgerTx> {
    return this.serialWrite(async () => {
      const receipt = await this.write('cancelInvoice', [chainInvoiceId]);
      return { txHash: receipt.transactionHash, blockNumber: receipt.blockNumber };
    });
  }

  async pay(chainInvoiceId: bigint, input: LedgerPayInput) {
    return this.serialWrite(async () => {
      const needed = input.kind === 'exact' ? input.amount : input.maxAmount;
      await this.ensureAllowance(needed);
      const receipt =
        input.kind === 'exact'
          ? await this.write('pay', [chainInvoiceId, input.amount])
          : await this.write('payInFull', [chainInvoiceId, input.maxAmount]);
      const paid = parseEventLogs({ abi: invoiceManagerAbi, eventName: 'PaymentReceived', logs: receipt.logs })
        .reduce((sum, log) => sum + log.args.amount, 0n);
      return { txHash: receipt.transactionHash, blockNumber: receipt.blockNumber, paid };
    });
  }

  async getInvoice(chainInvoiceId: bigint): Promise<LedgerInvoice | null> {
    return (await this.getInvoices([chainInvoiceId])).get(chainInvoiceId.toString()) ?? null;
  }

  async getInvoices(chainInvoiceIds: bigint[]): Promise<Map<string, LedgerInvoice>> {
    const unique = [...new Set(chainInvoiceIds.map(String))].map(BigInt);
    const results = await Promise.all(unique.map((id) => this.readOne(id)));
    const map = new Map<string, LedgerInvoice>();
    for (const invoice of results) if (invoice) map.set(invoice.chainInvoiceId.toString(), invoice);
    return map;
  }

  async getPayments(chainInvoiceId: bigint, fromBlock: bigint): Promise<LedgerPaymentScan> {
    const toBlock = await this.publicClient.getBlockNumber();
    const payments: LedgerPaymentScan['payments'] = [];
    for (let start = fromBlock; start <= toBlock; start += this.scanRange) {
      const end = start + this.scanRange - 1n < toBlock ? start + this.scanRange - 1n : toBlock;
      const logs = await this.publicClient.getContractEvents({
        address: this.contract,
        abi: invoiceManagerAbi,
        eventName: 'PaymentReceived',
        args: { id: chainInvoiceId },
        fromBlock: start,
        toBlock: end,
        strict: true,
      });
      for (const log of logs) {
        payments.push({
          chainInvoiceId,
          payer: log.args.payer,
          amount: log.args.amount,
          txHash: log.transactionHash,
          blockNumber: log.blockNumber,
        });
      }
    }
    return { payments, fromBlock, toBlock };
  }

  private async readOne(id: bigint): Promise<LedgerInvoice | null> {
    const base = { address: this.contract, abi: invoiceManagerAbi } as const;
    try {
      const [raw, status, due] = await Promise.all([
        this.publicClient.readContract({ ...base, functionName: 'invoices', args: [id] }),
        this.publicClient.readContract({ ...base, functionName: 'statusOf', args: [id] }),
        this.publicClient.readContract({ ...base, functionName: 'amountDue', args: [id] }),
      ]);
      const [issuer, payer, amount, amountPaid, dueDate, paidAt, lateFeeBps, , metadataHash] = raw;
      return {
        chainInvoiceId: id,
        issuer,
        payer: payer === zeroAddress ? null : payer,
        amount,
        amountPaid,
        dueDate: new Date(Number(dueDate) * 1000),
        paidAt: paidAt ? new Date(Number(paidAt) * 1000) : null,
        lateFeeBps,
        metadataHash,
        status: statusFromIndex(status),
        owedNow: due[0],
        remaining: due[1],
      };
    } catch (error) {
      if (this.revertName(error) === 'NotFound') return null;
      throw this.toChainError(error);
    }
  }

  private async ensureAllowance(needed: bigint) {
    const owner = this.issuerAddress;
    const allowance = await this.publicClient.readContract({
      address: this.token,
      abi: erc20Abi,
      functionName: 'allowance',
      args: [owner, this.contract],
    });
    if (allowance >= needed) return;
    const hash = await this.wallet.writeContract({
      address: this.token,
      abi: erc20Abi,
      functionName: 'approve',
      args: [this.contract, needed],
      account: this.account,
      chain: this.wallet.chain,
      ...this.feeOverrides,
    });
    await this.publicClient.waitForTransactionReceipt({ hash });
  }

  private async write(
    functionName: 'createInvoice' | 'cancelInvoice' | 'pay' | 'payInFull',
    args: readonly unknown[],
  ) {
    try {
      const { request } = await this.publicClient.simulateContract({
        account: this.account,
        address: this.contract,
        abi: invoiceManagerAbi,
        functionName,
        args: args as never,
      });
      const hash: Hex = await this.wallet.writeContract({
        ...request,
        ...this.feeOverrides,
      } as never);
      const receipt = await this.publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== 'success') {
        throw new ChainError(`Transaction ${hash} reverted`);
      }
      return receipt;
    } catch (error) {
      throw this.toChainError(error);
    }
  }

  private serialWrite<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(fn, fn);
    this.writeQueue = run.catch(() => undefined);
    return run;
  }

  private revertName(error: unknown): string | undefined {
    if (!(error instanceof BaseError)) return undefined;
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
    return reverted instanceof ContractFunctionRevertedError ? reverted.data?.errorName : undefined;
  }

  private toChainError(error: unknown): ChainError {
    if (error instanceof ChainError) return error;
    const decoded = describeContractError(error);
    if (decoded.name === 'Unknown') {
      this.logger.error(`Chain call failed: ${error instanceof Error ? error.message : String(error)}`);
      return new ChainError('The blockchain request failed. Try again shortly.');
    }
    return new ChainError(decoded.message, decoded.name);
  }
}
