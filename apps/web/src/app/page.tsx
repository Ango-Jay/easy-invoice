import type { HealthResponse } from '@easyfast-invoice/shared-types';
import { apiGet } from '../lib/api';
import styles from './page.module.css';

export const dynamic = 'force-dynamic';

async function getApiStatus(): Promise<string> {
  try {
    const health = await apiGet<HealthResponse>('/health');
    return `API ${health.status}`;
  } catch {
    return 'API unreachable';
  }
}

export default async function HomePage() {
  const apiStatus = await getApiStatus();

  return (
    <main className={styles.page}>
      <h1>EasyFast Invoice</h1>
      <p>Create, send and track invoices.</p>
      <p className={styles.status}>{apiStatus}</p>
    </main>
  );
}
