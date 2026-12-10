import 'viem/window';
import {
  createWalletClient,
  custom,
  getAddress,
  type Address,
  type Chain,
  type EIP1193Provider,
  type WalletClient,
} from 'viem';
import { WalletUnavailableError, type ContractWrite, type WalletAdapter } from './wallet-adapter';

/** EIP-1193 code a wallet returns when asked to switch to a chain it does not know. */
const UNRECOGNISED_CHAIN = 4902;

/** Walk an error's `cause` chain looking for a numeric RPC error code. */
export function rpcErrorCode(error: unknown): number | undefined {
  let current: unknown = error;
  for (let depth = 0; current && typeof current === 'object' && depth < 6; depth += 1) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === 'number') return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

/** Adapter for the wallet extension injected at `window.ethereum`. */
export class InjectedWalletAdapter implements WalletAdapter {
  readonly id = 'injected';
  readonly name = 'Browser wallet';

  private provider(): EIP1193Provider {
    const provider = typeof window === 'undefined' ? undefined : window.ethereum;
    if (!provider) throw new WalletUnavailableError();
    return provider;
  }

  private client(chain?: Chain): WalletClient {
    return createWalletClient({ chain, transport: custom(this.provider()) });
  }

  isAvailable(): boolean {
    return typeof window !== 'undefined' && Boolean(window.ethereum);
  }

  async connect(): Promise<Address> {
    const [account] = await this.client().requestAddresses();
    if (!account) throw new Error('The wallet did not share an account.');
    return getAddress(account);
  }

  async getAccount(): Promise<Address | null> {
    if (!this.isAvailable()) return null;
    const [account] = await this.client().getAddresses();
    return account ? getAddress(account) : null;
  }

  async getChainId(): Promise<number> {
    return this.client().getChainId();
  }

  async ensureChain(chain: Chain): Promise<void> {
    const client = this.client();
    if ((await client.getChainId()) === chain.id) return;
    try {
      await client.switchChain({ id: chain.id });
    } catch (error) {
      if (rpcErrorCode(error) !== UNRECOGNISED_CHAIN) throw error;
      await client.addChain({ chain });
      // Some wallets add without switching; switch explicitly and confirm.
      await client.switchChain({ id: chain.id });
    }
    if ((await client.getChainId()) !== chain.id) {
      throw new Error(`Switch your wallet to ${chain.name} to continue.`);
    }
  }

  async signMessage(account: Address, message: string) {
    return this.client().signMessage({ account, message });
  }

  async writeContract(account: Address, chain: Chain, call: ContractWrite) {
    return this.client(chain).writeContract({
      account,
      chain,
      address: call.address,
      abi: call.abi,
      functionName: call.functionName,
      args: call.args,
    } as Parameters<WalletClient['writeContract']>[0]);
  }

  onAccountChange(listener: (account: Address | null) => void): () => void {
    if (!this.isAvailable()) return () => undefined;
    const provider = this.provider();
    const handler = (accounts: readonly string[]) => listener(accounts[0] ? getAddress(accounts[0]) : null);
    provider.on('accountsChanged', handler as never);
    return () => provider.removeListener('accountsChanged', handler as never);
  }

  onChainChange(listener: (chainId: number) => void): () => void {
    if (!this.isAvailable()) return () => undefined;
    const provider = this.provider();
    const handler = (chainId: string) => listener(Number.parseInt(chainId, 16));
    provider.on('chainChanged', handler as never);
    return () => provider.removeListener('chainChanged', handler as never);
  }
}
