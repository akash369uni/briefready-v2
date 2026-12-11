import type { AiExtractionResponse } from './schemas';
import { CATEGORY_META } from './scoring';
import type { BriefPoint, ConflictItem, QuoteMatch } from './types';

function normalizeForSearch(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Finds a quote in either the original request or the client reply.
 * Returns exact character offsets in the matched source string so the UI
 * can highlight and scroll directly to the evidence.
 */
export function findQuoteInSource(
  rawQuote: string | null | undefined,
  requestText: string,
  replyText?: string
): QuoteMatch | null {
  if (!rawQuote) return null;
  const cleaned = rawQuote.trim().replace(/^["'“”]+|["'“”]+$/g, '').trim();
  if (cleaned.length < 2) return null;

  const sources: Array<{ text: string; source: 'reply' | 'request' }> = [];
  if (replyText && replyText.trim().length > 0) {
    sources.push({ text: replyText, source: 'reply' });
  }
  sources.push({ text: requestText, source: 'request' });

  for (const { text, source } of sources) {
    // 1. Exact case-sensitive match
    const exactIdx = text.indexOf(cleaned);
    if (exactIdx !== -1) {
      return {
        verified: true,
        start: exactIdx,
        end: exactIdx + cleaned.length,
        matchedText: text.slice(exactIdx, exactIdx + cleaned.length),
        source,
      };
    }

    // 2. Case-insensitive direct match
    const lowerText = text.toLowerCase();
    const lowerQuote = cleaned.toLowerCase();
    const ciIdx = lowerText.indexOf(lowerQuote);
    if (ciIdx !== -1) {
      return {
        verified: true,
        start: ciIdx,
        end: ciIdx + cleaned.length,
        matchedText: text.slice(ciIdx, ciIdx + cleaned.length),
        source,
      };
    }

    // 3. Whitespace & punctuation normalized match with index mapping
    const normQuote = normalizeForSearch(cleaned).trim();
    if (normQuote.length < 2) continue;

    const indexMap: number[] = [];
    let normText = '';
    let prevWasSpace = false;

    for (let i = 0; i < text.length; i++) {
      let ch = text[i];
      if (/[\u2018\u2019\u201A\u201B]/.test(ch)) ch = "'";
      else if (/[\u201C\u201D\u201E\u201F]/.test(ch)) ch = '"';
      else if (/[\u2013\u2014]/.test(ch)) ch = '-';

      if (/\s/.test(ch)) {
        if (!prevWasSpace && normText.length > 0) {
          normText += ' ';
          indexMap.push(i);
          prevWasSpace = true;
        }
      } else {
        normText += ch.toLowerCase();
        indexMap.push(i);
        prevWasSpace = false;
      }
    }

    const normIdx = normText.indexOf(normQuote);
    if (normIdx !== -1) {
      const start = indexMap[normIdx];
      const endMapIdx = Math.min(normIdx + normQuote.length - 1, indexMap.length - 1);
      const end = indexMap[endMapIdx] + 1;
      return {
        verified: true,
        start,
        end,
        matchedText: text.slice(start, end),
        source,
      };
    }
  }

  return null;
}

/**
 * Deterministic Proof Check:
 * - An unverified quote CANNOT remain 'confirmed'.
 * - If label is 'confirmed' but quote is missing or not found in source text,
 *   code automatically downgrades it to 'unclear' and attaches an explanation.
 */
export function enforceProofCheck(
  extracted: AiExtractionResponse,
  requestText: string,
  replyText?: string
): { points: BriefPoint[]; conflicts: ConflictItem[] } {
  const points: BriefPoint[] = extracted.points.map((item, idx) => {
    const meta = CATEGORY_META[item.category];
    const match = findQuoteInSource(item.quote, requestText, replyText);

    let finalLabel = item.label;
    let finalSummary = item.summary.trim();
    let unverifiedReason: string | undefined;

    if (finalLabel === 'confirmed') {
      if (!item.quote || !match) {
        finalLabel = 'unclear';
        unverifiedReason =
          'Proof Check downgraded this from Confirmed to Unclear because the quote was not found verbatim in the client text.';
      }
    }

    if (finalLabel === 'missing') {
      finalSummary = 'To be confirmed';
    } else if (finalLabel === 'unclear' && !finalSummary) {
      finalSummary = 'To be confirmed';
    }

    const fallbackQuestion =
      finalLabel === 'confirmed' ? null : item.question?.trim() || meta.defaultQuestion;

    return {
      id: `pt-${item.category}-${idx}`,
      category: item.category,
      title: item.title.trim() || meta.title,
      summary: finalSummary,
      label: finalLabel,
      quote: match ? match.matchedText : item.quote ?? null,
      quoteMatch: match,
      unverifiedReason,
      vagueTerms: item.vagueTerms ?? [],
      question: fallbackQuestion,
      weight: meta.weight,
    };
  });

  const conflicts: ConflictItem[] = (extracted.conflicts ?? []).map((c, idx) => ({
    id: `cf-${idx}`,
    title: c.title.trim(),
    description: c.description.trim(),
    severity: c.severity,
    quoteA: c.quoteA,
    quoteB: c.quoteB,
    matchA: findQuoteInSource(c.quoteA, requestText, replyText),
    matchB: findQuoteInSource(c.quoteB, requestText, replyText),
    resolved: false,
    question: c.question.trim(),
  }));

  return { points, conflicts };
}
