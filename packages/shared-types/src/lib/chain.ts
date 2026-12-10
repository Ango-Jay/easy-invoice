import type { InvoiceDocumentDto } from './invoice.js';

export interface ChainConfig {
  chainId: number;
  chainName: string;
  /** RPC endpoint the browser may use. */
  rpcUrl: string;
  invoiceContract: string;
  tokenAddress: string;
  tokenSymbol: string;
  tokenDecimals: number;
  blockExplorerUrl?: string;
}

/** Returned to the public pay page for an unguessable pay-link token. */
export interface PublicInvoiceResponse {
  chainInvoiceId: string;
  document: InvoiceDocumentDto;
  /** Hash the API computed; the pay page recomputes it and compares with the chain. */
  documentHash: string;
  chain: ChainConfig;
}
