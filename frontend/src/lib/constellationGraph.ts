import type { Edge, Node } from '@xyflow/react'
import { MarkerType } from '@xyflow/react'
import type { IncidentRead, RelationshipRead } from '../types/api'

export interface IncidentNodeData extends Record<string, unknown> {
  kind: 'incident'
  incidentId: string
  title: string
  incidentType: string
  severity: string
  status: string
  memoryStatus: string
  evidenceCount: number
  incident?: IncidentRead
  isHighlighted?: boolean
  isDimmed?: boolean
}

export interface EntityNodeData extends Record<string, unknown> {
  kind: 'entity'
  entityKey: string
  entityId?: string
  entityType: string
  entityValue: string
  connectedIncidentIds: string[]
  isHighlighted?: boolean
  isDimmed?: boolean
}

export type ConstellationNodeData = IncidentNodeData | EntityNodeData

export interface RelationshipEdgeData extends Record<string, unknown> {
  kind: 'relationship'
  relationship: RelationshipRead
  isHighlighted?: boolean
  isDimmed?: boolean
}

export interface EntityLinkEdgeData extends Record<string, unknown> {
  kind: 'entity-link'
  entityKey: string
  isHighlighted?: boolean
  isDimmed?: boolean
}

export type ConstellationEdgeData = RelationshipEdgeData | EntityLinkEdgeData

export interface ExtractedEntityRef {
  entityKey: string
  entityId?: string
  entityType: string
  entityValue: string
}

export function extractEntitiesFromSupportingEvidence(
  supportingEvidence: Record<string, unknown>[],
): ExtractedEntityRef[] {
  const results: ExtractedEntityRef[] = []
  for (const item of supportingEvidence) {
    const entityType =
      typeof item.entity_type === 'string' ? item.entity_type : null
    const entityValue =
      typeof item.entity_value === 'string' ? item.entity_value : null
    const entityId =
      typeof item.entity_id === 'string' ? item.entity_id : undefined
    if (entityType && entityValue) {
      const entityKey = entityId
        ? `entity:${entityId}`
        : `entity:${entityType}:${entityValue}`
      results.push({ entityKey, entityId, entityType, entityValue })
    }
  }
  return results
}

function getRelationshipEdgeStyle(verificationStatus: string) {
  const normalized = verificationStatus.toLowerCase()
  if (normalized === 'confirmed') {
    return {
      stroke: '#818CF8',
      strokeWidth: 2.5,
      animated: false,
      labelBgFill: '#09090c',
      labelBgStroke: 'rgba(129, 140, 248, 0.55)',
      labelFill: '#C7D2FE',
    }
  }
  if (normalized === 'rejected') {
    return {
      stroke: '#FB7185',
      strokeWidth: 1.75,
      strokeDasharray: '4 4',
      animated: false,
      labelBgFill: '#09090c',
      labelBgStroke: 'rgba(251, 113, 133, 0.45)',
      labelFill: '#FDA4AF',
    }
  }
  return {
    stroke: '#A855F7',
    strokeWidth: 2,
    strokeDasharray: '6 4',
    animated: true,
    labelBgFill: '#09090c',
    labelBgStroke: 'rgba(168, 85, 247, 0.45)',
    labelFill: '#E9D5FF',
  }
}

