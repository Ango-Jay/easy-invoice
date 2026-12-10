import type { Metadata } from 'next';
import { PageHeader } from '../../../components/layout/DashboardShell';
import { ActionSection } from '../../../components/ui/ActionSection';
import { AgentKeysPanel } from '../../../features/agents/AgentKeysPanel';
import { SessionPanel } from '../../../features/auth/SessionPanel';
import { ThemeSelector } from '../../../features/theme';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-8">
        <AgentKeysPanel />
        <ActionSection label="Appearance">
          <div className="p-5">
            <ThemeSelector />
          </div>
        </ActionSection>
        <SessionPanel />
      </div>
    </>
  );
}
