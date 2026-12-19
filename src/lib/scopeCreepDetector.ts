import type { BriefPoint, ScopeCreepAlert } from './types';

function parseBudgetAmount(text: string | null | undefined): { value: number; raw: string } | null {
  if (!text) return null;
  const match = text.match(
    /(?:[$€£₹]\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?|\b(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\s?(?:usd|eur|inr|gbp|dollars)\b)/i
  );
  if (!match) return null;
  const numStr = (match[1] ?? match[3] ?? '').replace(/,/g, '');
  const isK = Boolean(match[2] ?? match[4]);
  const parsed = Number.parseFloat(numStr);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return {
    value: isK ? parsed * 1000 : parsed,
    raw: match[0].trim(),
  };
}

function parseDurationDays(text: string | null | undefined): { days: number; raw: string } | null {
  if (!text) return null;
  const relMatch = text.match(/\b(?:in|within|takes?|over)?\s*(\d+)\s+(days?|weeks?|months?)\b/i);
  if (relMatch) {
    const qty = Number.parseInt(relMatch[1], 10);
    const unit = relMatch[2].toLowerCase();
    const mult = unit.startsWith('month') ? 30 : unit.startsWith('week') ? 7 : 1;
    return { days: qty * mult, raw: relMatch[0].trim() };
  }
  const urgentMatch = text.match(/\b(?:by\s+(?:tomorrow|tonight|this\s+friday|friday|eow)|asap|right\s+away)\b/i);
  if (urgentMatch) {
    return { days: 3, raw: urgentMatch[0].trim() };
  }
  return null;
}

function parsePageCount(text: string | null | undefined): { count: number; raw: string } | null {
  if (!text) return null;
  const m = text.match(/\b(\d+)\s+pages?\b/i);
  if (!m) return null;
  const count = Number.parseInt(m[1], 10);
  if (!Number.isFinite(count) || count <= 0) return null;
  return { count, raw: m[0].trim() };
}

const COMPLEX_FEATURE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'user accounts / login', regex: /\b(?:user\s+accounts?|login|sign[- ]?up|authentication|auth)\b/i },
  { label: 'admin dashboard', regex: /\b(?:admin\s+dashboard|admin\s+panel|back[- ]?office)\b/i },
  { label: 'payments / checkout', regex: /\b(?:payment(?:s|\s+gateway|\s+processing)?|stripe|razorpay|checkout)\b/i },
  { label: 'e-commerce / cart', regex: /\b(?:e-?commerce|shopping\s+cart|online\s+store)\b/i },
  { label: 'booking system', regex: /\b(?:booking(?:\s+system)?|appointments?|scheduling)\b/i },
  { label: 'real-time chat', regex: /\b(?:real-?time\s+chat|live\s+chat|messaging)\b/i },
  { label: 'CMS / blog', regex: /\b(?:cms|content\s+management|blog\s+system)\b/i },
  { label: 'API integration', regex: /\b(?:api\s+integration|crm\s+integration|webhook(?:s)?)\b/i },
  { label: 'multi-language support', regex: /\b(?:multi-?language|i18n|localization)\b/i },
  { label: 'mobile app', regex: /\b(?:mobile\s+app|ios\s+app|android\s+app)\b/i },
];

