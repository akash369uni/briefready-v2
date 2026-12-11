import { getPrioritizedQuestions } from './scoring';
import type { BriefAnalysis } from './types';

export function formatClientQuestions(analysis: BriefAnalysis): string {
  const questions = getPrioritizedQuestions(analysis.points, analysis.conflicts);
  if (questions.length === 0) {
    return 'All key brief items are confirmed—no open questions right now.';
  }

  const lines = [
    'Hi! Thanks for sending the project details. Before I lock in the scope and quote, could you confirm these quick points?',
    '',
  ];

  questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. [${q.severityOrLabel}] ${q.question}`);
  });

  lines.push('', 'Once confirmed, I will update the project brief and share the timeline.');
  return lines.join('\n');
}

export function formatMarkdownBrief(analysis: BriefAnalysis): string {
  const confirmed = analysis.points.filter((p) => p.label === 'confirmed');
  const open = analysis.points.filter((p) => p.label !== 'confirmed');
  const activeConflicts = analysis.conflicts.filter((c) => !c.resolved);
  const questions = getPrioritizedQuestions(analysis.points, analysis.conflicts);

  const lines: string[] = [
    '# Project Brief (BriefReady)',
    '',
    `**Readiness Score:** ${analysis.readiness.score}% (${analysis.readiness.statusText})  `,
    `**Engine:** ${analysis.modelName} (${analysis.engine})  `,
    `**Verified Quotes:** ${analysis.readiness.verifiedQuotesCount}/${analysis.readiness.totalQuotedPoints}`,
    '',
    '## Confirmed Scope (Backed by Client Words)',
  ];

  if (confirmed.length === 0) {
    lines.push('- _No confirmed items yet._');
  } else {
    for (const p of confirmed) {
      const quoteStr = p.quote ? ` — Evidence: "${p.quote}"` : '';
      lines.push(`- **${p.title}:** ${p.summary}${quoteStr}`);
    }
  }

  lines.push('', '## Open Items (To Be Confirmed)');
  if (open.length === 0) {
    lines.push('- _None — all items confirmed!_');
  } else {
    for (const p of open) {
      const quoteStr = p.quote ? ` (Mentioned: "${p.quote}")` : '';
      lines.push(`- **${p.title}** [${p.label.toUpperCase()}]: To be confirmed${quoteStr}`);
    }
  }

  if (activeConflicts.length > 0) {
    lines.push('', '## Active Conflicts');
    for (const c of activeConflicts) {
      lines.push(`- **${c.title}** (${c.severity}): "${c.quoteA}" vs "${c.quoteB}"`);
    }
  }

  if (questions.length > 0) {
    lines.push('', '## Prioritised Questions for Client');
    questions.forEach((q, i) => {
      lines.push(`${i + 1}. **${q.categoryLabel}:** ${q.question}`);
    });
  }

  return lines.join('\n');
}
