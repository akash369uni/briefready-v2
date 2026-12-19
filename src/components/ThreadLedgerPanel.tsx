'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitCommitHorizontal,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type { PointCategory, ScopeCreepAlert, ThreadTurn } from '@/lib/types';

interface ThreadLedgerPanelProps {
  turns: ThreadTurn[];
  alerts: ScopeCreepAlert[];
  onToggleAcknowledgeAlert: (alertId: string) => void;
  onRollbackCategory: (category: PointCategory, fromVersion: number) => void;
  onRestoreTurn: (version: number) => void;
}

const ALERT_TYPE_LABELS: Record<ScopeCreepAlert['type'], string> = {
  scope_expansion: 'Scope Expansion',
  deadline_tightened: 'Deadline Tightened',
  budget_reduced: 'Budget Reduced',
  confirmed_changed: 'Confirmed Changed',
};

export function ThreadLedgerPanel({
  turns,
  alerts,
  onToggleAcknowledgeAlert,
  onRollbackCategory,
  onRestoreTurn,
}: ThreadLedgerPanelProps) {
  const unackCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="space-y-4">
      {/* Silent Scope-Creep Alerts */}
      <div
        className={`rounded-2xl border p-4 ${
          unackCount > 0
            ? 'border-amber-300 bg-amber-50/70'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {unackCount > 0 ? (
              <ShieldAlert className="h-5 w-5 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            )}
            <h2 className="text-sm font-bold text-slate-900">
              Scope-Creep Ledger ({unackCount} active{' '}
              {unackCount === 1 ? 'alert' : 'alerts'})
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Compares every new reply against prior confirmed quotes
          </span>
        </div>

        {alerts.length === 0 ? (
          <p className="mt-2.5 text-xs text-slate-600">
            No silent scope creep detected yet. Add a follow-up reply in the{' '}
            <strong>Client Reply Loop</strong> on the left to track changes across turns.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-xl border p-3 transition ${
                  alert.acknowledged
                    ? 'border-slate-200 bg-white/70 opacity-75'
                    : 'border-amber-200 bg-white shadow-xs'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        alert.severity === 'high'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {ALERT_TYPE_LABELS[alert.type]}
                    </span>
                    <span className="text-xs font-bold text-slate-900">{alert.title}</span>
                    <span className="text-[11px] text-slate-500">
                      (v{alert.previousTurnVersion} → v{alert.turnVersion})
                    </span>
                  </div>

                  <div className="no-print flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onRollbackCategory(alert.category, alert.previousTurnVersion)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      title={`Restore ${alert.title} to v${alert.previousTurnVersion}`}
                    >
                      <RotateCcw className="h-3 w-3" />
                      Rollback to v{alert.previousTurnVersion}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleAcknowledgeAlert(alert.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {alert.acknowledged ? 'Reopen' : 'Acknowledge'}
                    </button>
                  </div>
                </div>

                <p className="mt-1.5 text-xs text-slate-700">{alert.explanation}</p>

                <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Before (v{alert.previousTurnVersion})
                    </p>
                    <p className="mt-0.5 font-mono text-slate-800">
                      {alert.previousQuote ? `"${alert.previousQuote}"` : alert.previousSummary}
                    </p>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2">
                    <p className="text-[10px] font-bold uppercase text-amber-800">
                      After (v{alert.turnVersion})
                    </p>
                    <p className="mt-0.5 font-mono text-amber-950">
                      {alert.newQuote ? `"${alert.newQuote}"` : alert.newSummary}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Multi-Turn Version Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Multi-Turn Thread Timeline ({turns.length}{' '}
              {turns.length === 1 ? 'version' : 'versions'})
            </h2>
            <p className="text-xs text-slate-500">
              Auditable paper trail of every client message and readiness shift.
            </p>
          </div>
        </div>

        <ol className="mt-4 space-y-3">
          {turns.map((turn, idx) => {
            const isLatest = idx === turns.length - 1;
            const prevScore = idx > 0 ? turns[idx - 1].readinessScore : null;
            const delta = prevScore !== null ? turn.readinessScore - prevScore : null;

            return (
              <li
                key={`turn-${turn.version}`}
                className={`rounded-xl border p-3.5 ${
                  isLatest
                    ? 'border-indigo-200 bg-indigo-50/40'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <GitCommitHorizontal className="h-4 w-4 text-indigo-600" />
                    <span className="text-xs font-bold text-slate-900">{turn.label}</span>
                    <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      Readiness: {turn.readinessScore}%
                      {delta !== null && delta !== 0 && (
                        <span
                          className={`ml-1 ${
                            delta > 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          ({delta > 0 ? `+${delta}` : delta}%)
                        </span>
                      )}
                    </span>
                    {turn.scopeCreepAlerts.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        <AlertTriangle className="h-3 w-3" />
                        {turn.scopeCreepAlerts.length} scope alert
                        {turn.scopeCreepAlerts.length > 1 ? 's' : ''}
                      </span>
                    )}
                    {isLatest && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        Current
                      </span>
                    )}
                  </div>

                  {!isLatest && (
                    <button
                      type="button"
                      onClick={() => onRestoreTurn(turn.version)}
                      className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restore v{turn.version}
                    </button>
                  )}
                </div>

                <p className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs text-slate-800">
                  {turn.text}
                </p>

                {turn.changes.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {turn.changes.map((chg) => (
                      <span
                        key={chg.id}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800"
                      >
                        {chg.title}: {chg.previousLabel}{' '}
                        <ArrowRight className="h-2.5 w-2.5" /> {chg.nextLabel}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
