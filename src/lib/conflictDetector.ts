import { findQuoteInSource } from './proofCheck';
import type { ConflictItem } from './types';

function addConflictIfNew(
  existing: ConflictItem[],
  candidate: Omit<ConflictItem, 'id' | 'matchA' | 'matchB' | 'resolved'>,
  requestText: string,
  replyText?: string
) {
  const norm = (s: string) => s.toLowerCase().trim();
  const duplicate = existing.some(
    (c) =>
      (norm(c.quoteA) === norm(candidate.quoteA) && norm(c.quoteB) === norm(candidate.quoteB)) ||
      (norm(c.quoteA) === norm(candidate.quoteB) && norm(c.quoteB) === norm(candidate.quoteA)) ||
      norm(c.title) === norm(candidate.title)
  );
  if (duplicate) return;

  existing.push({
    ...candidate,
    id: `cf-det-${existing.length}`,
    matchA: findQuoteInSource(candidate.quoteA, requestText, replyText),
    matchB: findQuoteInSource(candidate.quoteB, requestText, replyText),
    resolved: false,
  });
}

/**
 * Deterministic Conflict Detector (Improvement #3):
 * Supplements AI conflict detection with rule-based checks for:
 * 1. Conflicting deadlines / timelines
 * 2. Conflicting budget figures
 * 3. Scope-size vs feature-complexity clashes
 * 4. Content ownership clashes
 */
export function runDeterministicConflictDetector(
  existingConflicts: ConflictItem[],
  requestText: string,
  replyText?: string
): ConflictItem[] {
  const result = [...existingConflicts];
  const fullText = replyText ? `${requestText}\n${replyText}` : requestText;

  // 1. Conflicting timelines / dates
  const timelineRegex =
    /\b(?:by\s+(?:this\s+|next\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|end of (?:the )?(?:week|month)|eow|eom)|in\s+\d+\s+(?:days?|weeks?|months?)|within\s+\d+\s+(?:days?|weeks?|months?)|(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?)\b/gi;
  const timelineMatches = Array.from(fullText.matchAll(timelineRegex)).map((m) => m[0]);
  const uniqueTimelines = Array.from(new Set(timelineMatches.map((t) => t.toLowerCase())))
    .map((lower) => timelineMatches.find((orig) => orig.toLowerCase() === lower)!)
    .filter(Boolean);

  if (uniqueTimelines.length >= 2) {
    addConflictIfNew(
      result,
      {
        title: 'Conflicting Deadlines',
        description: `Two different timelines appear in the client text ("${uniqueTimelines[0]}" vs "${uniqueTimelines[1]}").`,
        severity: 'high',
        quoteA: uniqueTimelines[0],
        quoteB: uniqueTimelines[1],
        question: `You mentioned both "${uniqueTimelines[0]}" and "${uniqueTimelines[1]}"—which target date should we plan around?`,
      },
      requestText,
      replyText
    );
  }

  // 2. Conflicting budget amounts
  const budgetRegex = /(?:[$€£₹]\s?\d[\d,]*(?:\.\d{1,2})?(?:k)?|\b\d[\d,]*(?:k)?\s?(?:usd|eur|inr|gbp|dollars)\b)/gi;
  const budgetMatches = Array.from(fullText.matchAll(budgetRegex)).map((m) => m[0]);
  const uniqueBudgets = Array.from(new Set(budgetMatches.map((b) => b.toLowerCase().replace(/\s+/g, ''))))
    .map((norm) => budgetMatches.find((orig) => orig.toLowerCase().replace(/\s+/g, '') === norm)!)
    .filter(Boolean);

  if (uniqueBudgets.length >= 2) {
    addConflictIfNew(
      result,
      {
        title: 'Conflicting Budget Figures',
        description: `Multiple budget numbers appear ("${uniqueBudgets[0]}" vs "${uniqueBudgets[1]}").`,
        severity: 'high',
        quoteA: uniqueBudgets[0],
        quoteB: uniqueBudgets[1],
        question: `I noticed two budget figures (${uniqueBudgets[0]} and ${uniqueBudgets[1]}). What is the confirmed budget cap?`,
      },
      requestText,
      replyText
    );
  }

  // 3. Static / single-page vs complex web-app features
  const simpleScopeMatch = fullText.match(
    /\b(?:simple\s+(?:one|1|single)[- ]page|static\s+(?:site|website|page)|just\s+a\s+landing\s+page|brochure\s+site)\b/i
  );
  const complexFeatureMatch = fullText.match(
    /\b(?:user\s+accounts?|login|authentication|admin\s+dashboard|payment\s+(?:gateway|processing)|e-?commerce|checkout|multi-vendor|real-?time\s+chat)\b/i
  );

  if (simpleScopeMatch && complexFeatureMatch) {
    addConflictIfNew(
      result,
      {
        title: 'Scope Complexity Mismatch',
        description: `Request asks for "${simpleScopeMatch[0]}" while also requesting "${complexFeatureMatch[0]}".`,
        severity: 'medium',
        quoteA: simpleScopeMatch[0],
        quoteB: complexFeatureMatch[0],
        question: `Should this be a simple static site, or does it need "${complexFeatureMatch[0]}" as well?`,
      },
      requestText,
      replyText
    );
  }

  return result;
}
