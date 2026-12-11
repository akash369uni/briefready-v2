'use client';

import React, { useEffect, useRef } from 'react';
import type { QuoteMatch } from '@/lib/types';

interface HighlightTarget {
  id: string;
  label: string;
  match: QuoteMatch;
  tone: 'confirmed' | 'unclear' | 'conflict';
}

interface SourceHighlighterProps {
  title: string;
  text: string;
  sourceKey: 'request' | 'reply';
  highlights: HighlightTarget[];
  activeHighlightId: string | null;
  onSelectHighlight?: (id: string) => void;
}

export function SourceHighlighter({
  title,
  text,
  sourceKey,
  highlights,
  activeHighlightId,
  onSelectHighlight,
}: SourceHighlighterProps) {
  const activeRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeHighlightId]);

  const relevant = highlights
    .filter((h) => h.match.verified && h.match.source === sourceKey)
    .sort((a, b) => a.match.start - b.match.start);

  // Build non-overlapping segments for safe plain-text rendering
  const segments: Array<{
    text: string;
    highlight?: HighlightTarget;
  }> = [];

  let cursor = 0;
  for (const h of relevant) {
    const start = Math.max(cursor, h.match.start);
    const end = Math.min(text.length, h.match.end);
    if (end <= start) continue;

    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start) });
    }
    segments.push({ text: text.slice(start, end), highlight: h });
    cursor = end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        <span className="text-xs text-slate-400">
          {relevant.length} verified {relevant.length === 1 ? 'quote' : 'quotes'}
        </span>
      </div>
      <div className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-mono text-sm leading-relaxed text-slate-800">
        {segments.map((seg, idx) => {
          if (!seg.highlight) {
            return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
          }

          const isActive = seg.highlight.id === activeHighlightId;
          const toneClasses =
            seg.highlight.tone === 'conflict'
              ? 'bg-rose-100 text-rose-900 border-b-2 border-rose-500'
              : seg.highlight.tone === 'confirmed'
              ? 'bg-emerald-100 text-emerald-900 border-b-2 border-emerald-500'
              : 'bg-amber-100 text-amber-900 border-b-2 border-amber-500';

          return (
            <span
              key={idx}
              ref={isActive ? activeRef : undefined}
              onClick={() => onSelectHighlight?.(seg.highlight!.id)}
              title={seg.highlight.label}
              className={`cursor-pointer rounded px-0.5 transition-all ${toneClasses} ${
                isActive ? 'ring-2 ring-indigo-600 ring-offset-1 font-semibold' : ''
              }`}
            >
              {seg.text}
            </span>
          );
        })}
      </div>
    </div>
  );
}
