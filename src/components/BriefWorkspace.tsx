'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  ClipboardCopy,
  FileText,
  HelpCircle,
  History,
  Link2,
  Loader2,
  MessageSquarePlus,
  Printer,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatClientQuestions, formatMarkdownBrief } from '@/lib/exportBrief';
import { JUDGE_PRESETS, type JudgePreset } from '@/lib/presets';
import { MAX_INPUT_CHARS } from '@/lib/schemas';
import { calculateReadiness, getPrioritizedQuestions } from '@/lib/scoring';
import { buildSignOffPayload, encodeSignOffLink } from '@/lib/signoffCodec';
import type { BriefAnalysis, BriefPoint, PointCategory, PointLabel } from '@/lib/types';
import { EffortEstimatePanel } from './EffortEstimatePanel';
import { ReadinessCard } from './ReadinessCard';
import { ResponsibleDesignModal } from './ResponsibleDesignModal';
import { SourceHighlighter } from './SourceHighlighter';
import { ThreadLedgerPanel } from './ThreadLedgerPanel';

const STORAGE_KEY = 'briefready_saved_drafts_v1';

type ActiveTab = 'review' | 'brief' | 'questions' | 'thread' | 'estimate';
type LabelFilter = 'all' | PointLabel;

export function BriefWorkspace() {
  const [requestText, setRequestText] = useState(JUDGE_PRESETS[0].requestText);
  const [replyText, setReplyText] = useState('');
  const [replyHistory, setReplyHistory] = useState<string[]>([]);
  const [activePreset, setActivePreset] = useState<JudgePreset | null>(JUDGE_PRESETS[0]);

  const [analysis, setAnalysis] = useState<BriefAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('review');
  const [labelFilter, setLabelFilter] = useState<LabelFilter>('all');
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [editingPointId, setEditingPointId] = useState<string | null>(null);
  const [editSummaryDraft, setEditSummaryDraft] = useState('');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showJudgeGuide, setShowJudgeGuide] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<BriefAnalysis[]>([]);
  const [showDraftsMenu, setShowDraftsMenu] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setSavedDrafts(parsed);
        }
      } catch {
        // Ignore corrupt localStorage
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setShowPrivacyModal(false);
        setShowDraftsMenu(false);
        setEditingPointId(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function saveDraftToLocal(nextAnalysis: BriefAnalysis) {
    setSavedDrafts((prev) => {
      const filtered = prev.filter((d) => d.id !== nextAnalysis.id);
      const updated = [nextAnalysis, ...filtered].slice(0, 8);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota errors
      }
      return updated;
    });
  }

  async function runAnalyze(params: {
    reqText: string;
    repText?: string;
    isReplyMerge?: boolean;
  }) {
    setLoading(true);
    setError(null);
    setActiveHighlightId(null);
    setLabelFilter('all');

    const nextHistory =
      params.isReplyMerge && params.repText?.trim()
        ? [...replyHistory, params.repText.trim()]
        : [];

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText: params.reqText,
          replyText: params.repText?.trim() ? params.repText : undefined,
          previousPoints: params.isReplyMerge && analysis ? analysis.points : undefined,
          previousConflicts: params.isReplyMerge && analysis ? analysis.conflicts : undefined,
          previousTurns: params.isReplyMerge && analysis ? analysis.threadTurns : undefined,
          previousScopeCreepAlerts:
            params.isReplyMerge && analysis ? analysis.scopeCreepAlerts : undefined,
          replyHistory: params.isReplyMerge ? nextHistory : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Analysis failed');
      }

      const nextAnalysis = data as BriefAnalysis;
      setAnalysis(nextAnalysis);
      setReplyHistory(nextHistory);
      if (params.isReplyMerge) {
        setReplyText('');
        if ((nextAnalysis.scopeCreepAlerts?.filter((a) => !a.acknowledged).length ?? 0) > 0) {
          setActiveTab('thread');
        }
      }
      saveDraftToLocal(nextAnalysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  function handlePresetClick(preset: JudgePreset) {
    setActivePreset(preset);
    setRequestText(preset.requestText);
    setReplyText('');
    setReplyHistory([]);
    setActiveTab('review');
    void runAnalyze({ reqText: preset.requestText });
  }

  function handleToggleAcknowledgeAlert(alertId: string) {
    if (!analysis) return;
    const updatedAlerts = (analysis.scopeCreepAlerts ?? []).map((a) =>
      a.id === alertId ? { ...a, acknowledged: !a.acknowledged } : a
    );
    const updated: BriefAnalysis = { ...analysis, scopeCreepAlerts: updatedAlerts };
    setAnalysis(updated);
    saveDraftToLocal(updated);
  }

  function handleRollbackCategory(category: PointCategory, fromVersion: number) {
    if (!analysis?.threadTurns) return;
    const sourceTurn = analysis.threadTurns.find((t) => t.version === fromVersion);
    const priorPoint = sourceTurn?.pointsSnapshot.find((p) => p.category === category);
    if (!priorPoint) return;

    const updatedPoints = analysis.points.map((pt) =>
      pt.category === category ? { ...priorPoint, id: pt.id, userEdited: true } : pt
    );
    const updatedAlerts = (analysis.scopeCreepAlerts ?? []).map((a) =>
      a.category === category && a.previousTurnVersion === fromVersion
        ? { ...a, acknowledged: true }
        : a
    );
    const updated: BriefAnalysis = {
      ...analysis,
      points: updatedPoints,
      scopeCreepAlerts: updatedAlerts,
      readiness: calculateReadiness(updatedPoints, analysis.conflicts),
    };
    setAnalysis(updated);
    saveDraftToLocal(updated);
  }

  function handleRestoreTurn(version: number) {
    if (!analysis?.threadTurns) return;
    const idx = analysis.threadTurns.findIndex((t) => t.version === version);
    if (idx === -1) return;
    const targetTurn = analysis.threadTurns[idx];
    const trimmedTurns = analysis.threadTurns.slice(0, idx + 1);
    const trimmedReplies = replyHistory.slice(0, Math.max(0, version - 1));
    const trimmedAlerts = (analysis.scopeCreepAlerts ?? []).filter(
      (a) => a.turnVersion <= version
    );

    const updated: BriefAnalysis = {
      ...analysis,
      points: targetTurn.pointsSnapshot,
      conflicts: targetTurn.conflictsSnapshot,
      changes: targetTurn.changes,
      readiness: calculateReadiness(targetTurn.pointsSnapshot, targetTurn.conflictsSnapshot),
      currentVersion: targetTurn.version,
      threadTurns: trimmedTurns,
      scopeCreepAlerts: trimmedAlerts,
      replyText:
        trimmedReplies.length > 0
          ? trimmedReplies.map((r, i) => `[Reply v${i + 2}]\n${r}`).join('\n\n')
          : undefined,
    };
    setReplyHistory(trimmedReplies);
    setAnalysis(updated);
    saveDraftToLocal(updated);
  }

  function handlePointRelabel(pointId: string, nextLabel: PointLabel) {
    if (!analysis) return;
    const updatedPoints = analysis.points.map((pt) => {
      if (pt.id !== pointId) return pt;
      return {
        ...pt,
        label: nextLabel,
        summary:
          nextLabel === 'missing'
            ? 'To be confirmed'
            : pt.summary === 'To be confirmed' && pt.quote
            ? `Confirmed: ${pt.quote}`
            : pt.summary,
        userEdited: true,
      };
    });
    const updated: BriefAnalysis = {
      ...analysis,
      points: updatedPoints,
      readiness: calculateReadiness(updatedPoints, analysis.conflicts),
    };
    setAnalysis(updated);
    saveDraftToLocal(updated);
  }

  function handleSaveSummaryEdit(pointId: string) {
    if (!analysis) return;
    const updatedPoints = analysis.points.map((pt) =>
      pt.id === pointId
        ? { ...pt, summary: editSummaryDraft.trim() || 'To be confirmed', userEdited: true }
        : pt
    );
    const updated: BriefAnalysis = {
      ...analysis,
      points: updatedPoints,
      readiness: calculateReadiness(updatedPoints, analysis.conflicts),
    };
    setAnalysis(updated);
    saveDraftToLocal(updated);
    setEditingPointId(null);
  }

  function handleToggleConflictResolved(conflictId: string) {
    if (!analysis) return;
    const updatedConflicts = analysis.conflicts.map((c) =>
      c.id === conflictId ? { ...c, resolved: !c.resolved } : c
    );
    const updated: BriefAnalysis = {
      ...analysis,
      conflicts: updatedConflicts,
      readiness: calculateReadiness(analysis.points, updatedConflicts),
    };
    setAnalysis(updated);
    saveDraftToLocal(updated);
  }

  async function copyToClipboard(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  const isSourceStale =
    Boolean(analysis) && requestText.trim() !== (analysis?.sourceText.trim() ?? '');

  const highlights = useMemo(() => {
    if (!analysis) return [];
    const list: Array<{
      id: string;
      label: string;
      match: NonNullable<BriefPoint['quoteMatch']>;
      tone: 'confirmed' | 'unclear' | 'conflict';
    }> = [];

    for (const pt of analysis.points) {
      if (pt.quoteMatch?.verified) {
        list.push({
          id: pt.id,
          label: `${pt.title} (${pt.label})`,
          match: pt.quoteMatch,
          tone: pt.label === 'confirmed' ? 'confirmed' : 'unclear',
        });
      }
    }

    for (const cf of analysis.conflicts) {
      if (cf.matchA?.verified) {
        list.push({
          id: `${cf.id}-a`,
          label: `Conflict: ${cf.title}`,
          match: cf.matchA,
          tone: 'conflict',
        });
      }
      if (cf.matchB?.verified) {
        list.push({
          id: `${cf.id}-b`,
          label: `Conflict: ${cf.title}`,
          match: cf.matchB,
          tone: 'conflict',
        });
      }
    }

    return list;
  }, [analysis]);

  const filteredPoints = useMemo(() => {
    if (!analysis) return [];
    if (labelFilter === 'all') return analysis.points;
    return analysis.points.filter((p) => p.label === labelFilter);
  }, [analysis, labelFilter]);

  const prioritizedQuestions = useMemo(() => {
    if (!analysis) return [];
    return getPrioritizedQuestions(analysis.points, analysis.conflicts);
  }, [analysis]);

  const signOffHref = useMemo(() => {
    if (!analysis) return '';
    const payload = buildSignOffPayload(analysis);
    const { queryString } = encodeSignOffLink(payload);
    return `/signoff?${queryString}`;
  }, [analysis]);

  async function handleCopySignOffLink() {
    if (!signOffHref) return;
    const absoluteUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${signOffHref}` : signOffHref;
    await copyToClipboard('signoff', absoluteUrl);
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">BriefReady</h1>
                <span className="hidden rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-block">
                  AI proposes · Code verifies · You decide
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Turn informal client messages into quote-verified briefs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {analysis && (
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium md:inline-flex ${
                  analysis.engine === 'fallback'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
                title={analysis.fallbackReason || `Powered by ${analysis.modelName}`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    analysis.engine === 'fallback' ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                />
                {analysis.engine === 'openrouter'
                  ? `OpenRouter · ${analysis.modelName.split('/').pop()}`
                  : analysis.engine === 'gemini'
                  ? `Gemini · ${analysis.modelName}`
                  : 'Rule-Based Fallback'}
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowJudgeGuide((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                showJudgeGuide
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-indigo-600" />
              Judge Guide
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowDraftsMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <History className="h-3.5 w-3.5" />
                Drafts ({savedDrafts.length})
              </button>
              {showDraftsMenu && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-lg z-40">
                  <div className="flex items-center justify-between px-2 py-1 text-xs font-semibold text-slate-500">
                    <span>Local Drafts</span>
                    {savedDrafts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSavedDrafts([]);
                          localStorage.removeItem(STORAGE_KEY);
                          setShowDraftsMenu(false);
                        }}
                        className="inline-flex items-center gap-1 text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" /> Clear
                      </button>
                    )}
                  </div>
                  {savedDrafts.length === 0 ? (
                    <p className="px-2 py-3 text-xs text-slate-400">No saved drafts yet.</p>
                  ) : (
                    <div className="mt-1 max-h-60 space-y-1 overflow-y-auto">
                      {savedDrafts.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setAnalysis(d);
                            setRequestText(d.sourceText);
                            setReplyText(d.replyText ?? '');
                            setShowDraftsMenu(false);
                          }}
                          className="w-full rounded-lg p-2 text-left hover:bg-slate-50"
                        >
                          <p className="truncate text-xs font-medium text-slate-800">
                            {d.sourceText}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {d.readiness.score}% ready · {d.readiness.confirmedCount} confirmed
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Shield className="h-3.5 w-3.5 text-indigo-600" />
              Privacy &amp; Limits
            </button>

            {analysis && (
              <div className="hidden items-center gap-1 sm:flex">
                <button
                  type="button"
                  onClick={() => void handleCopySignOffLink()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  title="Copy tamper-evident zero-account client sign-off link"
                >
                  {copiedId === 'signoff' ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Link Copied
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" /> Share Sign-Off
                    </>
                  )}
                </button>
                <a
                  href={signOffHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  title="Preview client sign-off page in a new tab"
                >
                  Preview
                </a>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Collapsible 15-Second Judge Guide */}
      {showJudgeGuide && (
        <div className="no-print border-b border-indigo-200 bg-indigo-50/80">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-3 px-4 py-3 text-xs text-indigo-950 sm:grid-cols-3 sm:px-6">
            <div className="rounded-xl bg-white/90 p-3 border border-indigo-100">
              <p className="font-bold text-indigo-700">1. Proof Check</p>
              <p className="mt-0.5 text-slate-600">
                Click any quote pill on the right to highlight &amp; scroll to the exact phrase on
                the left. Unverified quotes cannot stay Confirmed.
              </p>
            </div>
            <div className="rounded-xl bg-white/90 p-3 border border-indigo-100">
              <p className="font-bold text-indigo-700">2. Client Reply Loop</p>
              <p className="mt-0.5 text-slate-600">
                Click <strong>Fill sample reply</strong> then <strong>Merge Reply</strong> to see
                the Before → After Change List and live Readiness jump.
              </p>
            </div>
            <div className="rounded-xl bg-white/90 p-3 border border-indigo-100">
              <p className="font-bold text-indigo-700">3. Conflict Detector</p>
              <p className="mt-0.5 text-slate-600">
                Click <strong>2. Contradictory Request</strong> below to test clashing deadlines,
                budgets, and scope complexity alerts.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Judge Quick-Test Bar */}
      <div className="no-print border-b border-slate-200 bg-slate-100/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
          <span className="mr-1 text-xs font-semibold text-slate-600">Quick Test Presets:</span>
          {JUDGE_PRESETS.map((preset) => {
            const isActive = activePreset?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetClick(preset)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  isActive
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
                }`}
                title={preset.description}
              >
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split-Pane Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT COLUMN: Input + Source Highlighter + Client Reply Loop */}
          <section className="no-print space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="client-request-input"
                  className="text-sm font-bold text-slate-900"
                >
                  1. Paste Client Request
                </label>
                <span className="text-xs text-slate-400">
                  {requestText.length} / {MAX_INPUT_CHARS}
                </span>
              </div>
              <textarea
                id="client-request-input"
                rows={5}
                maxLength={MAX_INPUT_CHARS}
                value={requestText}
                onChange={(e) => {
                  setRequestText(e.target.value);
                  setActivePreset(null);
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && requestText.trim().length >= 3) {
                    void runAnalyze({ reqText: requestText });
                  }
                }}
                placeholder="Paste a client email, WhatsApp, or Slack message... (Ctrl+Enter to analyze)"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500">
                  {isSourceStale ? (
                    <span className="font-semibold text-amber-700">
                      Text modified — click Analyze to refresh
                    </span>
                  ) : (
                    'Do not paste personal or confidential info.'
                  )}
                </p>
                <button
                  type="button"
                  disabled={loading || requestText.trim().length < 3}
                  onClick={() => void runAnalyze({ reqText: requestText })}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      {analysis ? 'Re-Analyze Request' : 'Analyze Request'}
                    </>
                  )}
                </button>
              </div>
              {error && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}
            </div>

            {/* Proof-Checked Source Highlighting */}
            {analysis && (
              <SourceHighlighter
                title="Original Request (Proof-Checked)"
                text={analysis.sourceText}
                sourceKey="request"
                highlights={highlights}
                activeHighlightId={activeHighlightId}
                onSelectHighlight={(id) => setActiveHighlightId(id)}
              />
            )}

            {analysis?.replyText && (
              <SourceHighlighter
                title="Client Reply (Proof-Checked)"
                text={analysis.replyText}
                sourceKey="reply"
                highlights={highlights}
                activeHighlightId={activeHighlightId}
                onSelectHighlight={(id) => setActiveHighlightId(id)}
              />
            )}

            {/* Client Reply Loop (Improvement #2) */}
            {analysis && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquarePlus className="h-4 w-4 text-indigo-600" />
                    <h2 className="text-sm font-bold text-slate-900">
                      2. Client Reply Loop (Next: v{(analysis.currentVersion ?? 1) + 1})
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {replyHistory.length === 0 && activePreset?.suggestedReply && (
                      <button
                        type="button"
                        onClick={() => setReplyText(activePreset.suggestedReply!)}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Fill v2 reply
                      </button>
                    )}
                    {replyHistory.length >= 1 && activePreset?.suggestedReply2 && (
                      <button
                        type="button"
                        onClick={() => setReplyText(activePreset.suggestedReply2!)}
                        className="text-xs font-semibold text-amber-700 hover:underline"
                      >
                        Fill v3 scope-creep reply
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Paste the client&apos;s answers to merge confirmed points and see what changed.
                </p>
                <textarea
                  rows={3}
                  maxLength={MAX_INPUT_CHARS}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Paste the client's reply here..."
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={loading || replyText.trim().length < 3}
                    onClick={() =>
                      void runAnalyze({
                        reqText: requestText,
                        repText: replyText,
                        isReplyMerge: true,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Merge Reply &amp; Show Changes
                  </button>
                </div>

                {analysis.changes.length > 0 && (
                  <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                      Change List ({analysis.changes.length} updates)
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {analysis.changes.map((chg) => (
                        <li
                          key={chg.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-indigo-100 bg-white px-2.5 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">{chg.title}:</span>{' '}
                            <span className="text-slate-600">{chg.nextSummary}</span>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                            {chg.previousLabel} <ArrowRight className="h-3 w-3" /> {chg.nextLabel}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* RIGHT COLUMN: Readiness, Conflicts, Editable Review, Brief, Questions */}
          <section className="print-only-full space-y-5 lg:col-span-7">
            {!analysis ? (
              <div className="flex h-full min-h-[440px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <FileText className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-900">
                  Separate facts from guesswork before you quote
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-500">
                  BriefReady checks every claim against the client&apos;s exact words, flags vague
                  or conflicting requirements, and prioritizes what to ask next.
                </p>

                <div className="mt-6 grid w-full max-w-lg grid-cols-2 gap-2.5 text-left text-xs sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-indigo-700">1. Paste</p>
                    <p className="mt-0.5 text-slate-600">Drop in any chat or email</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-indigo-700">2. Proof Check</p>
                    <p className="mt-0.5 text-slate-600">Every quote is verified</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-indigo-700">3. Reply Loop</p>
                    <p className="mt-0.5 text-slate-600">Merge answers &amp; diff</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-indigo-700">4. Export</p>
                    <p className="mt-0.5 text-slate-600">Brief, PDF &amp; questions</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handlePresetClick(JUDGE_PRESETS[0])}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
                >
                  <Sparkles className="h-4 w-4" />
                  Run Live Demo (&ldquo;Build a modern website quickly&rdquo;)
                </button>
              </div>
            ) : (
              <>
                {analysis.fallbackReason && analysis.engine === 'fallback' && (
                  <div className="no-print flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <strong>Rule-Based Fallback Mode:</strong>{' '}
                      {analysis.fallbackReason.replace(/\.?$/, '.')} Every quote is still 100%
                      verified against the client text.
                    </div>
                  </div>
                )}

                <ReadinessCard readiness={analysis.readiness} />

                {/* Conflict Detector Banner (Improvement #3) */}
                {analysis.conflicts.length > 0 && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-5 w-5 text-rose-600" />
                      <h2 className="text-sm font-bold text-rose-950">
                        Conflict Detector ({analysis.conflicts.filter((c) => !c.resolved).length}{' '}
                        active)
                      </h2>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {analysis.conflicts.map((cf) => (
                        <div
                          key={cf.id}
                          className={`rounded-xl border p-3 transition ${
                            cf.resolved
                              ? 'border-slate-200 bg-white/60 opacity-70'
                              : 'border-rose-200 bg-white shadow-xs'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold uppercase text-rose-800">
                                {cf.severity}
                              </span>
                              <span className="text-sm font-semibold text-slate-900">
                                {cf.title}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleConflictResolved(cf.id)}
                              className="no-print rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {cf.resolved ? 'Reopen' : 'Mark Resolved'}
                            </button>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">{cf.description}</p>
                          <div className="mt-2 flex flex-wrap gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => setActiveHighlightId(`${cf.id}-a`)}
                              className="rounded bg-rose-100 px-2 py-0.5 font-mono text-rose-900 hover:ring-2 hover:ring-rose-400"
                            >
                              &ldquo;{cf.quoteA}&rdquo;
                            </button>
                            <span className="self-center text-slate-400">vs</span>
                            <button
                              type="button"
                              onClick={() => setActiveHighlightId(`${cf.id}-b`)}
                              className="rounded bg-rose-100 px-2 py-0.5 font-mono text-rose-900 hover:ring-2 hover:ring-rose-400"
                            >
                              &ldquo;{cf.quoteB}&rdquo;
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Navigation Tabs */}
                <div className="no-print flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setActiveTab('review')}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      activeTab === 'review'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Review Points ({analysis.points.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('brief')}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      activeTab === 'brief'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Brief &amp; Checklist
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('questions')}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      activeTab === 'questions'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Client Questions ({prioritizedQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('thread')}
                    className={`relative flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      activeTab === 'thread'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Thread (v{analysis.currentVersion ?? 1})
                    {(analysis.scopeCreepAlerts?.filter((a) => !a.acknowledged).length ?? 0) > 0 && (
                      <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                        {analysis.scopeCreepAlerts?.filter((a) => !a.acknowledged).length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('estimate')}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      activeTab === 'estimate'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Estimate
                  </button>
                </div>

                {/* TAB 1: REVIEW POINTS */}
                {activeTab === 'review' && (
                  <div className="space-y-3">
                    {/* Filter Pills */}
                    <div className="no-print flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All (${analysis.points.length})` },
                          { id: 'confirmed', label: `Confirmed (${analysis.readiness.confirmedCount})` },
                          { id: 'unclear', label: `Unclear (${analysis.readiness.unclearCount})` },
                          { id: 'missing', label: `Missing (${analysis.readiness.missingCount})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setLabelFilter(f.id)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                            labelFilter === f.id
                              ? 'bg-slate-900 text-white'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {filteredPoints.map((pt) => {
                      const badgeStyle =
                        pt.label === 'confirmed'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                          : pt.label === 'unclear'
                          ? 'bg-amber-100 text-amber-900 border-amber-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200';

                      const LabelIcon =
                        pt.label === 'confirmed'
                          ? CheckCircle2
                          : pt.label === 'unclear'
                          ? HelpCircle
                          : XCircle;

                      return (
                        <div
                          key={pt.id}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}
                              >
                                <LabelIcon className="h-3.5 w-3.5" />
                                {pt.label}
                              </span>
                              <h3 className="text-sm font-bold text-slate-900">{pt.title}</h3>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
                                Weight {pt.weight}%
                              </span>
                              {pt.userEdited && (
                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                                  Edited by you
                                </span>
                              )}
                            </div>

                            {/* Human Oversight: Relabel Controls */}
                            <div className="no-print flex items-center gap-1">
                              {(['confirmed', 'unclear', 'missing'] as PointLabel[]).map((lbl) => (
                                <button
                                  key={lbl}
                                  type="button"
                                  onClick={() => handlePointRelabel(pt.id, lbl)}
                                  className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize transition ${
                                    pt.label === lbl
                                      ? 'bg-slate-900 text-white'
                                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  }`}
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Summary or Inline Editor */}
                          {editingPointId === pt.id ? (
                            <div className="mt-2.5 flex gap-2">
                              <input
                                type="text"
                                value={editSummaryDraft}
                                onChange={(e) => setEditSummaryDraft(e.target.value)}
                                className="flex-1 rounded-lg border border-indigo-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveSummaryEdit(pt.id)}
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <div className="mt-2 flex items-start justify-between gap-2">
                              <p className="text-sm text-slate-700">{pt.summary}</p>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPointId(pt.id);
                                  setEditSummaryDraft(pt.summary);
                                }}
                                className="no-print shrink-0 text-xs font-medium text-indigo-600 hover:underline"
                              >
                                Edit
                              </button>
                            </div>
                          )}

                          {/* Proof Check Quote Pill */}
                          {pt.quote && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setActiveHighlightId(pt.id)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-mono transition ${
                                  pt.quoteMatch?.verified
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:ring-2 hover:ring-emerald-400'
                                    : 'border-rose-200 bg-rose-50 text-rose-900'
                                }`}
                                title="Click to highlight in source text"
                              >
                                <span>&ldquo;{pt.quote}&rdquo;</span>
                                {pt.quoteMatch?.verified && (
                                  <span className="font-sans text-[10px] font-semibold text-emerald-700">
                                    ✓ Verified
                                  </span>
                                )}
                              </button>

                              {pt.vagueTerms.map((term) => (
                                <span
                                  key={term}
                                  className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900"
                                >
                                  vague: &ldquo;{term}&rdquo;
                                </span>
                              ))}
                            </div>
                          )}

                          {pt.label === 'confirmed' && !pt.quote && pt.userEdited && (
                            <p className="mt-2 text-xs text-slate-500">
                              Confirmed manually without a source quote.
                            </p>
                          )}

                          {pt.unverifiedReason && (
                            <p className="mt-2 text-xs text-rose-700">{pt.unverifiedReason}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TAB 2: EDITABLE BRIEF & PRE-START CHECKLIST */}
                {activeTab === 'brief' && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Client-Ready Brief &amp; Pre-Start Checklist
                        </h2>
                        <p className="text-xs text-slate-500">
                          Confirmed items are backed by quotes. Open items explicitly read &ldquo;To
                          be confirmed&rdquo;.
                        </p>
                      </div>
                      <div className="no-print flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5" /> Print / PDF
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboard('brief', formatMarkdownBrief(analysis))
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          {copiedId === 'brief' ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied Markdown
                            </>
                          ) : (
                            <>
                              <ClipboardCopy className="h-3.5 w-3.5" /> Copy Markdown Brief
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Interactive Pre-Start Checklist */}
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Pre-Quote Readiness Checklist
                      </p>
                      <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {analysis.points.map((pt) => {
                          const done = pt.label === 'confirmed';
                          return (
                            <button
                              key={`chk-${pt.id}`}
                              type="button"
                              onClick={() =>
                                handlePointRelabel(pt.id, done ? 'unclear' : 'confirmed')
                              }
                              className="flex items-center gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-white"
                            >
                              {done ? (
                                <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                              ) : (
                                <Square className="h-4 w-4 shrink-0 text-slate-400" />
                              )}
                              <span
                                className={
                                  done ? 'font-medium text-slate-900' : 'text-slate-600'
                                }
                              >
                                {pt.title}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {analysis.points.map((pt) => (
                        <div
                          key={pt.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                        >
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              {pt.title}
                            </p>
                            <p
                              className={`mt-0.5 text-sm font-medium ${
                                pt.label === 'confirmed'
                                  ? 'text-slate-900'
                                  : 'italic text-amber-800'
                              }`}
                            >
                              {pt.label === 'confirmed' ? pt.summary : 'To be confirmed'}
                            </p>
                            {pt.quote && (
                              <p className="mt-1 font-mono text-xs text-slate-500">
                                Evidence: &ldquo;{pt.quote}&rdquo;
                              </p>
                            )}
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                              pt.label === 'confirmed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : pt.label === 'unclear'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {pt.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 3: PRIORITISED QUESTIONS */}
                {activeTab === 'questions' && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Prioritised Client Questions
                        </h2>
                        <p className="text-xs text-slate-500">
                          Ranked automatically by conflict risk and scope weight.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard('questions', formatClientQuestions(analysis))
                        }
                        className="no-print inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        {copiedId === 'questions' ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Copied Message
                          </>
                        ) : (
                          <>
                            <ClipboardCopy className="h-3.5 w-3.5" /> Copy Questions for Client
                          </>
                        )}
                      </button>
                    </div>

                    {prioritizedQuestions.length === 0 ? (
                      <div className="py-8 text-center text-sm font-medium text-emerald-700">
                        All 8 brief categories are confirmed with no active conflicts!
                      </div>
                    ) : (
                      <ol className="mt-4 space-y-2.5">
                        {prioritizedQuestions.map((q) => (
                          <li
                            key={q.id}
                            className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                              {q.rank}
                            </span>
                            <div className="flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-slate-700">
                                  {q.categoryLabel}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    q.sourceType === 'conflict'
                                      ? 'bg-rose-100 text-rose-800'
                                      : q.severityOrLabel === 'Missing'
                                      ? 'bg-slate-200 text-slate-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {q.severityOrLabel}
                                </span>
                              </div>
                              <p className="mt-1 text-sm text-slate-900">{q.question}</p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}

                {/* TAB 4: MULTI-TURN THREAD & SCOPE-CREEP LEDGER */}
                {activeTab === 'thread' && (
                  <ThreadLedgerPanel
                    turns={
                      analysis.threadTurns ?? [
                        {
                          version: 1,
                          label: 'v1 Request',
                          text: analysis.sourceText,
                          createdAt: analysis.createdAt,
                          readinessScore: analysis.readiness.score,
                          pointsSnapshot: analysis.points,
                          conflictsSnapshot: analysis.conflicts,
                          changes: [],
                          scopeCreepAlerts: [],
                        },
                      ]
                    }
                    alerts={analysis.scopeCreepAlerts ?? []}
                    onToggleAcknowledgeAlert={handleToggleAcknowledgeAlert}
                    onRollbackCategory={handleRollbackCategory}
                    onRestoreTurn={handleRestoreTurn}
                  />
                )}

                {/* TAB 5: QUOTE-ANCHORED EFFORT & RISK ESTIMATOR */}
                {activeTab === 'estimate' && (
                  <EffortEstimatePanel
                    points={analysis.points}
                    conflicts={analysis.conflicts}
                  />
                )}
              </>
            )}
          </section>
        </div>
      </main>

      <ResponsibleDesignModal
        open={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
      />
    </div>
  );
}