function norm(s: string | null | undefined): string {
  return (s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Deterministic Scope-Creep Detector (Round 3 — Improvement 1):
 * Compares the newly merged brief against the previous turn's confirmed baseline
 * and flags silent scope expansion, tightened deadlines, reduced budgets, and
 * substantive changes to previously confirmed points.
 */
export function detectScopeCreep(params: {
  previousPoints: BriefPoint[];
  nextPoints: BriefPoint[];
  previousTurnVersion: number;
  turnVersion: number;
  latestReplyText: string;
}): ScopeCreepAlert[] {
  const { previousPoints, nextPoints, previousTurnVersion, turnVersion, latestReplyText } = params;
  const alerts: ScopeCreepAlert[] = [];
  const prevByCat = new Map(previousPoints.map((p) => [p.category, p]));

  const pushAlert = (alert: Omit<ScopeCreepAlert, 'id' | 'acknowledged'>) => {
    alerts.push({
      ...alert,
      id: `sc-v${turnVersion}-${alert.category}-${alerts.length}`,
      acknowledged: false,
    });
  };

  for (const nextPt of nextPoints) {
    const prevPt = prevByCat.get(nextPt.category);
    if (!prevPt) continue;

    // 1. Budget Reduced Check
    if (nextPt.category === 'budget_constraints' && prevPt.label === 'confirmed') {
      const prevBudget = parseBudgetAmount(prevPt.quote ?? prevPt.summary);
      const nextBudget =
        parseBudgetAmount(latestReplyText) ?? parseBudgetAmount(nextPt.quote ?? nextPt.summary);

      if (prevBudget && nextBudget && nextBudget.value < prevBudget.value) {
        pushAlert({
          turnVersion,
          previousTurnVersion,
          category: nextPt.category,
          title: 'Budget Reduced',
          type: 'budget_reduced',
          severity: 'high',
          previousQuote: prevPt.quote ?? prevBudget.raw,
          previousSummary: prevPt.summary,
          newQuote: nextBudget.raw,
          newSummary: nextPt.summary,
          explanation: `Budget dropped from ${prevBudget.raw} (v${previousTurnVersion}) to ${nextBudget.raw} (v${turnVersion}).`,
        });
        continue;
      }
    }

    // 2. Deadline Tightened Check
    if (nextPt.category === 'deadline' && prevPt.label === 'confirmed') {
      const prevDur = parseDurationDays(prevPt.quote ?? prevPt.summary);
      const nextDur =
        parseDurationDays(latestReplyText) ?? parseDurationDays(nextPt.quote ?? nextPt.summary);

      if (prevDur && nextDur && nextDur.days < prevDur.days) {
        pushAlert({
          turnVersion,
          previousTurnVersion,
          category: nextPt.category,
          title: 'Deadline Tightened',
          type: 'deadline_tightened',
          severity: 'high',
          previousQuote: prevPt.quote ?? prevDur.raw,
          previousSummary: prevPt.summary,
          newQuote: nextDur.raw,
          newSummary: nextPt.summary,
          explanation: `Timeline tightened from "${prevDur.raw}" (v${previousTurnVersion}) to "${nextDur.raw}" (v${turnVersion}).`,
        });
        continue;
      }
    }

    // 3. Scope Expansion Check (page count jump or newly introduced complex features)
    if (nextPt.category === 'features' || nextPt.category === 'deliverable') {
      const baselineText = `${prevPt.quote ?? ''} ${prevPt.summary ?? ''}`;
      const newFeatures: Array<{ label: string; quote: string }> = [];

      for (const feat of COMPLEX_FEATURE_PATTERNS) {
        const inReply = latestReplyText.match(feat.regex);
        const alreadyInPrev = feat.regex.test(baselineText);
        if (inReply && !alreadyInPrev) {
          newFeatures.push({ label: feat.label, quote: inReply[0] });
        }
      }

      const prevPages = parsePageCount(baselineText);
      const nextPages = parsePageCount(latestReplyText);

      if (nextPt.category === 'features' && prevPages && nextPages && nextPages.count > prevPages.count) {
        pushAlert({
          turnVersion,
          previousTurnVersion,
          category: nextPt.category,
          title: 'Page Count Expanded',
          type: 'scope_expansion',
          severity: 'high',
          previousQuote: prevPt.quote ?? prevPages.raw,
          previousSummary: prevPt.summary,
          newQuote: nextPages.raw,
          newSummary: nextPt.summary,
          explanation: `Scope grew from ${prevPages.raw} (v${previousTurnVersion}) to ${nextPages.raw} (v${turnVersion}).`,
        });
        continue;
      }

      if (nextPt.category === 'features' && newFeatures.length > 0 && prevPt.label === 'confirmed') {
        const labels = newFeatures.map((f) => f.label).join(', ');
        pushAlert({
          turnVersion,
          previousTurnVersion,
          category: nextPt.category,
          title: 'Silent Scope Expansion',
          type: 'scope_expansion',
          severity: 'high',
          previousQuote: prevPt.quote,
          previousSummary: prevPt.summary,
          newQuote: newFeatures[0].quote,
          newSummary: nextPt.summary,
          explanation: `v${turnVersion} introduced new feature(s) not in the v${previousTurnVersion} confirmed scope: ${labels}.`,
        });
        continue;
      }
    }

    // 4. Generic Confirmed Point Modified Check
    if (
      prevPt.label === 'confirmed' &&
      nextPt.label === 'confirmed' &&
      norm(prevPt.summary) !== norm(nextPt.summary) &&
      norm(prevPt.quote) !== norm(nextPt.quote)
    ) {
      pushAlert({
        turnVersion,
        previousTurnVersion,
        category: nextPt.category,
        title: `${nextPt.title} Changed`,
        type: 'confirmed_changed',
        severity: 'medium',
        previousQuote: prevPt.quote,
        previousSummary: prevPt.summary,
        newQuote: nextPt.quote,
        newSummary: nextPt.summary,
        explanation: `Previously confirmed "${nextPt.title}" changed between v${previousTurnVersion} and v${turnVersion}.`,
      });
    }
  }

  return alerts;
}
