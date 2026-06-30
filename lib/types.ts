/** Shared types used across API routes and client components. */

export type SourceType =
  | "meeting"
  | "email"
  | "chat"
  | "whatsapp"
  | "slack"
  | "gmail"
  | "outlook"
  | "sales_call"
  | "manual";
export type Status = "open" | "done" | "overdue" | "cancelled";
export type Priority = "high" | "medium" | "low";
export type Confidence = "high" | "medium" | "low";

/** A commitment as returned by the API (dates are ISO strings over the wire). */
export interface Commitment {
  id: string;
  owner: string;
  task: string;
  client: string | null;
  project: string | null;
  deadline: string | null;
  deadlineRaw: string | null;
  status: Status;
  priority: Priority;
  confidence: Confidence | null;
  sourceText: string | null;
  sourceType: SourceType | null;
  sourceQuote: string | null;
  personId: string | null;
  clientId: string | null;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
  // Phase 5 (Trust Layer) — denormalized for fast list rendering.
  confidenceScore?: number | null;
  needsReview?: boolean;
  // Attached by GET /api/commitments from the linked AIOutput (when present).
  aiConfidence?: CommitmentConfidence | null;
}

/** Shape of a single commitment as extracted by the AI (pre-save). */
export interface ExtractedCommitment {
  owner: string;
  task: string;
  client: string | null;
  project: string | null;
  deadlineRaw: string | null;
  priority: Priority;
  confidence: Confidence;
  sourceQuote?: string | null;
}

export interface IngestStats {
  today: number;
  week: number;
  total: number;
}

// --- Phase 2: Knowledge graph -----------------------------------------------

export type NodeType = "person" | "client" | "project" | "commitment" | "event";
export type Relationship =
  | "assigned_to"
  | "belongs_to"
  | "depends_on"
  | "promised_to"
  | "works_with";

export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  riskScore?: number;
  commitmentCount?: number;
  data?: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: Relationship;
  label: string;
}

export interface GraphStats {
  totalPeople: number;
  totalClients: number;
  totalProjects: number;
  atRiskClients: number;
  overdueCommitments: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: GraphStats;
}

export type RiskSeverity = "critical" | "high" | "medium" | "low";
export type RiskCategory =
  | "client_risk"
  | "employee_overload"
  | "project_delay"
  | "commitment_gap"
  | "dependency";

export interface Risk {
  severity: RiskSeverity;
  category: RiskCategory;
  title: string;
  description: string;
  affectedEntities: string[];
  suggestedAction: string;
}

// --- Phase 2: Integrations --------------------------------------------------

export type IntegrationType = "gmail" | "slack" | "outlook" | "whatsapp" | "zoom" | "microsoft";

// --- Phase 3: Revenue & Invoices --------------------------------------------

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string | null;
  clientName: string;
  amount: number;
  currency: string;
  issueDate: string;
  dueDate: string;
  paidDate: string | null;
  status: string; // unpaid | partial | paid | overdue | disputed | written_off
  paidAmount: number;
  description: string | null;
  source: string; // manual | tally | zoho | salesforce
  externalId: string | null;
  riskScore: number;
  riskReason: string | null;
  followUpCount: number;
  lastFollowUp: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionInsight {
  invoiceId: string;
  urgency: "critical" | "high" | "medium" | "low";
  suggestedAction: string;
  messageTemplate: string;
  escalationNeeded: boolean;
  reasoning: string;
}

// --- Phase 4: Analytics & Reports -------------------------------------------

export interface OwnerCommitStat {
  name: string;
  total: number;
  completed: number;
  overdue: number;
}
export interface DailyPoint {
  date: string;
  created: number;
  completed: number;
  overdue: number;
}
export interface InvoiceClientStat {
  name: string;
  invoiced: number;
  collected: number;
  outstanding: number;
}
export interface MonthlyPoint {
  month: string;
  invoiced: number;
  collected: number;
}
export interface TeamMemberStat {
  name: string;
  assigned: number;
  completed: number;
  overdue: number;
  completionRate: number;
  avgDays: number;
}

