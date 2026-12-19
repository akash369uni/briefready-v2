import type { BriefPoint, ConflictItem, PointCategory } from './types';

export interface EffortLineItem {
  id: string;
  category: PointCategory | 'conflict';
  title: string;
  status: 'confirmed' | 'unestimated';
  label: string;
  evidenceQuote: string | null;
  minHours: number;
  maxHours: number;
  note: string;
}

export interface EffortEstimate {
  confirmedMinHours: number;
  confirmedMaxHours: number;
  riskBufferMinHours: number;
  riskBufferMaxHours: number;
  totalMinHours: number;
  totalMaxHours: number;
  confirmedDaysMin: number;
  confirmedDaysMax: number;
  totalDaysMin: number;
  totalDaysMax: number;
  uncertaintyPercent: number;
  items: EffortLineItem[];
  unestimatedCount: number;
}

const FEATURE_HEURISTICS: Array<{
  label: string;
  regex: RegExp;
  minHours: number;
  maxHours: number;
}> = [
  { label: 'User accounts & authentication', regex: /\b(?:user\s+accounts?|login|sign[- ]?up|authentication|auth)\b/i, minHours: 10, maxHours: 16 },
  { label: 'Admin dashboard', regex: /\b(?:admin\s+dashboard|admin\s+panel|back[- ]?office)\b/i, minHours: 12, maxHours: 20 },
  { label: 'Payments / Stripe checkout', regex: /\b(?:payment(?:s|\s+gateway|\s+processing)?|stripe|razorpay|checkout)\b/i, minHours: 8, maxHours: 14 },
  { label: 'E-commerce store & cart', regex: /\b(?:e-?commerce|shopping\s+cart|online\s+store)\b/i, minHours: 14, maxHours: 24 },
  { label: 'Booking / scheduling system', regex: /\b(?:booking(?:\s+system)?|appointments?|scheduling)\b/i, minHours: 8, maxHours: 14 },
  { label: 'Real-time chat / messaging', regex: /\b(?:real-?time\s+chat|live\s+chat|messaging)\b/i, minHours: 12, maxHours: 22 },
  { label: 'CMS / blog system', regex: /\b(?:cms|content\s+management|blog(?:\s+system)?)\b/i, minHours: 5, maxHours: 10 },
  { label: 'Search & filters', regex: /\b(?:search|filters?)\b/i, minHours: 4, maxHours: 8 },
  { label: 'Contact form & emails', regex: /\b(?:contact\s+form|newsletter|order\s+emails?)\b/i, minHours: 2, maxHours: 4 },
  { label: 'Multi-language support', regex: /\b(?:multi-?language|i18n|localization)\b/i, minHours: 6, maxHours: 12 },
];

const RISK_BUFFERS: Record<PointCategory, { minHours: number; maxHours: number; reason: string }> = {
  deliverable: { minHours: 6, maxHours: 14, reason: 'Core deliverable is not clearly confirmed yet.' },
  features: { minHours: 8, maxHours: 20, reason: 'Unsettled pages/features create the widest scope variance.' },
  deadline: { minHours: 2, maxHours: 6, reason: 'Rush or unclear deadlines add coordination & buffer risk.' },
  definition_of_done: { minHours: 3, maxHours: 8, reason: 'Missing acceptance criteria risks extra revision cycles.' },
  content: { minHours: 3, maxHours: 7, reason: 'Unconfirmed copy/asset ownership may require content prep.' },
  budget_constraints: { minHours: 2, maxHours: 5, reason: 'Unconfirmed technical/hosting constraints may add rework.' },
  responsibilities: { minHours: 1, maxHours: 3, reason: 'Unclear reviewer/deployment ownership adds handoff time.' },
  visual_style: { minHours: 2, maxHours: 6, reason: 'Vague style words ("modern", "clean") can trigger extra design rounds.' },
};

function parseConfirmedDeliverableHours(text: string): { min: number; max: number; note: string } {
  const lower = text.toLowerCase();
  if (lower.includes('mobile app')) return { min: 24, maxHours: 40, max: 40, note: 'Baseline mobile app shell & setup' } as { min: number; max: number; note: string };
  if (lower.includes('e-commerce') || lower.includes('shopify')) {
    return { min: 10, max: 16, note: 'Storefront setup, theme & catalog base' };
  }
  if (lower.includes('dashboard') || lower.includes('portal') || lower.includes('saas') || lower.includes('web app')) {
    return { min: 12, max: 20, note: 'Web app architecture, layout & routing base' };
  }
  if (lower.includes('landing page')) {
    return { min: 6, max: 10, note: 'Single-page responsive design & build' };
  }
  if (lower.includes('logo')) {
    return { min: 4, max: 8, note: 'Concept exploration & final vector assets' };
  }
  return { min: 8, max: 14, note: 'Core website setup, responsive layout & deployment' };
}

/**
 * Quote-Anchored Effort & Risk-Band Estimator (Round 3 — Improvement 3):
 * Computes baseline hours ONLY from Confirmed items with verified quotes.
 * Every Unclear/Missing item and active Conflict is explicitly marked
 * "Unestimated — pending confirmation" and contributes to the Risk Buffer band.
 */
