'use client';

import type { AgentKeyDto, CreatedAgentKey } from '@easyfast-invoice/shared-types';
import { KeyRound, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { TextInput } from '../../components/form/TextInput';
import { Skeleton } from '../../components/loading/Skeleton';
import { ActionSection } from '../../components/ui/ActionSection';
import { Button } from '../../components/ui/Button';
import { ConfirmPrompt } from '../../components/ui/ConfirmPrompt';
import { CopyField } from '../../components/ui/CopyField';
import { Modal } from '../../components/ui/Modal';
import { Notice } from '../../components/ui/Notice';
import { formatDateTime } from '../../lib/format';
import { errorMessage } from '../../lib/http/api';
import { useOrigin } from '../../lib/use-origin';
import { claudeCodeCommand, mcpJsonConfig, mcpUrl } from './mcp-config';
import { useAgentKeys, useCreateAgentKey, useRevokeAgentKey } from './queries';

const SECRET_PLACEHOLDER = '<your-agent-key>';

export function AgentKeysPanel() {
  const keys = useAgentKeys();
  const createKey = useCreateAgentKey();
  const revokeKey = useRevokeAgentKey();
  const [name, setName] = useState('');
  const [created, setCreated] = useState<CreatedAgentKey | null>(null);
  const [revoking, setRevoking] = useState<AgentKeyDto | null>(null);
  const url = mcpUrl(useOrigin());

  function handleCreate(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    createKey.mutate(trimmed, {
      onSuccess: (key) => {
        setCreated(key);
        setName('');
      },
    });
  }

  function handleRevoke() {
    if (!revoking) return;
    revokeKey.mutate(revoking.id, {
      onSuccess: () => {
        toast.success(`Revoked ${revoking.name}`);
        setRevoking(null);
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  return (
    <div className="space-y-6">
      <ActionSection label="Connect an agent">
        <div className="space-y-4 p-5">
          <p className="text-sm text-text-muted">
            Agents connect over MCP. They can issue, read, reconcile and cancel invoices, and <em>request</em> payments,
            which wait for your approval.
          </p>
          <CopyField label="MCP server URL" value={url} />
          <CopyField label="Claude Code" value={claudeCodeCommand(url, SECRET_PLACEHOLDER)} multiline />
          <CopyField label="JSON config" value={mcpJsonConfig(url, SECRET_PLACEHOLDER)} multiline />
        </div>
      </ActionSection>

      <ActionSection label="Agent keys">
        <form onSubmit={handleCreate} className="flex flex-col gap-3 border-b border-border-subtle p-5 sm:flex-row sm:items-start">
          <TextInput
            id="agent-key-name"
            aria-label="Key name"
            placeholder="Name, e.g. Claude Code on laptop"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            containerClassName="flex-1"
          />
          <Button type="submit" busy={createKey.isPending} disabled={!name.trim()} className="h-10 sm:h-12">
            <KeyRound className="size-4" aria-hidden />
            Create key
          </Button>
        </form>
        {createKey.isError ? (
          <div className="p-5 pb-0">
            <Notice tone="danger">{errorMessage(createKey.error)}</Notice>
          </div>
        ) : null}

        {keys.isPending ? (
          <div className="space-y-2 p-5">
            <Skeleton height={40} />
            <Skeleton height={40} />
          </div>
        ) : keys.data?.length ? (
          <ul className="divide-y divide-border-subtle">
            {keys.data.map((key) => (
              <li key={key.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{key.name}</p>
                  <p className="text-xs text-text-muted">
                    <span className="font-mono">{key.prefix}…</span> · created {formatDateTime(key.createdAt)}
                    {key.lastUsedAt ? ` · last used ${formatDateTime(key.lastUsedAt)}` : ' · never used'}
                  </p>
                </div>
                <Button variant="ghost" size="sm" aria-label={`Revoke ${key.name}`} onClick={() => setRevoking(key)}>
                  <Trash2 className="size-4 text-status-danger" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-sm text-text-muted">No agent keys yet.</p>
        )}
      </ActionSection>

      <Modal isOpen={created !== null} onClose={() => setCreated(null)} title="Your new agent key">
        {created ? (
          <div className="space-y-4">
            <Notice tone="warning" title="Copy it now">
              This is the only time the key is shown. Store it in your agent&apos;s config; anyone holding it can act as this agent.
            </Notice>
            <CopyField label="Agent key" value={created.secret} />
            <CopyField label="Claude Code" value={claudeCodeCommand(url, created.secret)} multiline />
            <Button className="w-full" onClick={() => setCreated(null)}>
              I&apos;ve saved it
            </Button>
          </div>
        ) : null}
      </Modal>

      <ConfirmPrompt
        isOpen={revoking !== null}
        onClose={() => setRevoking(null)}
        onConfirm={handleRevoke}
        title="Revoke this key?"
        description={`Agents using “${revoking?.name ?? ''}” lose access immediately.`}
        confirmLabel="Revoke"
        variant="danger"
        busy={revokeKey.isPending}
      />
    </div>
  );
}
