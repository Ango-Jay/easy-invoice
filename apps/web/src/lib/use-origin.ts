'use client';

import { useSyncExternalStore } from 'react';

const noSubscription = () => () => undefined;

/** The page origin on the client, '' during server rendering. */
export function useOrigin(): string {
  return useSyncExternalStore(noSubscription, () => window.location.origin, () => '');
}
