import '@xyflow/react/dist/style.css'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  GitBranch,
  Link as LinkIcon,
  Lock,
  Network,
  Plus,
  RefreshCw,
  ShieldAlert,
  X,
  Zap,
} from 'lucide-react'
import {
  ApiError,
  fetchIncidentRelationships,
  fetchIncidents,
  recallMemories,
} from '../../lib/api'
import { addSyntheticDemoIncidents } from '../../lib/demoIncidents'
import {
  buildConstellationGraph,
  type ConstellationEdgeData,
  type ConstellationNodeData,
  type EntityNodeData,
  type IncidentNodeData,
} from '../../lib/constellationGraph'
import {
  formatTimestamp,
  memoryBadgeClass,
  severityBadgeClass,
  statusBadgeClass,
} from '../../lib/formatters'
import type {
  IncidentRead,
  RecalledMemoryItem,
  RelationshipRead,
} from '../../types/api'
import {
  EntityGraphNode,
  IncidentGraphNode,
} from '../constellation/ConstellationNodes'
import { ConstellationEdge } from '../constellation/ConstellationEdge'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'

interface MemoryConstellationViewProps {
  token: string | null
  developmentPreview: boolean
  onOpenLogin: () => void
  onSessionExpired: () => void
  onExit?: () => void
  onCreateIncident: () => void
}

const nodeTypes = {
  incident: IncidentGraphNode,
  entity: EntityGraphNode,
}

const edgeTypes = {
  constellation: ConstellationEdge,
}

async function fetchAllIncidents(token: string): Promise<IncidentRead[]> {
  const pageSize = 100
  const allIncidents: IncidentRead[] = []

  for (let offset = 0; ; offset += pageSize) {
    const page = await fetchIncidents(token, { offset, limit: pageSize })
    allIncidents.push(...page)
    if (page.length < pageSize) return allIncidents
  }
}

type SelectionState =
  | { kind: 'incident'; data: IncidentNodeData }
  | { kind: 'entity'; data: EntityNodeData }
  | { kind: 'relationship'; data: RelationshipRead }
  | null

