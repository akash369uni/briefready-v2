'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCopy,
  HelpCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { decodeSignOffLink, formatClientSignOffReply } from '@/lib/signoffCodec';

function SignOffContent() {
  const searchParams = useSearchParams();
  const dataParam = searchParams.get('data');
  const sigParam = searchParams.get('sig');

  const decoded = useMemo(() => decodeSignOffLink(dataParam, sigParam), [dataParam, sigParam]);

  const [clientName, setClientName] = useState('');
  const [approvedConfirmed, setApprovedConfirmed] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  if (!decoded.ok || !decoded.payload) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 shadow-xs">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">Invalid Sign-Off Link</h1>
          <p className="mt-2 text-sm text-slate-600">
            {decoded.error ?? 'This link is missing required brief data.'}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" /> Back to BriefReady
          </Link>
        </div>
      </div>
    );
  }

  const { payload, tampered } = decoded;
  const formattedReply = formatClientSignOffReply({
    clientName,
    answers,
    openItems: payload.openItems,
    approvedConfirmed,
  });

  async function handleCopyReply() {
    try {
      await navigator.clipboard.writeText(formattedReply);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">BriefReady Client Sign-Off</p>
              <p className="text-[11px] text-slate-500">
                Read-only review &middot; Brief v{payload.version} &middot; No account required
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              tampered
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {tampered ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5" /> Link Integrity Warning
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" /> Verified Brief Snapshot
              </>
            )}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-6 sm:px-6">
        {tampered && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
            <strong>Integrity Check Failed:</strong> The checksum in this URL does not match the
            encoded payload. Confirm these details directly with the sender before agreeing.
          </div>
        )}

        {/* Section 1: Confirmed Scope */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <h1 className="text-base font-bold text-slate-900">
              1. Confirmed Details (Backed by Your Exact Words)
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            These points are already settled. Check the quote below each item to confirm nothing
            was misunderstood.
          </p>

          {payload.confirmed.length === 0 ? (
            <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
              No items have been confirmed yet. Please answer the open questions below.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {payload.confirmed.map((item) => (
                <div
                  key={item.category}
                  className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">{item.summary}</p>
                  {item.quote && (
                    <p className="mt-1 font-mono text-xs text-emerald-900">
                      Your quote: &ldquo;{item.quote}&rdquo;
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <label className="mt-4 flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={approvedConfirmed}
              onChange={(e) => setApprovedConfirmed(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Yes, the confirmed items above accurately reflect my request.</span>
          </label>
        </section>

        {/* Section 2: Open Questions */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">
              2. Open Questions ({payload.openItems.length})
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Fill in your answers below. Your reply will be formatted cleanly to merge directly back
            into BriefReady.
          </p>

          <div className="mt-3">
            <label htmlFor="client-name" className="text-xs font-semibold text-slate-700">
              Your Name (optional)
            </label>
            <input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Priya S."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {payload.openItems.length === 0 ? (
            <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              All items are confirmed — no open questions remain!
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {payload.openItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {idx + 1}. {item.title}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        item.status === 'conflict'
                          ? 'bg-rose-100 text-rose-800'
                          : item.status === 'missing'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-800">{item.question}</p>
                  <textarea
                    rows={2}
                    value={answers[item.id] ?? ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Type your answer here..."
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Generated Structured Reply */}
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5">
          <h2 className="text-sm font-bold text-indigo-950">
            3. Ready-to-Send Structured Reply
          </h2>
          <p className="mt-0.5 text-xs text-indigo-900/80">
            Copy this reply and send it back to your builder (they can paste it directly into
            BriefReady&apos;s Client Reply Loop).
          </p>
          <pre className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-indigo-100 bg-white p-3 font-mono text-xs text-slate-800">
            {formattedReply || 'Fill in at least one answer or check the approval box above.'}
          </pre>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/"
              className="text-xs font-semibold text-indigo-700 hover:underline"
            >
              ← Open BriefReady Workspace
            </Link>
            <button
              type="button"
              disabled={!formattedReply}
              onClick={() => void handleCopyReply()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" /> Copied Structured Reply
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-4 w-4" /> Copy Reply to Send Back
                </>
              )}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function SignOffPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading sign-off brief...
        </div>
      }
    >
      <SignOffContent />
    </Suspense>
  );
}
