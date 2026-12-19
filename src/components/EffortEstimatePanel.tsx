'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Calculator } from 'lucide-react';
import { calculateEffortEstimate } from '@/lib/effortEstimator';
import type { BriefPoint, ConflictItem } from '@/lib/types';

const CURRENCIES = [
  { code: 'USD', symbol: '$', defaultRate: 50 },
  { code: 'INR', symbol: '₹', defaultRate: 1500 },
  { code: 'EUR', symbol: '€', defaultRate: 45 },
  { code: 'GBP', symbol: '£', defaultRate: 40 },
] as const;

export function EffortEstimatePanel({
  points,
  conflicts,
}: {
  points: BriefPoint[];
  conflicts: ConflictItem[];
}) {
  const [currencyIdx, setCurrencyIdx] = useState(0);
  const [hourlyRate, setHourlyRate] = useState<number>(CURRENCIES[0].defaultRate);

  const currency = CURRENCIES[currencyIdx];
  const estimate = useMemo(
    () => calculateEffortEstimate(points, conflicts),
    [points, conflicts]
  );

  const fmtMoney = (hours: number) =>
    `${currency.symbol}${Math.round(hours * hourlyRate).toLocaleString()}`;

  const confirmedBarPct =
    estimate.totalMaxHours > 0
      ? Math.round((estimate.confirmedMaxHours / estimate.totalMaxHours) * 100)
      : 0;

  return (
    <div className="space-y-4">
      {/* Top Quote-Anchored Summary Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Quote-Anchored Effort &amp; Risk Estimator
              </h2>
              <p className="text-xs text-slate-500">
                Estimates strictly Confirmed items. Unclear/Missing gaps add a visible risk buffer.
              </p>
            </div>
          </div>

          <div className="no-print flex items-center gap-2">
            <select
              aria-label="Currency"
              value={currencyIdx}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setCurrencyIdx(idx);
                setHourlyRate(CURRENCIES[idx].defaultRate);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800"
            >
              {CURRENCIES.map((c, idx) => (
                <option key={c.code} value={idx}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
              <span className="text-slate-500">Rate:</span>
              <input
                type="number"
                min={1}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(Math.max(1, Number(e.target.value) || 0))}
                className="w-16 bg-transparent font-semibold text-slate-900 focus:outline-none"
              />
              <span className="text-slate-500">/hr</span>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Confirmed Baseline
            </p>
            <p className="mt-1 text-lg font-extrabold text-emerald-950">
              {estimate.confirmedMinHours}–{estimate.confirmedMaxHours} hrs
            </p>
            <p className="text-xs font-semibold text-emerald-800">
              {fmtMoney(estimate.confirmedMinHours)} – {fmtMoney(estimate.confirmedMaxHours)}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-700">
              ~{estimate.confirmedDaysMin}–{estimate.confirmedDaysMax} working days
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Open-Gap Risk Buffer
            </p>
            <p className="mt-1 text-lg font-extrabold text-amber-950">
              +{estimate.riskBufferMinHours}–{estimate.riskBufferMaxHours} hrs
            </p>
            <p className="text-xs font-semibold text-amber-800">
              +{fmtMoney(estimate.riskBufferMinHours)} – {fmtMoney(estimate.riskBufferMaxHours)}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-700">
              From {estimate.unestimatedCount} unsettled item
              {estimate.unestimatedCount === 1 ? '' : 's'}
            </p>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
              Risk-Adjusted Range
            </p>
            <p className="mt-1 text-lg font-extrabold text-indigo-950">
              {estimate.totalMinHours}–{estimate.totalMaxHours} hrs
            </p>
            <p className="text-xs font-semibold text-indigo-800">
              {fmtMoney(estimate.totalMinHours)} – {fmtMoney(estimate.totalMaxHours)}
            </p>
            <p className="mt-0.5 text-[11px] text-indigo-700">
              ~{estimate.totalDaysMin}–{estimate.totalDaysMax} working days
            </p>
          </div>
        </div>

        {/* Visual Confirmed vs Risk Band Bar */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-[11px] font-semibold">
            <span className="text-emerald-700">
              Confirmed Scope ({confirmedBarPct}% of upper bound)
            </span>
            <span className="text-amber-700">
              Uncertainty Band ({estimate.uncertaintyPercent}% risk)
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${confirmedBarPct}%` }}
            />
            <div
              className="h-full bg-amber-400 transition-all duration-500"
              style={{ width: `${100 - confirmedBarPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Itemized Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Clock className="h-4 w-4 text-slate-600" />
          <h3 className="text-sm font-bold text-slate-900">Itemized Basis &amp; Risk Flags</h3>
        </div>
        <div className="mt-3 space-y-2">
          {estimate.items.map((item) => (
            <div
              key={item.id}
              className={`flex flex-wrap items-start justify-between gap-2 rounded-xl border p-3 text-xs ${
                item.status === 'confirmed'
                  ? 'border-emerald-100 bg-emerald-50/40'
                  : 'border-amber-200 bg-amber-50/40'
              }`}
            >
              <div className="flex-1 min-w-[200px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.status === 'confirmed' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  )}
                  <span className="font-bold text-slate-900">{item.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      item.status === 'confirmed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {item.status === 'confirmed' ? 'Estimated' : 'Unestimated'}
                  </span>
                </div>
                <p className="mt-0.5 text-slate-600">{item.note}</p>
                {item.evidenceQuote && (
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    &ldquo;{item.evidenceQuote}&rdquo;
                  </p>
                )}
              </div>

              <div className="text-right shrink-0">
                <p
                  className={`font-bold ${
                    item.status === 'confirmed' ? 'text-emerald-900' : 'text-amber-900'
                  }`}
                >
                  {item.status === 'confirmed'
                    ? `${item.minHours}–${item.maxHours} hrs`
                    : `+${item.minHours}–${item.maxHours} hrs risk`}
                </p>
                <p className="text-[11px] text-slate-500">
                  {fmtMoney(item.minHours)}–{fmtMoney(item.maxHours)}
                </p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-slate-400">
          Note: Hour bands are transparent starting baselines derived strictly from confirmed
          scope—always review and adjust before sending a final quote.
        </p>
      </div>
    </div>
  );
}
