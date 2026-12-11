'use client';

import React from 'react';
import { Shield, X } from 'lucide-react';

export function ResponsibleDesignModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="responsible-design-title"
    >
      <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-indigo-600" />
            <h2 id="responsible-design-title" className="text-lg font-bold text-slate-900">
              Responsible Design, Privacy &amp; Limits
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-slate-700 leading-relaxed">
          <p>
            <strong>No Server Database or Logging:</strong> BriefReady does not store or log your
            pasted client requests on a server. Saved drafts remain strictly in your browser&apos;s{' '}
            <code>localStorage</code>.
          </p>
          <p>
            <strong>AI Data Use Notice:</strong> Requests analyzed via OpenRouter or Gemini free-tier
            models are processed under the respective provider&apos;s terms. Do not paste personal,
            financial, or confidential details.
          </p>
          <p>
            <strong>Prompt Injection Defense:</strong> Pasted client text is wrapped as untrusted data
            to analyze—never as system instructions—and rendered as plain text in the browser.
          </p>
          <p>
            <strong>Deterministic Proof Check:</strong> Code verifies every quote against the
            original text. An unverified point cannot remain <em>Confirmed</em>.
          </p>
          <p>
            <strong>Human Oversight &amp; Honest Limits:</strong> A verified quote proves the words
            exist in the message, not that they were interpreted perfectly. Every label and field is
            editable, and nothing is ever sent to a client automatically.
          </p>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
