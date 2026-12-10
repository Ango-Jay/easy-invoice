'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Address } from 'viem';
import { InjectedWalletAdapter } from './injected-wallet.adapter';
import type { WalletAdapter } from './wallet-adapter';

type WalletContextValue = {
  adapter: WalletAdapter;
  account: Address | null;
  chainId: number | null;
  available: boolean;
  connect: () => Promise<Address>;
};

const noSubscription = () => () => undefined;

const WalletContext = createContext<WalletContextValue | null>(null);

/**
 * Supplies the active wallet adapter. Pass a different `adapter` (e.g. WalletConnect,
 * or a fake in tests) without touching any consumer.
 */
export function WalletProvider({ adapter: provided, children }: { adapter?: WalletAdapter; children: ReactNode }) {
  const [adapter] = useState<WalletAdapter>(() => provided ?? new InjectedWalletAdapter());
  const [account, setAccount] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  // Wallet extensions inject into the page; false while server rendering.
  const available = useSyncExternalStore(
    noSubscription,
    () => adapter.isAvailable(),
    () => false,
  );

  useEffect(() => {
    if (!available) return;
    adapter.getAccount().then(setAccount).catch(() => setAccount(null));
    adapter.getChainId().then(setChainId).catch(() => setChainId(null));
    const offAccount = adapter.onAccountChange(setAccount);
    const offChain = adapter.onChainChange(setChainId);
    return () => {
      offAccount();
      offChain();
    };
  }, [adapter, available]);

  const connect = useCallback(async () => {
    const connected = await adapter.connect();
    setAccount(connected);
    setChainId(await adapter.getChainId().catch(() => null));
    return connected;
  }, [adapter]);

  const value = useMemo(
    () => ({ adapter, account, chainId, available, connect }),
    [adapter, account, chainId, available, connect],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const context = useContext(WalletContext);
  if (!context) throw new Error('useWallet must be used inside <WalletProvider>');
  return context;
}
