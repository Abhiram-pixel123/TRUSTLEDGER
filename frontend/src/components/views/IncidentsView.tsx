import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  FileText,
  GitBranch,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react'
import {
  ApiError,
  fetchIncident,
  fetchIncidentRelationships,
  fetchIncidents,
  updateIncident,
} from '../../lib/api'
import {
  formatTimestamp,
  memoryBadgeClass,
  severityBadgeClass,
  statusBadgeClass,
} from '../../lib/formatters'
import type { IncidentRead, RelationshipRead } from '../../types/api'
import { CreateIncidentModal } from '../incidents/CreateIncidentModal'

interface IncidentsViewProps {
  token: string | null
  onOpenLogin: () => void
  onSessionExpired: () => void
}

export function IncidentsView({
  token,
  onOpenLogin,
  onSessionExpired,
}: IncidentsViewProps) {
  const [incidents, setIncidents] = useState<IncidentRead[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<IncidentRead | null>(null)
  const [relationships, setRelationships] = useState<RelationshipRead[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)

  const loadIncidents = useCallback(async () => {
    if (!token) {
      setIncidents([])
      setSelectedId(null)
      setSelectedDetail(null)
      setRelationships([])
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await fetchIncidents(token, { offset: 0, limit: 100 })
      setIncidents(data)
      setSelectedId((current) =>
        current && data.some((incident) => incident.id === current)
          ? current
          : (data[0]?.id ?? null),
      )
      setSelectedDetail((current) =>
        data.find((incident) => incident.id === current?.id) ??
        data[0] ??
        null,
      )
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired()
        return
      }
      setError(
        err instanceof Error ? err.message : 'Unable to load incidents.',
      )
    } finally {
      setLoading(false)
    }
  }, [token, onSessionExpired])

  useEffect(() => {
    void loadIncidents()
  }, [loadIncidents])

  const loadDetail = useCallback(
    async (incidentId: string) => {
      if (!token) return
      setDetailLoading(true)
      setDetailError(null)

      const [incidentRes, relRes] = await Promise.allSettled([
        fetchIncident(token, incidentId),
        fetchIncidentRelationships(token, incidentId),
      ])

      if (incidentRes.status === 'fulfilled') {
        setSelectedDetail(incidentRes.value)
      } else {
        const err = incidentRes.reason
        if (err instanceof ApiError && err.status === 401) {
          onSessionExpired()
          return
        }
        setDetailError(
          err instanceof Error ? err.message : 'Failed to load incident details.',
        )
      }

      if (relRes.status === 'fulfilled') {
        setRelationships(relRes.value)
      } else {
        setRelationships([])
      }

      setDetailLoading(false)
    },
    [token, onSessionExpired],
  )

  useEffect(() => {
    if (!selectedId || !token) {
      setSelectedDetail(null)
      setRelationships([])
      return
    }
    void loadDetail(selectedId)
  }, [selectedId, token, loadDetail])

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return incidents.filter((item) => {
      if (statusFilter !== 'all' && item.status.toLowerCase() !== statusFilter) {
        return false
      }
      if (
        severityFilter !== 'all' &&
        item.severity.toLowerCase() !== severityFilter
      ) {
        return false
      }
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.incident_type.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      )
    })
  }, [incidents, searchQuery, statusFilter, severityFilter])

  const handleCreated = (created: IncidentRead) => {
    setIncidents((prev) => [created, ...prev])
    setSelectedId(created.id)
    setSelectedDetail(created)
  }

  const handleStatusChange = async (
    newStatus: 'open' | 'investigating' | 'closed',
  ) => {
    if (!token || !selectedDetail) return
    setUpdatingStatus(true)
    setDetailError(null)
    try {
      const updated = await updateIncident(token, selectedDetail.id, {
        status: newStatus,
      })
      setSelectedDetail(updated)
      setIncidents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired()
        return
      }
      setDetailError(
        err instanceof Error ? err.message : 'Failed to update incident status.',
      )
    } finally {
      setUpdatingStatus(false)
    }
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'all' ||
    severityFilter !== 'all'

  if (!token) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/90 bg-navy-900/90 px-6 py-16 text-center shadow-lg shadow-black/20">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-teal-500/25 bg-teal-500/10 text-teal-400">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-100">
          Sign in to manage incidents
        </h2>
        <p className="mt-1 max-w-md text-xs text-slate-400">
          Incident listing, creation, and evidence inspection require an
          authenticated organization session.
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-teal-500/40 bg-teal-500/15 px-4 py-2 text-xs font-medium text-teal-300 transition-colors hover:bg-teal-500/25"
        >
          Sign In
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Toolbar: Search, Filters & Actions */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-navy-900/90 p-4 shadow-lg shadow-black/20 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, description, type, or ID..."
              aria-label="Search incidents"
              className="w-full rounded-lg border border-slate-800 bg-navy-950 py-2 pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 text-xs text-slate-200 focus:border-teal-500/60 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="investigating">Investigating</option>
              <option value="closed">Closed</option>
            </select>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              aria-label="Filter by severity"
              className="rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 text-xs text-slate-200 focus:border-teal-500/60 focus:outline-none"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadIncidents()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-navy-950 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-teal-500/35 hover:text-teal-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-teal-500/40 bg-teal-500/15 px-3.5 py-2 text-xs font-medium text-teal-300 transition-colors hover:bg-teal-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            New Incident
          </button>
        </div>
      </div>

      {/* Master-Detail Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Incident Listing */}
        <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 shadow-lg shadow-black/20 xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-100">
              Incidents
            </h2>
            <span className="font-mono text-xs text-slate-400">
              {filteredIncidents.length}
              {hasActiveFilters ? ` of ${incidents.length}` : ''}
            </span>
          </div>

          {error ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <AlertCircle className="h-8 w-8 text-rose-400" />
              <p className="mt-3 text-sm font-medium text-slate-200">
                Failed to load incidents
              </p>
              <p className="mt-1 text-xs text-slate-400">{error}</p>
            </div>
          ) : loading && incidents.length === 0 ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-12 animate-pulse rounded-lg bg-navy-850"
                />
              ))}
            </div>
          ) : incidents.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <ShieldAlert className="h-8 w-8 text-slate-500" />
              <p className="mt-3 text-sm font-medium text-slate-200">
                No incidents found
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Create your first incident to start tracking evidence and
                Hindsight memory retention.
              </p>
            </div>
          ) : filteredIncidents.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <Search className="h-7 w-7 text-slate-500" />
              <p className="mt-3 text-sm font-medium text-slate-200">
                No matching incidents
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Try clearing your search query or status/severity filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setStatusFilter('all')
                  setSeverityFilter('all')
                }}
                className="mt-4 rounded-lg border border-slate-700 bg-navy-950 px-3 py-1.5 text-xs text-slate-300 hover:border-teal-500/40 hover:text-teal-300"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800/80 font-mono text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3 font-medium">Incident</th>
                    <th className="px-3 py-3 font-medium">Severity</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Evidence</th>
                    <th className="px-5 py-3 text-right font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredIncidents.map((incident) => {
                    const isSelected = incident.id === selectedId
                    return (
                      <tr
                        key={incident.id}
                        onClick={() => setSelectedId(incident.id)}
                        className={[
                          'cursor-pointer transition-colors',
                          isSelected
                            ? 'bg-teal-500/10'
                            : 'hover:bg-navy-850/70',
                        ].join(' ')}
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-100">
                            {incident.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {incident.incident_type}
                          </p>
                        </td>
                        <td className="px-3 py-3.5">
                          <span
                            className={[
                              'inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase',
                              severityBadgeClass(incident.severity),
                            ].join(' ')}
                          >
                            {incident.severity}
                          </span>
                        </td>
                        <td className="px-3 py-3.5">
                          <span
                            className={[
                              'inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase',
                              statusBadgeClass(incident.status),
                            ].join(' ')}
                          >
                            {incident.status}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 font-mono text-xs text-slate-300">
                          {incident.evidence.length}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-400">
                          {formatTimestamp(incident.created_at)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Incident Details Panel */}
        <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 shadow-lg shadow-black/20 xl:col-span-5">
          <div className="border-b border-slate-800/80 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-100">
              Incident Details
            </h2>
          </div>

          {!selectedId ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <FileText className="h-8 w-8 text-slate-500" />
              <p className="mt-3 text-sm font-medium text-slate-200">
                No incident selected
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-400">
                Select an incident from the table to inspect its description,
                evidence provenance, and relationships.
              </p>
            </div>
          ) : detailLoading && !selectedDetail ? (
            <div className="space-y-4 p-5">
              <div className="h-6 w-2/3 animate-pulse rounded bg-navy-850" />
              <div className="h-24 animate-pulse rounded bg-navy-850" />
              <div className="h-20 animate-pulse rounded bg-navy-850" />
            </div>
          ) : detailError ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <AlertCircle className="h-8 w-8 text-rose-400" />
              <p className="mt-3 text-sm font-medium text-slate-200">
                Unable to load details
              </p>
              <p className="mt-1 text-xs text-slate-400">{detailError}</p>
            </div>
          ) : selectedDetail ? (
            <div className="space-y-5 p-5">
              {/* Header & Status Control */}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={[
                      'inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] uppercase',
                      severityBadgeClass(selectedDetail.severity),
                    ].join(' ')}
                  >
                    {selectedDetail.severity}
                  </span>
                  <span
                    className={[
                      'inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] uppercase',
                      statusBadgeClass(selectedDetail.status),
                    ].join(' ')}
                  >
                    {selectedDetail.status}
                  </span>
                  <span
                    className={[
                      'inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px]',
                      memoryBadgeClass(selectedDetail.memory_status),
                    ].join(' ')}
                  >
                    memory: {selectedDetail.memory_status}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-semibold text-slate-100">
                  {selectedDetail.title}
                </h3>
                <p className="mt-1 font-mono text-[11px] text-slate-500">
                  ID: {selectedDetail.id}
                </p>
              </div>

              {/* Status Update */}
              <div className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-navy-950/70 px-3.5 py-2.5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Update Status
                </span>
                <select
                  value={selectedDetail.status}
                  disabled={updatingStatus}
                  onChange={(e) =>
                    void handleStatusChange(
                      e.target.value as 'open' | 'investigating' | 'closed',
                    )
                  }
                  aria-label="Update incident status"
                  className="rounded-md border border-slate-800 bg-navy-900 px-2.5 py-1 text-xs text-slate-100 focus:border-teal-500/60 focus:outline-none disabled:opacity-50"
                >
                  <option value="open">open</option>
                  <option value="investigating">investigating</option>
                  <option value="closed">closed</option>
                </select>
              </div>

              {/* Metadata Grid */}
              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800/80 bg-navy-950/50 p-3.5 text-xs">
                <div>
                  <dt className="font-mono text-[10px] uppercase text-slate-500">
                    Type
                  </dt>
                  <dd className="mt-0.5 font-mono text-slate-200">
                    {selectedDetail.incident_type}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase text-slate-500">
                    Occurred At
                  </dt>
                  <dd className="mt-0.5 font-mono text-slate-200">
                    {formatTimestamp(selectedDetail.occurred_at)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase text-slate-500">
                    Created
                  </dt>
                  <dd className="mt-0.5 font-mono text-slate-300">
                    {formatTimestamp(selectedDetail.created_at)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase text-slate-500">
                    Updated
                  </dt>
                  <dd className="mt-0.5 font-mono text-slate-300">
                    {formatTimestamp(selectedDetail.updated_at)}
                  </dd>
                </div>
              </dl>

              {/* Description */}
              <div>
                <h4 className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Description
                </h4>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                  {selectedDetail.description}
                </p>
              </div>

              {/* Evidence */}
              <div>
                <h4 className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Evidence ({selectedDetail.evidence.length})
                </h4>
                {selectedDetail.evidence.length === 0 ? (
                  <p className="mt-2 rounded-lg border border-dashed border-slate-800 px-3.5 py-3 text-xs text-slate-500">
                    No evidence items attached to this incident.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2.5">
                    {selectedDetail.evidence.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg border border-slate-800/80 bg-navy-950/70 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-teal-300">
                            {ev.evidence_type}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {formatTimestamp(ev.created_at)}
                          </span>
                        </div>
                        <p className="mt-2 text-slate-200">{ev.description}</p>
                        {ev.source_reference && (
                          <p className="mt-1.5 font-mono text-[11px] text-slate-400">
                            Ref: {ev.source_reference}
                          </p>
                        )}
                        <p className="mt-1 truncate font-mono text-[10px] text-slate-600">
                          SHA-256: {ev.content_hash}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Relationships & Entity Note */}
              <div>
                <div className="flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5 text-teal-400" />
                  <h4 className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Incident Relationships ({relationships.length})
                  </h4>
                </div>
                {relationships.length === 0 ? (
                  <p className="mt-2 rounded-lg border border-dashed border-slate-800 px-3.5 py-3 text-xs text-slate-500">
                    No linked incident relationships found. Entity mentions
                    submitted at creation are indexed on the backend for pattern
                    matching and are not returned on{' '}
                    <code className="font-mono text-slate-400">IncidentRead</code>.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {relationships.map((rel) => (
                      <div
                        key={rel.id}
                        className="rounded-lg border border-slate-800/80 bg-navy-950/70 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-teal-300">
                            {rel.relationship_type}
                          </span>
                          <span
                            className={[
                              'rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase',
                              memoryBadgeClass(rel.verification_status),
                            ].join(' ')}
                          >
                            {rel.verification_status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-slate-300">{rel.explanation}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <CreateIncidentModal
        open={createOpen}
        token={token}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreated}
        onSessionExpired={onSessionExpired}
      />
    </div>
  )
}
