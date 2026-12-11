'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, ShieldCheck, XCircle } from 'lucide-react';
import type { ReadinessBreakdown } from '@/lib/types';

export function ReadinessCard({ readiness }: { readiness: ReadinessBreakdown }) {
  const statusStyles =
    readiness.statusText === 'Ready to Quote'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : readiness.statusText === 'High Scope Risk'
      ? 'bg-rose-50 text-rose-800 border-rose-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';

  const ringStroke =
    readiness.score >= 80
      ? '#10b981'
      : readiness.score >= 45
      ? '#f59e0b'
      : '#f43f5e';

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (readiness.score / 100) * circumference;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* SVG Weighted Score Ring */}
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke={ringStroke}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-sm font-extrabold text-slate-900">
              {readiness.score}%
            </span>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Weighted Brief Readiness
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyles}`}
              >
                {readiness.statusText}
              </span>
              <span className="text-xs text-slate-500">
                Weighted by scope &amp; deadline risk
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900 border border-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            Proof Check: {readiness.verifiedQuotesCount}/{readiness.totalQuotedPoints} quotes verified
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50/80 border border-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{readiness.confirmedCount} Confirmed</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-amber-50/80 border border-amber-100 px-3 py-2 text-xs font-semibold text-amber-900">
          <HelpCircle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>{readiness.unclearCount} Unclear</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800">
          <XCircle className="h-4 w-4 text-slate-500 shrink-0" />
          <span>{readiness.missingCount} Missing</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-rose-50/80 border border-rose-100 px-3 py-2 text-xs font-semibold text-rose-900">
          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{readiness.activeConflictCount} Conflicts</span>
        </div>
      </div>
    </div>
  );
}
