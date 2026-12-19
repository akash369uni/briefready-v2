import { NextRequest, NextResponse } from 'next/server';
import { analyzeClientRequest } from '@/lib/aiProvider';
import { AnalyzeRequestSchema } from '@/lib/schemas';
import type { BriefPoint, ConflictItem, ScopeCreepAlert, ThreadTurn } from '@/lib/types';

// Allow serverless execution time for slower free-tier AI models on Vercel
export const maxDuration = 45;

// Simple in-memory sliding-window rate limiter (Section 5: Security)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request input.' },
      { status: 400 }
    );
  }

  try {
    const analysis = await analyzeClientRequest({
      requestText: parsed.data.requestText,
      replyText: parsed.data.replyText,
      previousPoints: parsed.data.previousPoints as BriefPoint[] | undefined,
      previousConflicts: parsed.data.previousConflicts as ConflictItem[] | undefined,
      previousTurns: parsed.data.previousTurns as ThreadTurn[] | undefined,
      previousScopeCreepAlerts: parsed.data.previousScopeCreepAlerts as ScopeCreepAlert[] | undefined,
      replyHistory: parsed.data.replyHistory,
    });

    return NextResponse.json(analysis);
  } catch {
    return NextResponse.json(
      { error: 'Unable to analyze request right now.' },
      { status: 500 }
    );
  }
}