export interface AnalyticsOverview {
  period: { from: string; to: string; label: string };
  commitments: {
    total: number;
    open: number;
    overdue: number;
    completed: number;
    completionRate: number;
    trend: number; // percentage-point change vs previous period
    byOwner: OwnerCommitStat[];
    byClient: OwnerCommitStat[];
    bySourceType: Record<string, number>;
    dailyTrend: DailyPoint[];
  };
  invoices: {
    totalInvoiced: number;
    totalCollected: number;
    totalOverdue: number;
    collectionRate: number;
    avgDaysToCollect: number;
    byClient: InvoiceClientStat[];
    monthlyTrend: MonthlyPoint[];
  };
  clients: {
    total: number;
    active: number;
    atRisk: number;
    churned: number;
    avgRiskScore: number;
    riskDistribution: { low: number; medium: number; high: number; critical: number };
  };
  team: {
    byOwner: TeamMemberStat[];
    workloadDistribution: { name: string; openCommitments: number }[];
  };
  aging: { bucket: string; count: number }[];
}

export type ReportType = "commitments" | "invoices" | "clients" | "team" | "executive";

export interface ReportConfig {
  type: ReportType;
  from?: string;
  to?: string;
  filters?: { client?: string; owner?: string; project?: string; status?: string; source?: string };
  groupBy?: "owner" | "client" | "project" | "week" | "month" | "none";
  columns?: string[];
}

export interface AiTrendItem {
  metric: string;
  change: string;
  reason: string;
  insight?: string;
  recommendation?: string;
}
export interface AiAnomaly {
  observation: string;
  significance: string;
  action: string;
}
export interface AiInsights {
  headline: string;
  improving: AiTrendItem[];
  declining: AiTrendItem[];
  anomalies: AiAnomaly[];
  weeklyScore: number;
  topRecommendation: string;
}

export interface IntegrationStatus {
  type: IntegrationType;
  connected: boolean;
  label?: string; // connected email / workspace name
  lastSyncedAt?: string | null;
  itemsProcessed?: number;
  commitmentsFound?: number;
  error?: string | null;
}

// --- Phase 5: Trust & Confidence Layer --------------------------------------

export type VerificationStatus =
  | "unverified"
  | "auto_verified"
  | "human_verified"
  | "human_corrected"
  | "rejected";

export type ConfidenceFactorKey =
  | "sourceClarity"
  | "entityResolution"
  | "languageCertainty"
  | "contextCompleteness";

/** One weighted component of a confidence score, with a human-readable reason. */
export interface ConfidenceFactor {
  key: ConfidenceFactorKey;
  label: string;
  points: number; // points awarded
  max: number; // max possible for this factor
  detail: string; // why this many points
}

export interface ConfidenceResult {
  score: number; // 0-100 (sum of factor points)
  factors: ConfidenceFactor[];
}

export type AIOutputType =
  | "commitment_extraction"
  | "risk_analysis"
  | "briefing"
  | "invoice_risk"
  | "agent_action_proposal"
  | "knowledge_graph_edge";

/** An AIOutput row plus its linked commitment, as returned by the Review API. */
export interface ReviewItem {
  id: string;
  outputType: AIOutputType | string;
  sourceType: string;
  sourceRef: string | null;
  confidenceScore: number;
  confidenceFactors: ConfidenceFactor[];
  verificationStatus: VerificationStatus;
  rawOutput: ExtractedCommitment & Record<string, unknown>;
  correctedOutput: (ExtractedCommitment & Record<string, unknown>) | null;
  linkedEntityId: string | null;
  linkedEntityType: string | null;
  sourceText: string | null; // pulled from the linked commitment for context
  createdAt: string;
}

/** Compact confidence summary attached to a Commitment for list rendering. */
export interface CommitmentConfidence {
  aiOutputId: string;
  score: number;
  factors: ConfidenceFactor[];
  verificationStatus: VerificationStatus;
}

export interface FeedbackStats {
  overallAccuracy: number; // % of auto_verified never later corrected/rejected
  totalScored: number;
  bySourceType: Record<
    string,
    { total: number; autoVerified: number; corrected: number; rejected: number; accuracy: number }
  >;
  byConfidenceFactor: Record<ConfidenceFactorKey, { avgPoints: number; max: number; accuracy: number }>;
  commonCorrectionPatterns: string[];
  verificationBreakdown: Record<VerificationStatus, number>;
}

// --- Phase 5: Governance & Audit Engine -------------------------------------

export type ActorType = "user" | "ai_agent" | "system" | "integration";

export type ActionType =
  | "send_email"
  | "send_whatsapp_message"
  | "update_crm_field"
  | "create_invoice"
  | "mark_commitment_done"
  | "create_calendar_event"
  | "create_task"
  | "update_invoice_status";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "auto_approved" | "expired";

