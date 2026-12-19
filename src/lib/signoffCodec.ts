import { getPrioritizedQuestions } from './scoring';
import type { BriefAnalysis, PointCategory } from './types';

export interface SignOffConfirmedItem {
  category: PointCategory;
  title: string;
  summary: string;
  quote: string | null;
}

export interface SignOffOpenItem {
  id: string;
  category: PointCategory | 'conflict';
  title: string;
  status: 'unclear' | 'missing' | 'conflict';
  question: string;
  relatedQuote?: string | null;
}

export interface SignOffPayload {
  v: 1;
  briefId: string;
  version: number;
  createdAt: string;
  readinessScore: number;
  confirmed: SignOffConfirmedItem[];
  openItems: SignOffOpenItem[];
}

/**
 * Deterministic lightweight integrity hash (FNV-1a 64-bit hex) so links are
 * tamper-evident in both Node.js (tests/SSR) and browser without needing secrets.
 */
export function computePayloadChecksum(serialized: string): string {
  let h1 = 0xdeadbeef ^ serialized.length;
  let h2 = 0x41c6ce57 ^ serialized.length;
  for (let i = 0; i < serialized.length; i++) {
    const ch = serialized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`;
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function buildSignOffPayload(analysis: BriefAnalysis): SignOffPayload {
  const confirmed: SignOffConfirmedItem[] = analysis.points
    .filter((p) => p.label === 'confirmed')
    .map((p) => ({
      category: p.category,
      title: p.title,
      summary: p.summary,
      quote: p.quote,
    }));

  const questions = getPrioritizedQuestions(analysis.points, analysis.conflicts);
  const openItems: SignOffOpenItem[] = questions.map((q) => ({
    id: q.id,
    category: q.sourceType === 'conflict' ? 'conflict' : (analysis.points.find((p) => `q-${p.id}` === q.id)?.category ?? 'features'),
    title: q.categoryLabel,
    status:
      q.sourceType === 'conflict'
        ? 'conflict'
        : q.severityOrLabel === 'Missing'
        ? 'missing'
        : 'unclear',
    question: q.question,
    relatedQuote: q.relatedQuote,
  }));

  return {
    v: 1,
    briefId: analysis.id,
    version: analysis.currentVersion ?? 1,
    createdAt: analysis.createdAt,
    readinessScore: analysis.readiness.score,
    confirmed,
    openItems,
  };
}

export function encodeSignOffLink(payload: SignOffPayload): {
  data: string;
  sig: string;
  queryString: string;
} {
  const json = JSON.stringify(payload);
  const data = toBase64Url(json);
  const sig = computePayloadChecksum(data);
  return {
    data,
    sig,
    queryString: `data=${encodeURIComponent(data)}&sig=${encodeURIComponent(sig)}`,
  };
}

export function decodeSignOffLink(
  data: string | null,
  sig: string | null
): {
  ok: boolean;
  tampered: boolean;
  payload: SignOffPayload | null;
  error?: string;
} {
  if (!data) {
    return { ok: false, tampered: false, payload: null, error: 'Missing sign-off payload.' };
  }
  try {
    const expectedSig = computePayloadChecksum(data);
    const tampered = !sig || sig !== expectedSig;
    const json = fromBase64Url(data);
    const parsed = JSON.parse(json) as SignOffPayload;
    if (
      !parsed ||
      parsed.v !== 1 ||
      !Array.isArray(parsed.confirmed) ||
      !Array.isArray(parsed.openItems)
    ) {
      return { ok: false, tampered, payload: null, error: 'Invalid sign-off payload format.' };
    }
    return { ok: true, tampered, payload: parsed };
  } catch {
    return {
      ok: false,
      tampered: true,
      payload: null,
      error: 'Could not decode sign-off link. It may be corrupted or truncated.',
    };
  }
}

export function formatClientSignOffReply(params: {
  clientName: string;
  answers: Record<string, string>;
  openItems: SignOffOpenItem[];
  approvedConfirmed: boolean;
}): string {
  const { clientName, answers, openItems, approvedConfirmed } = params;
  const lines: string[] = [];

  if (approvedConfirmed) {
    lines.push(
      `Confirmed by ${clientName.trim() || 'Client'}: All listed confirmed items match what I requested.`
    );
  }

  for (const item of openItems) {
    const ans = answers[item.id]?.trim();
    if (!ans) continue;
    lines.push(`${item.title}: ${ans}`);
  }

  return lines.join('\n');
}
