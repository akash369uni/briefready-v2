import type { BriefPoint, ChangeLogEntry, ConflictItem } from './types';

/**
 * Client Reply Loop (Improvement #2):
 * Compares previous points/conflicts against the newly merged analysis
 * and produces a clear Before -> After change log.
 */
export function computeReplyChanges(
  previousPoints: BriefPoint[],
  nextPoints: BriefPoint[],
  previousConflicts: ConflictItem[],
  nextConflicts: ConflictItem[]
): { mergedPoints: BriefPoint[]; mergedConflicts: ConflictItem[]; changes: ChangeLogEntry[] } {
  const changes: ChangeLogEntry[] = [];
  const prevByCat = new Map(previousPoints.map((p) => [p.category, p]));

  const mergedPoints = nextPoints.map((nextPt) => {
    const prevPt = prevByCat.get(nextPt.category);
    if (!prevPt) {
      changes.push({
        id: `chg-${nextPt.category}`,
        pointId: nextPt.id,
        category: nextPt.category,
        title: nextPt.title,
        previousLabel: 'new',
        nextLabel: nextPt.label,
        previousSummary: 'Not present',
        nextSummary: nextPt.summary,
        note: `Added as ${nextPt.label}`,
      });
      return nextPt;
    }

    // Preserve user manual confirmation if the new pass somehow downgraded it without a conflict
    if (prevPt.userEdited && prevPt.label === 'confirmed' && nextPt.label !== 'confirmed') {
      return { ...prevPt, id: nextPt.id };
    }

    const labelChanged = prevPt.label !== nextPt.label;
    const summaryChanged = prevPt.summary !== nextPt.summary && nextPt.label === 'confirmed';

    if (labelChanged || summaryChanged) {
      changes.push({
        id: `chg-${nextPt.category}`,
        pointId: nextPt.id,
        category: nextPt.category,
        title: nextPt.title,
        previousLabel: prevPt.label,
        nextLabel: nextPt.label,
        previousSummary: prevPt.summary,
        nextSummary: nextPt.summary,
        note: labelChanged
          ? `${prevPt.label} → ${nextPt.label}`
          : 'Confirmed details updated from reply',
      });
    }

    return nextPt;
  });

  // Preserve resolved state for conflicts that the user already marked resolved if they re-appear
  const resolvedTitles = new Set(
    previousConflicts.filter((c) => c.resolved).map((c) => c.title.toLowerCase())
  );

  const mergedConflicts = nextConflicts.map((c) =>
    resolvedTitles.has(c.title.toLowerCase()) ? { ...c, resolved: true } : c
  );

  return { mergedPoints, mergedConflicts, changes };
}