export function buildConstellationGraph(
  incidents: IncidentRead[],
  relationships: RelationshipRead[],
  options: {
    statusFilter: string
    showIsolated: boolean
  },
): {
  nodes: Node<ConstellationNodeData>[]
  edges: Edge<ConstellationEdgeData>[]
} {
  const incidentMap = new Map<string, IncidentRead>()
  for (const inc of incidents) {
    incidentMap.set(inc.id, inc)
  }

  const filteredRelationships = relationships.filter((rel) => {
    if (options.statusFilter === 'all') return true
    const normalized = rel.verification_status.toLowerCase()
    if (options.statusFilter === 'unverified') {
      return normalized !== 'confirmed' && normalized !== 'rejected'
    }
    return normalized === options.statusFilter
  })

  const connectedIncidentIds = new Set<string>()
  for (const rel of filteredRelationships) {
    connectedIncidentIds.add(rel.source_incident_id)
    connectedIncidentIds.add(rel.target_incident_id)
  }

  const entityIncidentIds = new Map<string, Set<string>>()
  for (const incident of incidents) {
    for (const entity of incident.entities) {
      const entityKey = `entity:${entity.id}`
      const incidentIds = entityIncidentIds.get(entityKey) ?? new Set<string>()
      incidentIds.add(incident.id)
      entityIncidentIds.set(entityKey, incidentIds)
    }
  }
  for (const incidentIds of entityIncidentIds.values()) {
    if (incidentIds.size > 1) {
      for (const incidentId of incidentIds) {
        connectedIncidentIds.add(incidentId)
      }
    }
  }

  // Collect incident IDs to display
  const incidentIdsToRender: string[] = []
  for (const inc of incidents) {
    if (options.showIsolated || connectedIncidentIds.has(inc.id)) {
      incidentIdsToRender.push(inc.id)
    }
  }
  for (const id of connectedIncidentIds) {
    if (!incidentMap.has(id) && !incidentIdsToRender.includes(id)) {
      incidentIdsToRender.push(id)
    }
  }

  // Sort connected incidents first so they sit in the primary ring
  incidentIdsToRender.sort((a, b) => {
    const aConn = connectedIncidentIds.has(a) ? 0 : 1
    const bConn = connectedIncidentIds.has(b) ? 0 : 1
    return aConn - bConn
  })

  const nodes: Node<ConstellationNodeData>[] = []
  const edges: Edge<ConstellationEdgeData>[] = []
  const incidentPositions = new Map<string, { x: number; y: number }>()

  const count = incidentIdsToRender.length
  const cols = Math.max(1, Math.ceil(Math.sqrt(count)))
  const xSpacing = 340
  const ySpacing = 220

  incidentIdsToRender.forEach((id, index) => {
    const inc = incidentMap.get(id)
    let x: number
    let y: number

    if (count <= 8) {
      const angle = (2 * Math.PI * index) / Math.max(1, count) - Math.PI / 2
      const radius = count === 1 ? 0 : 240 + count * 18
      x = Math.round(Math.cos(angle) * radius)
      y = Math.round(Math.sin(angle) * radius)
    } else {
      const col = index % cols
      const row = Math.floor(index / cols)
      x = col * xSpacing
      y = row * ySpacing
    }

    incidentPositions.set(id, { x, y })

    nodes.push({
      id: `inc:${id}`,
      type: 'incident',
      position: { x, y },
      data: {
        kind: 'incident',
        incidentId: id,
        title: inc?.title ?? `Incident ${id.slice(0, 8)}`,
        incidentType: inc?.incident_type ?? 'unknown',
        severity: inc?.severity ?? 'unknown',
        status: inc?.status ?? 'unknown',
        memoryStatus: inc?.memory_status ?? 'not_requested',
        evidenceCount: inc?.evidence.length ?? 0,
        incident: inc,
      },
    })
  })

  const entityMap = new Map<
    string,
    {
      ref: ExtractedEntityRef
      incidentIds: Set<string>
    }
  >()

  const renderedIncidentIds = new Set(incidentIdsToRender)
  for (const incident of incidents) {
    if (!renderedIncidentIds.has(incident.id)) continue
    for (const entity of incident.entities) {
      const entityKey = `entity:${entity.id}`
      const existing = entityMap.get(entityKey) ?? {
        ref: {
          entityKey,
          entityId: entity.id,
          entityType: entity.entity_type,
          entityValue: entity.entity_value,
        },
        incidentIds: new Set<string>(),
      }
      existing.incidentIds.add(incident.id)
      entityMap.set(entityKey, existing)
    }
  }

  for (const rel of filteredRelationships) {
    const style = getRelationshipEdgeStyle(rel.verification_status)
    edges.push({
      id: `rel:${rel.id}`,
      source: `inc:${rel.source_incident_id}`,
      target: `inc:${rel.target_incident_id}`,
      type: 'constellation',
      animated: style.animated,
      label: rel.relationship_type,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: style.stroke,
      },
      data: {
        kind: 'relationship',
        relationship: rel,
      },
    })

    const extracted = extractEntitiesFromSupportingEvidence(
      rel.supporting_evidence ?? [],
    )
    for (const ref of extracted) {
      const existing = entityMap.get(ref.entityKey) ?? {
        ref,
        incidentIds: new Set<string>(),
      }
      existing.incidentIds.add(rel.source_incident_id)
      existing.incidentIds.add(rel.target_incident_id)
      entityMap.set(ref.entityKey, existing)
    }
  }

  let entityIndex = 0
  for (const [entityKey, entry] of entityMap.entries()) {
    const linkedIds = Array.from(entry.incidentIds)
    let sumX = 0
    let sumY = 0
    let validCount = 0
    for (const incId of linkedIds) {
      const pos = incidentPositions.get(incId)
      if (pos) {
        sumX += pos.x
        sumY += pos.y
        validCount += 1
      }
    }

    const offsetAngle = (entityIndex * Math.PI) / 3
    const baseX = validCount > 0 ? sumX / validCount : entityIndex * 220
    const baseY = validCount > 0 ? sumY / validCount : 300
    const x = Math.round(baseX + Math.cos(offsetAngle) * 90)
    const y = Math.round(baseY + Math.sin(offsetAngle) * 90)
    entityIndex += 1

    nodes.push({
      id: entityKey,
      type: 'entity',
      position: { x, y },
      data: {
        kind: 'entity',
        entityKey,
        entityId: entry.ref.entityId,
        entityType: entry.ref.entityType,
        entityValue: entry.ref.entityValue,
        connectedIncidentIds: linkedIds,
      },
    })

    for (const incId of linkedIds) {
      edges.push({
        id: `link:${entityKey}->${incId}`,
        source: entityKey,
        target: `inc:${incId}`,
        type: 'constellation',
        data: {
          kind: 'entity-link',
          entityKey,
        },
      })
    }
  }

  return { nodes, edges }
}
