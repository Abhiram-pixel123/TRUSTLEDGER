import sampleData from '../../../sample_data/demo_incidents.json'
import { createIncident, fetchIncidents } from './api'
import type {
  EvidenceInput,
  EvidenceType,
  EntityInput,
  EntityType,
  IncidentCreate,
} from '../types/api'

const incidentSeverities = ['low', 'medium', 'high', 'critical'] as const
const entityTypes = ['vendor', 'email', 'invoice_id', 'vendor_id', 'domain'] as const
const evidenceTypes = ['email', 'invoice', 'payment_record', 'note', 'other'] as const

function isIncidentSeverity(
  value: string,
): value is IncidentCreate['severity'] {
  return incidentSeverities.some((severity) => severity === value)
}

function isEntityType(value: string): value is EntityType {
  return entityTypes.some((entityType) => entityType === value)
}

function isEvidenceType(value: string): value is EvidenceType {
  return evidenceTypes.some((evidenceType) => evidenceType === value)
}

function toIncidentInput(sample: (typeof sampleData)[number]): IncidentCreate {
  if (sample.synthetic !== true || !isIncidentSeverity(sample.severity)) {
    throw new Error('Invalid synthetic incident sample configuration.')
  }

  const entities: EntityInput[] = sample.entities.map((entity) => {
    if (!isEntityType(entity.entity_type)) {
      throw new Error(`Invalid synthetic entity type: ${entity.entity_type}`)
    }
    return { entity_type: entity.entity_type, value: entity.value }
  })

  const evidence: EvidenceInput[] = sample.evidence.map((item) => {
    if (!isEvidenceType(item.evidence_type) || !item.source_reference) {
      throw new Error('Synthetic evidence must have a valid type and source.')
    }
    return {
      evidence_type: item.evidence_type,
      description: item.description,
      source_reference: item.source_reference,
    }
  })

  return {
    title: sample.title,
    description: sample.description,
    incident_type: sample.incident_type,
    severity: sample.severity,
    entities,
    evidence,
  }
}

async function fetchAllIncidents(token: string) {
  const pageSize = 100
  const incidents = []
  for (let offset = 0; ; offset += pageSize) {
    const page = await fetchIncidents(token, { offset, limit: pageSize })
    incidents.push(...page)
    if (page.length < pageSize) return incidents
  }
}

export async function addSyntheticDemoIncidents(
  token: string,
): Promise<{ created: number; alreadyPresent: number }> {
  const incidents = await fetchAllIncidents(token)
  const sourceReferences = new Set(
    incidents.flatMap((incident) =>
      incident.evidence.flatMap((item) =>
        item.source_reference ? [item.source_reference] : [],
      ),
    ),
  )

  let created = 0
  let alreadyPresent = 0
  for (const sample of sampleData) {
    const payload = toIncidentInput(sample)
    const sampleSources = payload.evidence.flatMap((item) =>
      item.source_reference ? [item.source_reference] : [],
    )
    if (sampleSources.some((source) => sourceReferences.has(source))) {
      alreadyPresent += 1
      continue
    }

    await createIncident(token, payload)
    for (const source of sampleSources) sourceReferences.add(source)
    created += 1
  }
  return { created, alreadyPresent }
}
