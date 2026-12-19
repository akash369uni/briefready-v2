export type PointLabel = 'confirmed' | 'unclear' | 'missing';

export type PointCategory =
  | 'deliverable'
  | 'features'
  | 'deadline'
  | 'content'
  | 'definition_of_done'
  | 'budget_constraints'
  | 'visual_style'
  | 'responsibilities';

export interface QuoteMatch {
  verified: boolean;
  start: number;
  end: number;
  matchedText: string;
  source: 'request' | 'reply';
}

export interface BriefPoint {
  id: string;
  category: PointCategory;
  title: string;
  summary: string;
  label: PointLabel;
  quote: string | null;
  quoteMatch: QuoteMatch | null;
  unverifiedReason?: string;
  vagueTerms: string[];
  question: string | null;
  weight: number;
  userEdited?: boolean;
}

export interface ConflictItem {
  id: string;
  title: string;
  description: string;
  severity: 'high' | 'medium';
  quoteA: string;
  quoteB: string;
  matchA: QuoteMatch | null;
  matchB: QuoteMatch | null;
  resolved: boolean;
  question: string;
}

export interface ChangeLogEntry {
  id: string;
  pointId: string;
  category: PointCategory;
  title: string;
  previousLabel: PointLabel | 'new';
  nextLabel: PointLabel;
  previousSummary: string;
  nextSummary: string;
  note: string;
}

export interface ReadinessBreakdown {
  score: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  activeConflictCount: number;
  verifiedQuotesCount: number;
  totalQuotedPoints: number;
  statusText: 'Ready to Quote' | 'Needs Clarification' | 'High Scope Risk';
}

export type ScopeCreepType =
  | 'scope_expansion'
  | 'deadline_tightened'
  | 'budget_reduced'
  | 'confirmed_changed';

export interface ScopeCreepAlert {
  id: string;
  turnVersion: number;
  previousTurnVersion: number;
  category: PointCategory;
  title: string;
  type: ScopeCreepType;
  severity: 'high' | 'medium';
  previousQuote: string | null;
  previousSummary: string;
  newQuote: string | null;
  newSummary: string;
  explanation: string;
  acknowledged: boolean;
}

export interface ThreadTurn {
  version: number;
  label: string;
  text: string;
  createdAt: string;
  readinessScore: number;
  pointsSnapshot: BriefPoint[];
  conflictsSnapshot: ConflictItem[];
  changes: ChangeLogEntry[];
  scopeCreepAlerts: ScopeCreepAlert[];
}

export type AiEngineType = 'openrouter' | 'gemini' | 'fallback';

export interface BriefAnalysis {
  id: string;
  sourceText: string;
  replyText?: string;
  engine: AiEngineType;
  modelName: string;
  fallbackReason?: string;
  points: BriefPoint[];
  conflicts: ConflictItem[];
  changes: ChangeLogEntry[];
  readiness: ReadinessBreakdown;
  createdAt: string;
  currentVersion?: number;
  threadTurns?: ThreadTurn[];
  scopeCreepAlerts?: ScopeCreepAlert[];
}

export interface PrioritizedQuestion {
  id: string;
  rank: number;
  sourceType: 'conflict' | 'point';
  categoryLabel: string;
  severityOrLabel: string;
  weight: number;
  question: string;
  relatedQuote?: string | null;
}
