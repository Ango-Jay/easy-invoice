'use client';

import { Modal } from '../../components/ui/Modal';

/**
 * Shows rendered invoice HTML in a fully sandboxed iframe: no scripts, no same-origin
 * access, so the document cannot touch the dashboard even if it contained markup.
 */
export function DocumentPreview({ html, title, onClose }: { html: string | null; title: string; onClose: () => void }) {
  return (
    <Modal isOpen={html !== null} onClose={onClose} title={title} className="h-[90vh] sm:max-w-4xl">
      {html !== null ? (
        <iframe title={title} sandbox="" srcDoc={html} className="h-full min-h-[70vh] w-full rounded-lg border border-border-subtle bg-white" />
      ) : null}
    </Modal>
  );
}