export function calculateEffortEstimate(
  points: BriefPoint[],
  conflicts: ConflictItem[]
): EffortEstimate {
  const items: EffortLineItem[] = [];
  let confirmedMin = 0;
  let confirmedMax = 0;
  let riskMin = 0;
  let riskMax = 0;
  let unestimatedCount = 0;

  for (const pt of points) {
    if (pt.label !== 'confirmed') {
      const buf = RISK_BUFFERS[pt.category];
      riskMin += buf.minHours;
      riskMax += buf.maxHours;
      unestimatedCount++;
      items.push({
        id: `est-${pt.id}`,
        category: pt.category,
        title: pt.title,
        status: 'unestimated',
        label: pt.label === 'missing' ? 'Missing' : 'Unclear',
        evidenceQuote: pt.quote,
        minHours: buf.minHours,
        maxHours: buf.maxHours,
        note: `Unestimated — pending confirmation. ${buf.reason}`,
      });
      continue;
    }

    const source = `${pt.quote ?? ''} ${pt.summary ?? ''}`;

    if (pt.category === 'deliverable') {
      const base = parseConfirmedDeliverableHours(source);
      confirmedMin += base.min;
      confirmedMax += base.max;
      items.push({
        id: `est-${pt.id}`,
        category: pt.category,
        title: pt.title,
        status: 'confirmed',
        label: 'Confirmed',
        evidenceQuote: pt.quote,
        minHours: base.min,
        maxHours: base.max,
        note: base.note,
      });
      continue;
    }

    if (pt.category === 'features') {
      let matchedAny = false;
      const pageMatch = source.match(/\b(\d+)\s+pages?\b/i);
      if (pageMatch) {
        const count = Math.min(25, Math.max(1, Number.parseInt(pageMatch[1], 10)));
        const min = count * 2;
        const max = count * 3.5;
        confirmedMin += min;
        confirmedMax += Math.ceil(max);
        matchedAny = true;
        items.push({
          id: `est-${pt.id}-pages`,
          category: 'features',
          title: `${count} Confirmed Pages`,
          status: 'confirmed',
          label: 'Confirmed',
          evidenceQuote: pt.quote,
          minHours: Math.round(min),
          maxHours: Math.ceil(max),
          note: `~2–3.5 hrs per confirmed page (${pageMatch[0]}).`,
        });
      }

      for (const feat of FEATURE_HEURISTICS) {
        if (feat.regex.test(source)) {
          confirmedMin += feat.minHours;
          confirmedMax += feat.maxHours;
          matchedAny = true;
          items.push({
            id: `est-${pt.id}-${feat.label}`,
            category: 'features',
            title: feat.label,
            status: 'confirmed',
            label: 'Confirmed',
            evidenceQuote: pt.quote,
            minHours: feat.minHours,
            maxHours: feat.maxHours,
            note: 'Quote-backed confirmed feature estimate.',
          });
        }
      }

      if (!matchedAny) {
        confirmedMin += 4;
        confirmedMax += 8;
        items.push({
          id: `est-${pt.id}`,
          category: 'features',
          title: pt.title,
          status: 'confirmed',
          label: 'Confirmed',
          evidenceQuote: pt.quote,
          minHours: 4,
          maxHours: 8,
          note: 'Baseline confirmed feature scope.',
        });
      }
      continue;
    }

    if (pt.category === 'definition_of_done') {
      confirmedMin += 2;
      confirmedMax += 4;
      items.push({
        id: `est-${pt.id}`,
        category: pt.category,
        title: 'QA & Launch Sign-Off',
        status: 'confirmed',
        label: 'Confirmed',
        evidenceQuote: pt.quote,
        minHours: 2,
        maxHours: 4,
        note: 'Testing & approval against confirmed acceptance criteria.',
      });
      continue;
    }

    if (pt.category === 'visual_style') {
      confirmedMin += 2;
      confirmedMax += 4;
      items.push({
        id: `est-${pt.id}`,
        category: pt.category,
        title: 'Style Implementation',
        status: 'confirmed',
        label: 'Confirmed',
        evidenceQuote: pt.quote,
        minHours: 2,
        maxHours: 4,
        note: 'Aligned with confirmed visual reference / design system.',
      });
      continue;
    }

    // Other confirmed categories (content, budget, deadline, responsibilities)
    confirmedMin += 1;
    confirmedMax += 2;
    items.push({
      id: `est-${pt.id}`,
      category: pt.category,
      title: pt.title,
      status: 'confirmed',
      label: 'Confirmed',
      evidenceQuote: pt.quote,
      minHours: 1,
      maxHours: 2,
      note: 'Coordination / setup covered by confirmed constraint.',
    });
  }

  for (const cf of conflicts) {
    if (cf.resolved) continue;
    const min = cf.severity === 'high' ? 6 : 3;
    const max = cf.severity === 'high' ? 14 : 7;
    riskMin += min;
    riskMax += max;
    unestimatedCount++;
    items.push({
      id: `est-${cf.id}`,
      category: 'conflict',
      title: `Conflict: ${cf.title}`,
      status: 'unestimated',
      label: 'Conflict',
      evidenceQuote: `"${cf.quoteA}" vs "${cf.quoteB}"`,
      minHours: min,
      maxHours: max,
      note: 'Unestimated — resolve contradiction before locking a fixed price.',
    });
  }

  const totalMin = confirmedMin + riskMin;
  const totalMax = confirmedMax + riskMax;
  const uncertaintyPercent =
    totalMax > 0 ? Math.round(((riskMax) / totalMax) * 100) : 0;

  return {
    confirmedMinHours: Math.round(confirmedMin),
    confirmedMaxHours: Math.round(confirmedMax),
    riskBufferMinHours: Math.round(riskMin),
    riskBufferMaxHours: Math.round(riskMax),
    totalMinHours: Math.round(totalMin),
    totalMaxHours: Math.round(totalMax),
    confirmedDaysMin: Math.max(1, Math.ceil(confirmedMin / 6)),
    confirmedDaysMax: Math.max(1, Math.ceil(confirmedMax / 6)),
    totalDaysMin: Math.max(1, Math.ceil(totalMin / 6)),
    totalDaysMax: Math.max(1, Math.ceil(totalMax / 6)),
    uncertaintyPercent,
    items,
    unestimatedCount,
  };
}
