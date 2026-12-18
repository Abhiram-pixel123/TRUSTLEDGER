export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical' | string
export type IncidentStatus = 'open' | 'investigating' | 'closed' | string
export type MemoryRetentionStatus = 'not_requested' | 'pending' | 'retained' | 'failed'

export type EvidenceType = 'email' | 'invoice' | 'payment_record' | 'note' | 'other'
export type EntityType = 'vendor' | 'email' | 'invoice_id' | 'vendor_id' | 'domain'

export interface EvidenceInput {
  evidence_type: EvidenceType
  description: string
  source_reference?: string | null
}

export interface EntityInput {
  entity_type: EntityType
  value: string
}

export interface IncidentCreate {
  title: string
  description: string
  incident_type: string
  occurred_at?: string | null
  severity: 'low' | 'medium' | 'high' | 'critical'
  evidence: EvidenceInput[]
  entities: EntityInput[]
}

export interface IncidentUpdate {
  title?: string
  description?: string
  incident_type?: string
  occurred_at?: string | null
  severity?: 'low' | 'medium' | 'high' | 'critical'
  status?: 'open' | 'investigating' | 'closed'
  entities?: EntityInput[]
}

export interface EvidenceRead {
  id: string
  evidence_type: string
  description: string
  source_reference: string | null
  content_hash: string
  created_at: string
}

export interface IncidentEntityRead {
  id: string
  entity_type: EntityType
  entity_value: string
}

export interface IncidentRead {
  id: string
  title: string
  description: string
  incident_type: string
  occurred_at: string | null
  severity: IncidentSeverity
  status: IncidentStatus
  created_at: string
  updated_at: string
  evidence: EvidenceRead[]
  entities: IncidentEntityRead[]
  memory_status: MemoryRetentionStatus
}

export interface RelationshipRead {
  id: string
  source_incident_id: string
  target_incident_id: string
  relationship_type: string
  explanation: string
  supporting_evidence: Record<string, unknown>[]
  verification_status: string
  created_at: string
}

export interface FindingRead {
  id: string
  investigation_id: string
  finding: string
  classification: string
  confidence: string
  verification_status: string
  evidence_ids: string[]
  created_at: string
}

export interface ReportSupportingEvidence {
  evidence_id: string
  evidence_type: string
  description: string
  source_reference: string | null
  content_hash: string
}

export interface RecalledMemoryItem {
  memory_id?: string
  text: string
  type?: string
  document_id?: string | null
  metadata?: Record<string, unknown>
}

export interface ReportRelatedIncident {
  incident_id?: string
  title?: string
  relationship_type?: string
  explanation?: string
  shared_entities?: unknown[]
  [key: string]: unknown
}

export interface InvestigationReport {
  incident_summary?: string
  risk_assessment?: {
    risk_level?: string
    confidence?: string
    calibration_note?: string
  }
  supporting_evidence?: ReportSupportingEvidence[]
  historical_memories?: RecalledMemoryItem[]
  related_incidents?: ReportRelatedIncident[]
  verified_facts?: RecalledMemoryItem[]
  rejected_historical_findings?: RecalledMemoryItem[]
  observations?: Array<{ finding: string; evidence_ids: string[] }>
  unverified_hypotheses?: Array<{ finding: string; evidence_ids: string[] }>
  missing_information?: string[]
  recommended_verification_steps?: string[]
  hindsight_reflection?: string | null
  reflection_sources?: Array<Record<string, unknown>>
  degraded_reason?: string | null
  [key: string]: unknown
}

export interface InvestigationRead {
  id: string
  incident_id: string
  summary: string
  risk_level: string
  confidence: string
  status: string
  memory_used: boolean
  report: InvestigationReport
  created_at: string
  findings: FindingRead[]
}

export interface MemoryRecallResponse {
  query: string
  memories: RecalledMemoryItem[]
}

export type FeedbackDecision = 'confirm' | 'reject' | 'correct'

export interface FeedbackCreate {
  investigation_id: string
  finding_id?: string | null
  relationship_id?: string | null
  decision: FeedbackDecision
  correction?: string | null
  idempotency_key: string
}

export interface FeedbackRead {
  id: string
  investigation_id: string
  finding_id: string | null
  relationship_id: string | null
  reviewer_id: string
  decision: string
  correction: string | null
  created_at: string
  memory_status: 'pending' | 'retained' | 'failed'
}

export interface MemoryStatusResponse {
  status: string
  api_version: string | null
  bank_status: string
}

export interface DependencyStatus {
  status: string
  api_version?: string
}

export interface HealthReadyResponse {
  status: string
  dependencies: {
    database?: DependencyStatus
    postgres?: DependencyStatus
    hindsight?: DependencyStatus
    [key: string]: DependencyStatus | undefined
  }
}

export interface LoginRequest {
  organization_id?: string | null
  email: string
  password: string
}

export interface RegisterRequest {
  organization_name: string
  email: string
  password: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export interface AuthUser {
  user_id: string
  organization_id: string
  email: string
  role: string
}
