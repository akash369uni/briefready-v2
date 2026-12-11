import type {
  BriefPoint,
  ConflictItem,
  PointCategory,
  PrioritizedQuestion,
  ReadinessBreakdown,
} from './types';

export const CATEGORY_META: Record<
  PointCategory,
  { title: string; weight: number; defaultQuestion: string }
> = {
  deliverable: {
    title: 'Core Deliverable',
    weight: 20,
    defaultQuestion: 'What exact deliverable(s) should be handed over at the end?',
  },
  features: {
    title: 'Pages & Features',
    weight: 22,
    defaultQuestion: 'What must visitors or users be able to do, and which pages/screens do you need?',
  },
  deadline: {
    title: 'Deadline & Timeline',
    weight: 18,
    defaultQuestion: 'By what exact date must the project be live or delivered?',
  },
  definition_of_done: {
    title: 'Definition of Done',
    weight: 14,
    defaultQuestion: 'What must be true for you to approve the work as complete?',
  },
  content: {
    title: 'Content & Assets',
    weight: 10,
    defaultQuestion: 'Who is providing the text, images, branding, and copy?',
  },
  budget_constraints: {
    title: 'Budget & Constraints',
    weight: 8,
    defaultQuestion: 'What is your target budget range and any technical or hosting constraints?',
  },
  responsibilities: {
    title: 'Roles & Responsibilities',
    weight: 4,
    defaultQuestion: 'Who will review, give feedback, and handle hosting/domain setup?',
  },
  visual_style: {
    title: 'Visual Style',
    weight: 4,
    defaultQuestion: 'Can you share 2 reference sites or products whose style you like?',
  },
};

export function calculateReadiness(
  points: BriefPoint[],
  conflicts: ConflictItem[]
): ReadinessBreakdown {
  let earnedWeight = 0;
  let totalWeight = 0;

  let confirmedCount = 0;
  let unclearCount = 0;
  let missingCount = 0;
  let verifiedQuotesCount = 0;
  let totalQuotedPoints = 0;

  for (const pt of points) {
    const w = pt.weight || CATEGORY_META[pt.category]?.weight || 10;
    totalWeight += w;

    if (pt.label === 'confirmed') {
      confirmedCount++;
      earnedWeight += w;
    } else if (pt.label === 'unclear') {
      unclearCount++;
      earnedWeight += w * 0.4;
    } else {
      missingCount++;
    }

    if (pt.quote) {
      totalQuotedPoints++;
      if (pt.quoteMatch?.verified) {
        verifiedQuotesCount++;
      }
    }
  }

  const baseScore = totalWeight > 0 ? (earnedWeight / totalWeight) * 100 : 0;

  const activeConflicts = conflicts.filter((c) => !c.resolved);
  const conflictPenalty = activeConflicts.reduce(
    (sum, c) => sum + (c.severity === 'high' ? 12 : 6),
    0
  );

  const score = Math.max(0, Math.min(100, Math.round(baseScore - conflictPenalty)));

  let statusText: ReadinessBreakdown['statusText'] = 'Needs Clarification';
  if (activeConflicts.length > 0 || score < 45) {
    statusText = 'High Scope Risk';
  } else if (score >= 80 && missingCount === 0) {
    statusText = 'Ready to Quote';
  }

  return {
    score,
    confirmedCount,
    unclearCount,
    missingCount,
    activeConflictCount: activeConflicts.length,
    verifiedQuotesCount,
    totalQuotedPoints,
    statusText,
  };
}

/**
 * Ranks client questions by impact weight:
 * 1. Unresolved conflicts (highest risk)
 * 2. Missing vs Unclear
 * 3. Category weight descending
 */
export function getPrioritizedQuestions(
  points: BriefPoint[],
  conflicts: ConflictItem[]
): PrioritizedQuestion[] {
  const items: Array<Omit<PrioritizedQuestion, 'rank'> & { sortPriority: number }> = [];

  for (const c of conflicts) {
    if (c.resolved) continue;
    items.push({
      id: `q-${c.id}`,
      sourceType: 'conflict',
      categoryLabel: `Conflict: ${c.title}`,
      severityOrLabel: c.severity === 'high' ? 'High Conflict' : 'Conflict',
      weight: 100 + (c.severity === 'high' ? 20 : 10),
      question: c.question,
      relatedQuote: `"${c.quoteA}" vs "${c.quoteB}"`,
      sortPriority: c.severity === 'high' ? 1000 : 900,
    });
  }

  for (const pt of points) {
    if (pt.label === 'confirmed') continue;
    const q = pt.question?.trim() || CATEGORY_META[pt.category].defaultQuestion;
    const labelBoost = pt.label === 'missing' ? 50 : 20;
    items.push({
      id: `q-${pt.id}`,
      sourceType: 'point',
      categoryLabel: pt.title,
      severityOrLabel: pt.label === 'missing' ? 'Missing' : 'Unclear',
      weight: pt.weight,
      question: q,
      relatedQuote: pt.quote,
      sortPriority: pt.weight * 10 + labelBoost,
    });
  }

  items.sort((a, b) => b.sortPriority - a.sortPriority);

  return items.map((item, idx) => ({
    id: item.id,
    rank: idx + 1,
    sourceType: item.sourceType,
    categoryLabel: item.categoryLabel,
    severityOrLabel: item.severityOrLabel,
    weight: item.weight,
    question: item.question,
    relatedQuote: item.relatedQuote,
  }));
}
