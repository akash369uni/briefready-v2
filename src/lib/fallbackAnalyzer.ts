import type { AiExtractionResponse } from './schemas';
import { CATEGORY_META } from './scoring';
import type { PointCategory, PointLabel } from './types';

const VAGUE_WORDS = [
  'quickly',
  'asap',
  'soon',
  'fast',
  'modern',
  'clean',
  'nice',
  'sleek',
  'professional',
  'simple',
  'cheap',
  'affordable',
  'good',
  'best',
  'cool',
  'attractive',
  'user-friendly',
  'robust',
  'scalable',
  'etc',
];

function findVagueTerms(text: string): string[] {
  const found: string[] = [];
  for (const word of VAGUE_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'i');
    const match = text.match(regex);
    if (match) found.push(match[0]);
  }
  return Array.from(new Set(found));
}

function matchFirst(text: string, patterns: RegExp[]): string | null {
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[0];
  }
  return null;
}

/**
 * Deterministic Rule-Based Fallback Analyzer:
 * Runs when AI quota is exhausted, no API key is set, or the network fails.
 * Guarantees 100% verbatim quotes from the source text and zero invented details.
 */
export function runFallbackAnalyzer(text: string): AiExtractionResponse {
  const points: AiExtractionResponse['points'] = [];

  // 1. Deliverable
  const deliverableQuote = matchFirst(text, [
    /\b(?:landing\s+page|e-?commerce\s+(?:store|site|website)|web\s+app(?:lication)?|mobile\s+app|portfolio\s+(?:site|website)|website|web\s+portal|dashboard|saas\s+app|shopify\s+store|wordpress\s+site|redesign|logo)\b/i,
  ]);
  points.push({
    category: 'deliverable',
    title: CATEGORY_META.deliverable.title,
    summary: deliverableQuote ? `Build: ${deliverableQuote}` : 'To be confirmed',
    label: deliverableQuote ? 'confirmed' : 'missing',
    quote: deliverableQuote,
    vagueTerms: [],
    question: deliverableQuote ? null : CATEGORY_META.deliverable.defaultQuestion,
  });

  // 2. Pages & Features
  const concreteFeatureQuote = matchFirst(text, [
    /\b(?:\d+\s+pages?|home(?:page)?|about|contact\s+form|booking\s+system|checkout|cart|user\s+accounts?|login|authentication|admin\s+dashboard|blog|pricing\s+page|search|filters?|payment\s+integration|stripe|newsletter)\b[^.!?\n]{0,60}/i,
  ]);
  const vagueFeatureMatch = matchFirst(text, [
    /\b(?:everything\s+needed|standard\s+features|usual\s+pages|full\s+features|all\s+the\s+basics)\b/i,
  ]);
  let featLabel: PointLabel = 'missing';
  let featQuote: string | null = null;
  let featSummary = 'To be confirmed';
  if (concreteFeatureQuote) {
    featLabel = 'confirmed';
    featQuote = concreteFeatureQuote.trim();
    featSummary = `Requested features: ${featQuote}`;
  } else if (vagueFeatureMatch) {
    featLabel = 'unclear';
    featQuote = vagueFeatureMatch.trim();
    featSummary = 'To be confirmed';
  }
  points.push({
    category: 'features',
    title: CATEGORY_META.features.title,
    summary: featSummary,
    label: featLabel,
    quote: featQuote,
    vagueTerms: featQuote ? findVagueTerms(featQuote) : [],
    question: featLabel === 'confirmed' ? null : CATEGORY_META.features.defaultQuestion,
  });

  // 3. Deadline
  const exactDeadlineQuote = matchFirst(text, [
    /\b(?:by\s+(?:this\s+|next\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|end\s+of\s+(?:the\s+)?(?:week|month))|in\s+\d+\s+(?:days?|weeks?|months?)|within\s+\d+\s+(?:days?|weeks?|months?)|(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?)\b/i,
  ]);
  const vagueDeadlineQuote = matchFirst(text, [
    /\b(?:quickly|asap|soon|as\s+soon\s+as\s+possible|urgently|right\s+away|fast)\b/i,
  ]);
  let deadlineLabel: PointLabel = 'missing';
  let deadlineQuote: string | null = null;
  let deadlineSummary = 'To be confirmed';
  if (exactDeadlineQuote) {
    deadlineLabel = 'confirmed';
    deadlineQuote = exactDeadlineQuote.trim();
    deadlineSummary = `Target timeline: ${deadlineQuote}`;
  } else if (vagueDeadlineQuote) {
    deadlineLabel = 'unclear';
    deadlineQuote = vagueDeadlineQuote.trim();
    deadlineSummary = 'To be confirmed';
  }
  points.push({
    category: 'deadline',
    title: CATEGORY_META.deadline.title,
    summary: deadlineSummary,
    label: deadlineLabel,
    quote: deadlineQuote,
    vagueTerms: deadlineLabel === 'unclear' && deadlineQuote ? [deadlineQuote] : [],
    question: deadlineLabel === 'confirmed' ? null : CATEGORY_META.deadline.defaultQuestion,
  });

  // 4. Content & Assets
  const contentQuote = matchFirst(text, [
    /\b(?:we(?:'ll|\s+will)?\s+provide\s+(?:all\s+)?(?:the\s+)?(?:text|copy|images|photos|content|assets|branding)|you\s+(?:write|provide|create)\s+(?:the\s+)?(?:copy|text|content)|copy\s+and\s+images\s+(?:are\s+ready|included|provided)|no\s+content\s+yet)\b[^.!?\n]{0,40}/i,
  ]);
  const contentUnclear = matchFirst(text, [/\b(?:some\s+photos|draft\s+text|maybe\s+images)\b/i]);
  points.push({
    category: 'content',
    title: CATEGORY_META.content.title,
    summary: contentQuote ? `Content plan: ${contentQuote.trim()}` : 'To be confirmed',
    label: contentQuote ? 'confirmed' : contentUnclear ? 'unclear' : 'missing',
    quote: contentQuote ? contentQuote.trim() : contentUnclear ? contentUnclear.trim() : null,
    vagueTerms: [],
    question: contentQuote ? null : CATEGORY_META.content.defaultQuestion,
  });

  // 5. Definition of Done
  const dodQuote = matchFirst(text, [
    /\b(?:done\s+when|approved\s+when|success\s+(?:means|criteria)|deployed\s+(?:to|on)\s+(?:vercel|netlify|your\s+domain|production)|live\s+on\s+our\s+domain|passes\s+mobile\s+testing|ready\s+to\s+launch\s+when)\b[^.!?\n]{0,60}/i,
  ]);
  points.push({
    category: 'definition_of_done',
    title: CATEGORY_META.definition_of_done.title,
    summary: dodQuote ? `Approval criteria: ${dodQuote.trim()}` : 'To be confirmed',
    label: dodQuote ? 'confirmed' : 'missing',
    quote: dodQuote ? dodQuote.trim() : null,
    vagueTerms: [],
    question: dodQuote ? null : CATEGORY_META.definition_of_done.defaultQuestion,
  });

  // 6. Budget & Constraints
  const budgetExact = matchFirst(text, [
    /(?:[$€£₹]\s?\d[\d,]*(?:\.\d{1,2})?(?:k)?|\b\d[\d,]*(?:k)?\s?(?:usd|eur|inr|gbp|dollars)\b)[^.!?\n]{0,30}/i,
  ]);
  const budgetVague = matchFirst(text, [
    /\b(?:low\s+budget|cheap|affordable|reasonable\s+price|keep\s+costs?\s+down|tight\s+budget)\b/i,
  ]);
  points.push({
    category: 'budget_constraints',
    title: CATEGORY_META.budget_constraints.title,
    summary: budgetExact ? `Budget/constraint: ${budgetExact.trim()}` : 'To be confirmed',
    label: budgetExact ? 'confirmed' : budgetVague ? 'unclear' : 'missing',
    quote: budgetExact ? budgetExact.trim() : budgetVague ? budgetVague.trim() : null,
    vagueTerms: budgetVague ? [budgetVague.trim()] : [],
    question: budgetExact ? null : CATEGORY_META.budget_constraints.defaultQuestion,
  });

  // 7. Visual Style
  const styleRef = matchFirst(text, [
    /\b(?:like\s+https?:\/\/\S+|inspired\s+by\s+[A-Z][\w\s]{2,25}|brand\s+guidelines\s+attached|using\s+our\s+figma|match\s+our\s+brand\s+colors)\b[^.!?\n]{0,40}/i,
  ]);
  const styleVague = matchFirst(text, [
    /\b(?:modern|clean|sleek|minimalist|professional|fresh|bold|attractive)\b/i,
  ]);
  points.push({
    category: 'visual_style',
    title: CATEGORY_META.visual_style.title,
    summary: styleRef ? `Style reference: ${styleRef.trim()}` : 'To be confirmed',
    label: styleRef ? 'confirmed' : styleVague ? 'unclear' : 'missing',
    quote: styleRef ? styleRef.trim() : styleVague ? styleVague.trim() : null,
    vagueTerms: !styleRef && styleVague ? [styleVague.trim()] : [],
    question: styleRef ? null : CATEGORY_META.visual_style.defaultQuestion,
  });

  // 8. Responsibilities
  const respQuote = matchFirst(text, [
    /\b(?:(?:i|we)\s+will\s+(?:review|handle\s+hosting|manage\s+domain)|you\s+(?:deploy|host|set\s+up\s+domain)|feedback\s+from\s+[A-Za-z]+)\b[^.!?\n]{0,45}/i,
  ]);
  points.push({
    category: 'responsibilities',
    title: CATEGORY_META.responsibilities.title,
    summary: respQuote ? `Responsibility: ${respQuote.trim()}` : 'To be confirmed',
    label: respQuote ? 'confirmed' : 'missing',
    quote: respQuote ? respQuote.trim() : null,
    vagueTerms: [],
    question: respQuote ? null : CATEGORY_META.responsibilities.defaultQuestion,
  });

  // Ensure every category exists once
  const seen = new Set<PointCategory>(points.map((p) => p.category));
  for (const cat of Object.keys(CATEGORY_META) as PointCategory[]) {
    if (!seen.has(cat)) {
      points.push({
        category: cat,
        title: CATEGORY_META[cat].title,
        summary: 'To be confirmed',
        label: 'missing',
        quote: null,
        vagueTerms: [],
        question: CATEGORY_META[cat].defaultQuestion,
      });
    }
  }

  return { points, conflicts: [] };
}
