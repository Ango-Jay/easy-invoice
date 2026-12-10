import type { Abi, Address, Chain, Hash, Hex } from 'viem';

/** A contract call that has already been simulated against the chain. */
export type ContractWrite = {
  address: Address;
  abi: Abi;
  functionName: string;
  args: readonly unknown[];
};

/**
 * Port for whatever holds the user's keys. The app talks only to this interface, so an
 * injected browser wallet, WalletConnect, or a smart-account SDK can be swapped in
 * by adding another adapter.
 */
export interface WalletAdapter {
  readonly id: string;
  readonly name: string;
  /** Whether this adapter can work in the current browser at all. */
  isAvailable(): boolean;
  /** Ask the user to connect; resolves with the selected account. */
  connect(): Promise<Address>;
  /** Already-authorised account, without prompting. */
  getAccount(): Promise<Address | null>;
  getChainId(): Promise<number>;
  /** Switch to `chain`, adding it to the wallet first if it is unknown there. */
  ensureChain(chain: Chain): Promise<void>;
  signMessage(account: Address, message: string): Promise<Hex>;
  writeContract(account: Address, chain: Chain, call: ContractWrite): Promise<Hash>;
  onAccountChange(listener: (account: Address | null) => void): () => void;
  onChainChange(listener: (chainId: number) => void): () => void;
}

export class WalletUnavailableError extends Error {
  constructor(message = 'No browser wallet found. Install a wallet extension such as MetaMask or Rabby.') {
    super(message);
    this.name = 'WalletUnavailableError';
  }
}
