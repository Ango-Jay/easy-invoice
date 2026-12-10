import type { Metadata } from 'next';
import { PayView } from '../../../features/pay/PayView';

export const metadata: Metadata = {
  title: 'Pay invoice',
  // Pay links are capability URLs: keep them out of search indexes.
  robots: { index: false, follow: false },
};

export default async function PayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PayView token={token} />;
}