/** Per-action auto-approval policy stored in ApprovalSettings.autoApproveActions. */
export interface AutoApproveConfig {
  enabled: boolean; // auto-approve when confidence ≥ minConfidence
  minConfidence?: number; // default 90
  always?: boolean; // auto-approve regardless of confidence (use with caution)
}

export interface ApprovalSettingsData {
  autoApproveActions: Partial<Record<ActionType, AutoApproveConfig>>;
  approverUserIds: string[];
  notifyOnPending: boolean;
  notifyChannel: "whatsapp" | "email" | "both";
}

export interface ApprovalRequestView {
  id: string;
  requestedBy: string;
  agentName: string | null; // parsed from "ai_agent:<name>"
  actionType: ActionType | string;
  actionPayload: Record<string, unknown>;
  reason: string;
  confidenceScore: number | null;
  status: ApprovalStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  expiresAt: string;
  executedAt: string | null;
  executionResult: Record<string, unknown> | null;
  createdAt: string;
}

export interface ActionTypeMeta {
  type: ActionType;
  label: string;
  description: string;
  reversible: boolean; // false → cannot be undone once executed (e.g. sent messages)
}

export interface AuditLogEntry {
  id: string;
  actorType: ActorType;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  reason: string | null;
  approvalId: string | null;
  createdAt: string;
}

export interface ComplianceReport {
  period: { from: string; to: string };
  totalActions: number;
  byActor: { human: number; ai_agents: Record<string, number>; system: number; integration: number };
  approvalStats: {
    totalRequests: number;
    approved: number;
    rejected: number;
    autoApproved: number;
    expired: number;
    pending: number;
  };
  dataChanges: Record<string, { creates: number; updates: number; deletes: number }>;
  aiAccuracy: { overallAccuracy: number; totalScored: number };
  flaggedItems: { id: string; sourceType: string; confidenceScore: number; createdAt: string }[];
}

// --- Phase 5: Action Agents -------------------------------------------------

export type AgentTriggerType = "schedule" | "event" | "threshold";

export interface AgentTriggerSummary {
  type: AgentTriggerType;
  description: string;
}

export interface AgentStats {
  proposed: number;
  approved: number;
  rejected: number;
  executed: number;
}

export interface AgentView {
  id: string;
  name: string;
  description: string;
  icon: string; // lucide icon name
  enabled: boolean;
  example: string; // example action it might propose
  triggers: AgentTriggerSummary[];
  actions: ActionType[];
  config: Record<string, unknown>;
  stats: AgentStats;
}

export interface AgentRunResult {
  agentId: string;
  proposed: number;
  skipped: number;
  executed: number;
  details: string[];
}

export interface AgentActivityItem {
  id: string;
  agentId: string;
  agentName: string;
  kind: "proposed" | "executed" | "rejected" | "approved";
  actionType: string;
  summary: string;
  status?: ApprovalStatus;
  approvalId?: string | null;
  createdAt: string;
}

// --- Phase 5: Industry Modules ----------------------------------------------

export type IndustryModule = "manufacturing" | "logistics" | "construction";

export interface MaterialOrderView {
  id: string;
  itemName: string;
  quantity: number;
  unit: string | null;
  vendor: string;
  orderDate: string;
  expectedDate: string | null;
  receivedDate: string | null;
  status: string;
  effectiveStatus: string; // "delayed" if expectedDate passed & not delivered
  projectId: string | null;
  projectName: string | null;
  cost: number | null;
  createdAt: string;
}

export interface SiteUpdateView {
  id: string;
  projectId: string;
  projectName: string | null;
  date: string;
  progressPct: number | null;
  workDone: string;
  issues: string | null;
  weatherImpact: string | null;
  photos: string[];
  reportedBy: string;
  source: string;
  createdAt: string;
}

export interface VehicleView {
  id: string;
  name: string;
  type: string | null;
  status: string;
  currentDriver: string | null;
  currentTripId: string | null;
}

export interface DeliveryTripView {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  driver: string | null;
  origin: string;
  destination: string;
  clientId: string | null;
  scheduledDate: string;
  departedAt: string | null;
  arrivedAt: string | null;
  status: string;
  effectiveStatus: string;
  delayReason: string | null;
}

/** A delayed material order and the projects it puts at risk (Claude-derived). */
export interface DependencyImpact {
  materialOrderId: string;
  itemName: string;
  vendor: string;
  daysLate: number;
  affectedProjects: { project: string; impact: string }[];
  suggestedClientMessage: string | null;
}