export function MemoryConstellationView({
  token,
  developmentPreview,
  onOpenLogin,
  onSessionExpired,
  onExit,
  onCreateIncident,
}: MemoryConstellationViewProps) {
  const [incidents, setIncidents] = useState<IncidentRead[]>([])
  const [relationships, setRelationships] = useState<RelationshipRead[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [relationshipWarning, setRelationshipWarning] = useState<string | null>(
    null,
  )
  const [seedingDemo, setSeedingDemo] = useState(false)
  const [demoSeedMessage, setDemoSeedMessage] = useState<string | null>(null)
  const [demoSeedError, setDemoSeedError] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState('all')
  const [showIsolated, setShowIsolated] = useState(true)
  const [selection, setSelection] = useState<SelectionState>(null)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null)

  const [nodeMemories, setNodeMemories] = useState<RecalledMemoryItem[]>([])
  const [memoriesLoading, setMemoriesLoading] = useState(false)
  const [memoriesError, setMemoriesError] = useState<string | null>(null)

  const loadConstellation = useCallback(async () => {
    if (!token) {
      setIncidents([])
      setRelationships([])
      setRelationshipWarning(null)
      setSelection(null)
      return
    }
    setLoading(true)
    setError(null)
    setRelationshipWarning(null)
    try {
      const incidentList = await fetchAllIncidents(token)
      setIncidents(incidentList)

      const relResults = await Promise.allSettled(
        incidentList.map((inc) => fetchIncidentRelationships(token, inc.id)),
      )

      const deduped = new Map<string, RelationshipRead>()
      let failedRelationshipRequests = 0
      for (const res of relResults) {
        if (res.status === 'fulfilled') {
          for (const rel of res.value) {
            deduped.set(rel.id, rel)
          }
        } else if (
          res.reason instanceof ApiError &&
          res.reason.status === 401
        ) {
          onSessionExpired()
          return
        } else {
          failedRelationshipRequests += 1
        }
      }
      setRelationships(Array.from(deduped.values()))
      setRelationshipWarning(
        failedRelationshipRequests > 0
          ? `Persisted relationships could not be loaded for ${failedRelationshipRequests} incident${failedRelationshipRequests === 1 ? '' : 's'}. Shared-entity links are still shown as leads, not proof.`
          : null,
      )
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load Memory Constellation data.',
      )
    } finally {
      setLoading(false)
    }
  }, [token, onSessionExpired])

  useEffect(() => {
    void loadConstellation()
  }, [loadConstellation])

  const handleAddDemoIncidents = async () => {
    if (!token) return
    setSeedingDemo(true)
    setDemoSeedMessage(null)
    setDemoSeedError(null)
    try {
      const result = await addSyntheticDemoIncidents(token)
      await loadConstellation()
      setDemoSeedMessage(
        result.created > 0
          ? `Added ${result.created} synthetic demo incident${result.created === 1 ? '' : 's'}; ${result.alreadyPresent} already existed.`
          : `All ${result.alreadyPresent} synthetic demo incidents are already in this tenant.`,
      )
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired()
        return
      }
      setDemoSeedError(
        err instanceof Error
          ? err.message
          : 'Unable to add synthetic demo incidents.',
      )
      await loadConstellation()
    } finally {
      setSeedingDemo(false)
    }
  }

  // Recall Hindsight memories when a node is expanded
  useEffect(() => {
    if (!token || !selection || selection.kind === 'relationship') {
      setNodeMemories([])
      setMemoriesError(null)
      setMemoriesLoading(false)
      return
    }

    const queryText =
      selection.kind === 'incident'
        ? `${selection.data.title} ${selection.data.incident?.description ?? ''}`.trim()
        : `${selection.data.entityType} ${selection.data.entityValue}`.trim()

    if (queryText.length < 3) {
      setNodeMemories([])
      return
    }

    let cancelled = false
    setMemoriesLoading(true)
    setMemoriesError(null)

    recallMemories(token, queryText.slice(0, 500))
      .then((res) => {
        if (!cancelled) {
          setNodeMemories(res.memories)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setNodeMemories([])
          setMemoriesError(
            err instanceof ApiError
              ? err.message
              : 'Hindsight memory recall unavailable',
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setMemoriesLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [token, selection])

  const { nodes: rawNodes, edges: rawEdges } = useMemo(
    () =>
      buildConstellationGraph(incidents, relationships, {
        statusFilter,
        showIsolated,
      }),
    [incidents, relationships, statusFilter, showIsolated],
  )

  const { nodes, edges } = useMemo(() => {
    const activeNodeId =
      hoveredNodeId ??
      (selection?.kind === 'incident'
        ? `inc:${selection.data.incidentId}`
        : selection?.kind === 'entity'
          ? selection.data.entityKey
          : null)

    const activeEdgeId =
      hoveredEdgeId ??
      (selection?.kind === 'relationship'
        ? `rel:${selection.data.id}`
        : null)

    if (!activeNodeId && !activeEdgeId) {
      return { nodes: rawNodes, edges: rawEdges }
    }

    const connectedNodeIds = new Set<string>()
    const highlightedEdgeIds = new Set<string>()

    if (activeNodeId) {
      connectedNodeIds.add(activeNodeId)
      for (const edge of rawEdges) {
        if (edge.source === activeNodeId || edge.target === activeNodeId) {
          highlightedEdgeIds.add(edge.id)
          connectedNodeIds.add(edge.source)
          connectedNodeIds.add(edge.target)
        }
      }
    }

    if (activeEdgeId) {
      highlightedEdgeIds.add(activeEdgeId)
      const activeEdge = rawEdges.find((e) => e.id === activeEdgeId)
      if (activeEdge) {
        connectedNodeIds.add(activeEdge.source)
        connectedNodeIds.add(activeEdge.target)
      }
    }

    return {
      nodes: rawNodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          isHighlighted: connectedNodeIds.has(node.id),
          isDimmed: !connectedNodeIds.has(node.id),
        },
      })),
      edges: rawEdges.map((edge) => ({
        ...edge,
        data: edge.data
          ? {
              ...edge.data,
              isHighlighted: highlightedEdgeIds.has(edge.id),
              isDimmed: !highlightedEdgeIds.has(edge.id),
            }
          : edge.data,
      })),
    }
  }, [rawNodes, rawEdges, hoveredNodeId, hoveredEdgeId, selection])

  const incidentById = useMemo(() => {
    const map = new Map<string, IncidentRead>()
    for (const inc of incidents) {
      map.set(inc.id, inc)
    }
    return map
  }, [incidents])

  const relationshipRecordCount = rawEdges.filter(
    (edge) => edge.data?.kind === 'relationship',
  ).length
  const sharedEntityLinkCount = rawEdges.filter(
    (edge) => edge.data?.kind === 'entity-link',
  ).length

  const handleNodeClick = (
    _: React.MouseEvent,
    node: Node<ConstellationNodeData>,
  ) => {
    if (node.data.kind === 'incident') {
      setSelection({ kind: 'incident', data: node.data })
    } else if (node.data.kind === 'entity') {
      setSelection({ kind: 'entity', data: node.data })
    }
  }

  const handleEdgeClick = (
    _: React.MouseEvent,
    edge: Edge<ConstellationEdgeData>,
  ) => {
    if (edge.data?.kind === 'relationship') {
      setSelection({ kind: 'relationship', data: edge.data.relationship })
    }
  }

  const jumpToIncident = (incidentId: string) => {
    const inc = incidentById.get(incidentId)
    setSelection({
      kind: 'incident',
      data: {
        kind: 'incident',
        incidentId,
        title: inc?.title ?? `Incident ${incidentId.slice(0, 8)}`,
        incidentType: inc?.incident_type ?? 'unknown',
        severity: inc?.severity ?? 'unknown',
        status: inc?.status ?? 'unknown',
        memoryStatus: inc?.memory_status ?? 'not_requested',
        evidenceCount: inc?.evidence.length ?? 0,
        incident: inc,
      },
    })
  }

  if (!token) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center bg-black px-6 text-center text-white">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-400/35 bg-indigo-500/15 text-indigo-400">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-white">
          Sign in to explore the Memory Constellation
        </h2>
        <p className="mt-1 max-w-md text-xs text-neutral-400">
          The full-viewport constellation visualizes tenant-isolated incidents,
          entities, and verified relationships from the TrustLedger API.
        </p>
        <div className="mt-5 flex items-center gap-3">
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg border border-white/15 px-4 py-2 text-xs text-neutral-300 hover:text-white"
            >
              Back to Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLogin}
            className="rounded-lg border border-indigo-400/50 bg-indigo-500/25 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500/40"
          >
            Sign In
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-black text-white">
      {/* Full-viewport Floating Top Bar */}
      <header className="z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#07070a]/90 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:border-indigo-400/50 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <Network className="h-4 w-4 text-indigo-400" />
              <h1 className="text-sm font-semibold tracking-wide text-white">
                Memory Constellation
              </h1>
            </div>
            <p className="font-mono text-[10px] text-neutral-400">
              {nodes.length} nodes · {relationshipRecordCount} relationship
              {relationshipRecordCount === 1 ? '' : ' records'} ·{' '}
              {sharedEntityLinkCount} shared-entity links
            </p>
          </div>
          {developmentPreview && (
            <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-wide text-amber-200">
              Development · tenant data
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {developmentPreview && (
            <Button
              variant="outline"
              size="sm"
              className="border-amber-400/30 bg-amber-500/5 text-amber-100 hover:bg-amber-500/15 hover:text-white"
              onClick={() => void handleAddDemoIncidents()}
              disabled={seedingDemo}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              {seedingDemo ? 'Adding demo cases…' : 'Add synthetic demo cases'}
            </Button>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter persisted relationships by verification status"
            className="rounded-lg border border-white/15 bg-black px-3 py-1.5 text-xs text-neutral-200 focus:border-indigo-400 focus:outline-none"
          >
            <option value="all">All Relationships</option>
            <option value="confirmed">Verified (Confirmed)</option>
            <option value="unverified">Unverified</option>
            <option value="rejected">Rejected</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-black px-3 py-1.5 text-xs text-neutral-300">
            <input
              type="checkbox"
              checked={showIsolated}
              onChange={(e) => setShowIsolated(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo-500"
            />
            Show isolated
          </label>

          <button
            type="button"
            onClick={() => void loadConstellation()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black px-3 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:border-indigo-400/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="z-30 flex items-center gap-2 border-b border-rose-500/30 bg-rose-500/10 px-6 py-2.5 text-xs text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {demoSeedError && (
        <div
          role="alert"
          className="z-30 flex items-center gap-2 border-b border-rose-500/30 bg-rose-500/10 px-6 py-2.5 text-xs text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{demoSeedError}</span>
        </div>
      )}
      {demoSeedMessage && (
        <div
          role="status"
          className="z-30 border-b border-amber-500/30 bg-amber-500/10 px-6 py-2.5 text-center text-xs text-amber-100"
        >
          {demoSeedMessage} Synthetic examples remain clearly labeled and are
          not verified relationships.
        </div>
      )}
      {relationshipWarning && (
        <div
          role="status"
          className="z-30 flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-6 py-2.5 text-xs text-amber-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{relationshipWarning}</span>
        </div>
      )}
      {/* Full-Viewport Interactive Graph Canvas */}
      <div className="relative flex-1 bg-black">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.12)_0%,transparent_70%)]" />

        {loading && incidents.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-neutral-400">
            <RefreshCw className="h-6 w-6 animate-spin text-indigo-400" />
            <p className="text-xs">Loading tenant constellation...</p>
          </div>
        ) : nodes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <Network
              className={`h-10 w-10 ${error ? 'text-rose-400' : 'text-neutral-600'}`}
            />
            <p className="mt-3 text-sm font-semibold text-white">
              {error
                ? 'Unable to load the graph'
                : incidents.length === 0
                  ? 'No persisted incidents for this tenant yet'
                  : 'No incidents match the active filters'}
            </p>
            <p className="mt-1 max-w-sm text-xs text-neutral-400">
              {error
                ? 'The tenant data request failed. Check the alert above and retry.'
                : incidents.length === 0
                  ? 'This graph uses this tenant\'s persisted incidents and relationships. Create a real incident to populate it; shared entities are leads, not proof of a relationship.'
                  : 'Choose All Relationships or turn on Show isolated to broaden the graph.'}
            </p>
            {!error && incidents.length === 0 && (
              <Button
                className="mt-4"
                onClick={onCreateIncident}
                size="sm"
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create first incident
              </Button>
            )}
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodeClick={handleNodeClick}
            onEdgeClick={handleEdgeClick}
            onNodeMouseEnter={(_, node) => setHoveredNodeId(node.id)}
            onNodeMouseLeave={() => setHoveredNodeId(null)}
            onEdgeMouseEnter={(_, edge) => setHoveredEdgeId(edge.id)}
            onEdgeMouseLeave={() => setHoveredEdgeId(null)}
            fitView
            fitViewOptions={{ padding: 0.25 }}
            proOptions={{ hideAttribution: true }}
            className="bg-black"
          >
            <svg width="0" height="0" className="absolute">
              <defs>
                <filter
                  id="constellation-glow"
                  x="-50%"
                  y="-50%"
                  width="200%"
                  height="200%"
                >
                  <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
            </svg>
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.2}
              color="rgba(129, 140, 248, 0.16)"
            />
            <Controls className="!border-white/15 !bg-[#0b0b0f] !text-neutral-200 [&>button]:!border-white/10 [&>button]:!bg-[#0b0b0f] [&>button]:!fill-neutral-300 hover:[&>button]:!bg-white/10" />
            <MiniMap
              pannable
              zoomable
              nodeColor={(node) =>
                node.type === 'entity' ? '#A855F7' : '#818CF8'
              }
              maskColor="rgba(0, 0, 0, 0.78)"
              className="!rounded-lg !border !border-white/15 !bg-[#0b0b0f]/90"
            />
          </ReactFlow>
        )}

        {/* Legend */}
        <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-3 rounded-lg border border-white/15 bg-black/85 px-3.5 py-2 font-mono text-[10px] text-neutral-300 backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-cyan-400" />
            Confirmed relationship
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-purple-400" />
            Unverified relationship
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-rose-400" />
            Rejected relationship
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400" />
            Shared entity link · not proof
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full border border-indigo-400 bg-black" />
            Entity node
          </span>
        </div>

        {/* Expanded Node / Edge Detail Overlay (inspired by radial-orbital-timeline.tsx) */}
        {selection && (
          <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md items-center p-4 sm:p-6">
            <Card className="flex max-h-[88vh] w-full flex-col overflow-hidden border-white/30 bg-black/95 text-white shadow-2xl shadow-indigo-500/10 backdrop-blur-xl">
              <CardHeader className="border-b border-white/10 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge className="border-white/20 bg-white/10 font-mono text-[10px] text-white uppercase">
                    {selection.kind === 'incident'
                      ? 'Incident Node'
                      : selection.kind === 'entity'
                        ? `Entity · ${selection.data.entityType}`
                        : 'Relationship Edge'}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => setSelection(null)}
                    aria-label="Close detail view"
                    className="inline-flex items-center gap-1 rounded-md border border-white/15 px-2 py-1 font-mono text-[10px] text-neutral-300 transition-colors hover:border-white/40 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                    Close
                  </button>
                </div>

                <CardTitle className="mt-2.5 text-base font-semibold text-white">
                  {selection.kind === 'incident'
                    ? selection.data.title
                    : selection.kind === 'entity'
                      ? selection.data.entityValue
                      : selection.data.relationship_type}
                </CardTitle>
              </CardHeader>

              <CardContent className="flex-1 space-y-4 overflow-y-auto pt-4 text-xs text-white/80">
                {selection.kind === 'incident' && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={[
                          'rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase',
                          severityBadgeClass(selection.data.severity),
                        ].join(' ')}
                      >
                        {selection.data.severity}
                      </span>
                      <span
                        className={[
                          'rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase',
                          statusBadgeClass(selection.data.status),
                        ].join(' ')}
                      >
                        {selection.data.status}
                      </span>
                      <span
                        className={[
                          'rounded-full border px-2.5 py-0.5 font-mono text-[10px]',
                          memoryBadgeClass(selection.data.memoryStatus),
                        ].join(' ')}
                      >
                        memory: {selection.data.memoryStatus}
                      </span>
                    </div>

                    {selection.data.incident ? (
                      <p className="leading-relaxed text-neutral-300">
                        {selection.data.incident.description}
                      </p>
                    ) : (
                      <p className="font-mono text-[11px] text-neutral-500">
                        Incident ID: {selection.data.incidentId}
                      </p>
                    )}

                    {/* Evidence Bar (radial-orbital-timeline style) */}
                    <div className="border-t border-white/10 pt-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="flex items-center text-neutral-300">
                          <Zap size={12} className="mr-1.5 text-indigo-400" />
                          Attached Evidence
                        </span>
                        <span className="font-mono text-white">
                          {selection.data.evidenceCount} items
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                          style={{
                            width: `${Math.min(100, Math.max(8, selection.data.evidenceCount * 25))}%`,
                          }}
                        />
                      </div>

                      {selection.data.incident &&
                        selection.data.incident.evidence.length > 0 && (
                          <div className="mt-2.5 space-y-2">
                            {selection.data.incident.evidence.map((ev) => (
                              <div
                                key={ev.id}
                                className="rounded-lg border border-white/10 bg-white/5 p-2.5"
                              >
                                <span className="font-mono text-[10px] uppercase text-indigo-300">
                                  {ev.evidence_type}
                                </span>
                                <p className="mt-1 text-neutral-200">
                                  {ev.description}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>

                    {/* Connected Relationships */}
                    <div className="border-t border-white/10 pt-3">
                      <div className="mb-2 flex items-center">
                        <LinkIcon size={11} className="mr-1.5 text-white/70" />
                        <h4 className="font-mono text-[10px] uppercase tracking-wider text-white/70">
                          Relationships
                        </h4>
                      </div>
                      {relationships.filter(
                        (r) =>
                          r.source_incident_id === selection.data.incidentId ||
                          r.target_incident_id === selection.data.incidentId,
                      ).length === 0 ? (
                        <p className="text-neutral-500">
                          No persisted relationships for this incident.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {relationships
                            .filter(
                              (r) =>
                                r.source_incident_id ===
                                  selection.data.incidentId ||
                                r.target_incident_id ===
                                  selection.data.incidentId,
                            )
                            .map((rel) => (
                              <Button
                                key={rel.id}
                                variant="outline"
                                size="sm"
                                className="h-7 rounded-none border-white/20 bg-transparent px-2.5 text-[11px] text-white/85 hover:bg-white/10 hover:text-white"
                                onClick={() =>
                                  setSelection({
                                    kind: 'relationship',
                                    data: rel,
                                  })
                                }
                              >
                                {rel.relationship_type} ({rel.verification_status})
                                <ArrowRight
                                  size={10}
                                  className="ml-1.5 text-white/60"
                                />
                              </Button>
                            ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {selection.kind === 'entity' && (
                  <div className="space-y-3">
                    <p className="text-neutral-300">
                      Entity attached to tenant incident evidence. A shared
                      entity is an investigative lead, not proof of a
                      relationship.
                    </p>
                    <div className="border-t border-white/10 pt-3">
                      <div className="mb-2 flex items-center">
                        <LinkIcon size={11} className="mr-1.5 text-white/70" />
                        <h4 className="font-mono text-[10px] uppercase tracking-wider text-white/70">
                          Connected Incidents (
                          {selection.data.connectedIncidentIds.length})
                        </h4>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selection.data.connectedIncidentIds.map((incId) => (
                          <Button
                            key={incId}
                            variant="outline"
                            size="sm"
                            className="h-7 rounded-none border-white/20 bg-transparent px-2.5 text-[11px] text-white/85 hover:bg-white/10 hover:text-white"
                            onClick={() => jumpToIncident(incId)}
                          >
                            <ShieldAlert size={11} className="mr-1.5" />
                            {incidentById.get(incId)?.title ?? incId.slice(0, 8)}
                            <ArrowRight
                              size={10}
                              className="ml-1.5 text-white/60"
                            />
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {selection.kind === 'relationship' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-indigo-300">
                        {selection.data.relationship_type}
                      </span>
                      <span
                        className={[
                          'rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase',
                          memoryBadgeClass(selection.data.verification_status),
                        ].join(' ')}
                      >
                        {selection.data.verification_status}
                      </span>
                    </div>

                    <p className="leading-relaxed text-neutral-200">
                      {selection.data.explanation}
                    </p>

                    <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 rounded-none border-white/20 bg-transparent px-2.5 text-[11px] text-white/85 hover:bg-white/10"
                        onClick={() =>
                          jumpToIncident(selection.data.source_incident_id)
                        }
                      >
                        Source:{' '}
                        {incidentById.get(selection.data.source_incident_id)
                          ?.title ??
                          selection.data.source_incident_id.slice(0, 8)}
                        <ArrowRight size={10} className="ml-1.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 rounded-none border-white/20 bg-transparent px-2.5 text-[11px] text-white/85 hover:bg-white/10"
                        onClick={() =>
                          jumpToIncident(selection.data.target_incident_id)
                        }
                      >
                        Target:{' '}
                        {incidentById.get(selection.data.target_incident_id)
                          ?.title ??
                          selection.data.target_incident_id.slice(0, 8)}
                        <ArrowRight size={10} className="ml-1.5" />
                      </Button>
                    </div>

                    <div className="border-t border-white/10 pt-3">
                      <h4 className="font-mono text-[10px] uppercase tracking-wider text-white/70">
                        Supporting Evidence (
                        {selection.data.supporting_evidence.length})
                      </h4>
                      {selection.data.supporting_evidence.length === 0 ? (
                        <p className="mt-1.5 text-neutral-500">
                          No supporting evidence attached.
                        </p>
                      ) : (
                        <div className="mt-2 space-y-2">
                          {selection.data.supporting_evidence.map((ev, idx) => (
                            <pre
                              key={idx}
                              className="overflow-x-auto rounded-lg border border-white/10 bg-neutral-950 p-2.5 font-mono text-[11px] text-neutral-300"
                            >
                              {JSON.stringify(ev, null, 2)}
                            </pre>
                          ))}
                        </div>
                      )}
                    </div>

                    <p className="font-mono text-[10px] text-neutral-500">
                      Created: {formatTimestamp(selection.data.created_at)}
                    </p>
                  </div>
                )}

                {/* Historical Hindsight Memories for selected Incident or Entity node */}
                {selection.kind !== 'relationship' && (
                  <div className="border-t border-white/10 pt-3">
                    <div className="mb-2 flex items-center gap-1.5">
                      <BrainCircuit size={12} className="text-indigo-400" />
                      <h4 className="font-mono text-[10px] uppercase tracking-wider text-white/70">
                        Hindsight Historical Memories
                      </h4>
                    </div>

                    {memoriesLoading ? (
                      <p className="text-neutral-400">
                        Recalling Hindsight memories...
                      </p>
                    ) : memoriesError ? (
                      <p className="text-neutral-500">{memoriesError}</p>
                    ) : nodeMemories.length === 0 ? (
                      <p className="text-neutral-500">
                        No historical Hindsight memories recalled for this node.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {nodeMemories.map((mem, idx) => (
                          <div
                            key={mem.memory_id ?? idx}
                            className="rounded-lg border border-white/10 bg-white/5 p-2.5"
                          >
                            <p className="text-neutral-200">{mem.text}</p>
                            {mem.document_id && (
                              <p className="mt-1 font-mono text-[10px] text-neutral-500">
                                doc: {mem.document_id}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="border-t border-white/10 pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full rounded-lg border-white/20 text-xs text-white hover:bg-white/10"
                    onClick={() => setSelection(null)}
                  >
                    <GitBranch className="mr-1.5 h-3.5 w-3.5" />
                    Return to Complete Constellation
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
