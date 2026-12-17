export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';
export type IncidentStatus = 'Open' | 'Investigating' | 'Resolved';
export type FeedbackOutcome = 'worked' | 'partial' | 'failed';

export interface RecalledMemory {
  id: string;
  text: string;
  type?: string | null;
  context?: string | null;
  occurredStart?: string | null;
  documentId?: string | null;
  metadata?: Record<string, string> | null;
  tags?: string[] | null;
  score?: number | null;
}

export interface RootCauseHypothesis {
  hypothesis: string;
  confidence: 'High' | 'Medium' | 'Low';
  evidence: string;
  verified: boolean;
}

export interface RecommendedSolution {
  title: string;
  steps: string[];
  riskLevel: 'Low' | 'Medium' | 'High';
  groundedInMemory: boolean;
}

export interface SimilarIncidentMatch {
  incidentId?: string;
  title: string;
  previousRootCause: string;
  verifiedResolution: string;
  relevanceExplanation: string;
  source: 'hindsight' | 'incident_archive';
  score?: number | null;
}

export interface AIAnalysis {
  summary: string;
  plainLanguageExplanation: string;
  possibleRootCauses: RootCauseHypothesis[];
  troubleshootingSteps: string[];
  recommendedSolutions: RecommendedSolution[];
  estimatedSeverity: Severity;
  impactAssessment: string;
  memoryInfluenceSummary: string;
  similarIncidents: SimilarIncidentMatch[];
  analyzedAt: string;
  modelUsed: string;
  hindsightUsed: boolean;
  hindsightStatusMessage: string;
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  errorLogs: string;
  affectedService: string;
  severity: Severity;
  status: IncidentStatus;
  timestamp: string;
  isDemo: boolean;
  possibleCause?: string;
  confirmedRootCause?: string;
  verifiedResolution?: string;
  feedbackOutcome?: FeedbackOutcome;
  feedbackNotes?: string;
  resolvedAt?: string;
  retainedInHindsight?: boolean;
  hindsightDocumentId?: string;
  hindsightRetainedAt?: string;
  recalledMemories?: RecalledMemory[];
  analysis?: AIAnalysis;
}

export interface MemoryEvent {
  id: string;
  operation: 'retain' | 'recall' | 'reflect' | 'seed';
  status: 'success' | 'unavailable' | 'error';
  bankId: string;
  incidentId?: string;
  summary: string;
  resultCount?: number;
  detail?: string;
  timestamp: string;
}

export interface PatternInsight {
  id: string;
  title: string;
  category: string;
  affectedServices: string[];
  incidentIds: string[];
  occurrences: number;
  description: string;
  suggestedPreventiveAction: string;
  source: 'hindsight_reflect' | 'incident_cluster';
  verificationStatus: 'unverified' | 'confirmed' | 'dismissed';
  detectedAt: string;
}

export interface HindsightStatus {
  configured: boolean;
  connected: boolean;
  baseUrl: string;
  bankId: string;
  apiKeyConfigured: boolean;
  apiVersion?: string;
  features?: Record<string, boolean>;
  memoryCount?: number;
  error?: string;
  checkedAt: string;
}

export interface HealthResponse {
  ok: boolean;
  geminiConfigured: boolean;
  hindsight: HindsightStatus;
}

export interface DashboardPayload {
  metrics: {
    totalIncidents: number;
    openIncidents: number;
    criticalIncidents: number;
    resolvedIncidents: number;
    retainedMemoriesCount: number;
    verifiedResolutionsCount: number;
    recallHitsCount: number;
  };
  severityDistribution: Array<{ severity: Severity; count: number }>;
  activityTimeline: Array<{ label: string; incidents: number; resolved: number; memories: number }>;
  recentIncidents: Incident[];
  patterns: PatternInsight[];
  hindsight: HindsightStatus;
  geminiConfigured: boolean;
}

export interface MemoryExplorerPayload {
  hindsight: HindsightStatus;
  bankMemories: Array<{
    id: string;
    text: string;
    factType: string;
    context?: string | null;
    documentId?: string | null;
    occurredStart?: string | null;
    tags?: string[] | null;
    metadata?: Record<string, string> | null;
  }>;
  bankMemoriesError?: string;
  verifiedIncidents: Incident[];
  memoryEvents: MemoryEvent[];
  patterns: PatternInsight[];
  latestReflection?: {
    text: string;
    generatedAt: string;
    basedOnCount?: number;
  } | null;
}

export interface HackathonDemoResult {
  scenario: 'without_memory' | 'with_memory';
  bankId: string;
  hindsightConnected: boolean;
  hindsightError?: string;
  seededIncident?: {
    id: string;
    title: string;
    rootCause: string;
    verifiedResolution: string;
    retained: boolean;
  };
  submittedIncident: {
    title: string;
    affectedService: string;
    severity: Severity;
    description: string;
    errorLogs: string;
  };
  recalledMemories: RecalledMemory[];
  reflectionText?: string;
  analysis?: AIAnalysis;
  comparison?: {
    whatAiKnewBefore: string;
    whatItRemembered: string;
    whatItLearned: string;
    howRecommendationImproved: string;
  };
}
