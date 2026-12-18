import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  FileCode2,
  FileCheck2,
  GitBranch,
  Lock,
  Play,
  Search,
  SearchCheck,
  Sparkles,
} from 'lucide-react'
import {
  ApiError,
  fetchFeedbackForInvestigation,
  fetchIncidentRelationships,
  fetchIncidents,
  fetchInvestigation,
  recallMemories,
  runInvestigation,
} from '../../lib/api'
import {
  formatTimestamp,
  memoryBadgeClass,
  severityBadgeClass,
} from '../../lib/formatters'
import type {
  FeedbackRead,
  IncidentRead,
  InvestigationRead,
  RecalledMemoryItem,
  RelationshipRead,
  ReportSupportingEvidence,
} from '../../types/api'
import { FeedbackActions } from '../investigations/FeedbackActions'

interface InvestigationsViewProps {
  token: string | null
  onOpenLogin: () => void
  onSessionExpired: () => void
}

function verificationBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
    case 'rejected':
      return 'border-rose-500/35 bg-rose-500/10 text-rose-300'
    default:
      return 'border-amber-500/30 bg-amber-500/10 text-amber-300'
  }
}

function verificationLabel(status: string): string {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return 'Human Confirmed'
    case 'rejected':
      return 'Rejected'
    default:
      return 'Unverified / Inconclusive'
  }
}

export function InvestigationsView({
  token,
  onOpenLogin,
  onSessionExpired,
}: InvestigationsViewProps) {
  const [incidents, setIncidents] = useState<IncidentRead[]>([])
  const [selectedIncidentId, setSelectedIncidentId] = useState('')
  const [lookupId, setLookupId] = useState('')

  const [investigation, setInvestigation] = useState<InvestigationRead | null>(null)
  const [relationships, setRelationships] = useState<RelationshipRead[]>([])
  const [feedbackList, setFeedbackList] = useState<FeedbackRead[]>([])

  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [recallQuery, setRecallQuery] = useState('')
  const [recallResults, setRecallResults] = useState<RecalledMemoryItem[] | null>(
    null,
  )
  const [recalling, setRecalling] = useState(false)
  const [recallError, setRecallError] = useState<string | null>(null)

  const [showRawReport, setShowRawReport] = useState(false)

  useEffect(() => {
    if (!token) {
      setIncidents([])
      setInvestigation(null)
      setRelationships([])
      setFeedbackList([])
      return
    }
    fetchIncidents(token, { offset: 0, limit: 100 })
      .then((items) => {
        setIncidents(items)
        if (items.length > 0) {
          setSelectedIncidentId((prev) => prev || items[0].id)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          onSessionExpired()
        }
      })
  }, [token, onSessionExpired])

  const loadInvestigationBundle = useCallback(
    async (inv: InvestigationRead) => {
      if (!token) return
      setInvestigation(inv)
      setLookupId(inv.id)

      const [relRes, fbRes] = await Promise.allSettled([
        fetchIncidentRelationships(token, inv.incident_id),
        fetchFeedbackForInvestigation(token, inv.id),
      ])

      setRelationships(relRes.status === 'fulfilled' ? relRes.value : [])
      setFeedbackList(fbRes.status === 'fulfilled' ? fbRes.value : [])
    },
    [token],
  )

  const handleRunInvestigation = async () => {
    if (!token || !selectedIncidentId) return
    setRunning(true)
    setError(null)
    try {
      const created = await runInvestigation(token, selectedIncidentId)
      await loadInvestigationBundle(created)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onSessionExpired()
          return
        }
        setError(err.message)
      } else {
        setError('Unable to run investigation.')
      }
    } finally {
      setRunning(false)
    }
  }

  const handleLoadById = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!token || !lookupId.trim()) return
    setLoading(true)
    setError(null)
    try {
      const loaded = await fetchInvestigation(token, lookupId.trim())
      await loadInvestigationBundle(loaded)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onSessionExpired()
          return
        }
        setError(err.message)
      } else {
        setError('Unable to load investigation.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleRecallSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!token || recallQuery.trim().length < 3) return
    setRecalling(true)
    setRecallError(null)
    try {
      const res = await recallMemories(token, recallQuery.trim())
      setRecallResults(res.memories)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onSessionExpired()
          return
        }
        setRecallError(err.message)
      } else {
        setRecallError('Hindsight memory recall failed.')
      }
    } finally {
      setRecalling(false)
    }
  }

  const handleFeedbackSubmitted = async (created: FeedbackRead) => {
    setFeedbackList((prev) => [created, ...prev])
    if (token && investigation) {
      try {
        const refreshed = await fetchInvestigation(token, investigation.id)
        await loadInvestigationBundle(refreshed)
      } catch {
        // Keep current view if refresh fails
      }
    }
  }

  const evidenceById = useMemo(() => {
    const map = new Map<string, ReportSupportingEvidence>()
    const list = investigation?.report?.supporting_evidence ?? []
    for (const item of list) {
      if (item.evidence_id) {
        map.set(item.evidence_id, item)
      }
    }
    return map
  }, [investigation])

  if (!token) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/90 bg-navy-900/90 px-6 py-16 text-center shadow-lg shadow-black/20">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-teal-500/25 bg-teal-500/10 text-teal-400">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-100">
          Sign in to open the Investigation Workspace
        </h2>
        <p className="mt-1 max-w-md text-xs text-slate-400">
          Running investigations, recalling Hindsight memories, and submitting
          human verification feedback require an authenticated session.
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

  const report = investigation?.report
  const historicalMemories = report?.historical_memories ?? []
  const reportRelatedIncidents = report?.related_incidents ?? []
  const supportingEvidence = report?.supporting_evidence ?? []
  const missingInfo = report?.missing_information ?? []
  const verificationSteps = report?.recommended_verification_steps ?? []

  return (
    <div className="space-y-6">
      {/* Control Bar: Run on Incident OR Load by Investigation UUID */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800/90 bg-navy-900/90 p-4 shadow-lg shadow-black/20 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="run-incident-select"
            className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
          >
            Run New Investigation on Incident
          </label>
          <div className="flex items-center gap-2">
            <select
              id="run-incident-select"
              value={selectedIncidentId}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              disabled={incidents.length === 0}
              className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500/60 focus:outline-none disabled:opacity-50"
            >
              {incidents.length === 0 ? (
                <option value="">No incidents available</option>
              ) : (
                incidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.title} ({inc.severity})
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              disabled={!selectedIncidentId || running}
              onClick={() => void handleRunInvestigation()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/15 px-3.5 py-2 text-xs font-medium text-teal-300 transition-colors hover:bg-teal-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? 'Running...' : 'Run Investigation'}
            </button>
          </div>
        </div>

        <form onSubmit={handleLoadById} className="space-y-1.5">
          <label
            htmlFor="load-investigation-id"
            className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
          >
            Load Investigation by ID (UUID)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="load-investigation-id"
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="Paste investigation UUID..."
              className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!lookupId.trim() || loading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-navy-950 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-teal-500/40 hover:text-teal-300 disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              {loading ? 'Loading...' : 'Load'}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!investigation ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-navy-900/50 px-6 py-16 text-center">
          <SearchCheck className="h-9 w-9 text-slate-500" />
          <h2 className="mt-3 text-base font-semibold text-slate-200">
            No investigation loaded
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Select an incident above and click{' '}
            <span className="text-teal-300">Run Investigation</span>, or paste an
            existing investigation UUID to inspect findings, recalled Hindsight
            memories, relationships, and feedback.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Investigation Summary & Status */}
          <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 p-6 shadow-lg shadow-black/20">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={[
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] uppercase',
                      investigation.status === 'completed'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-amber-500/30 bg-amber-500/10 text-amber-300',
                    ].join(' ')}
                  >
                    {investigation.status}
                  </span>
                  <span
                    className={[
                      'inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] uppercase',
                      severityBadgeClass(investigation.risk_level),
                    ].join(' ')}
                  >
                    risk: {investigation.risk_level}
                  </span>
                  <span className="inline-flex rounded-full border border-slate-700 bg-navy-950 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                    confidence: {investigation.confidence}
                  </span>
                  <span
                    className={[
                      'inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px]',
                      investigation.memory_used
                        ? 'border-teal-500/30 bg-teal-500/10 text-teal-300'
                        : 'border-slate-700 bg-navy-950 text-slate-400',
                    ].join(' ')}
                  >
                    {investigation.memory_used
                      ? 'Hindsight Memory Used'
                      : 'No Prior Memory Used'}
                  </span>
                </div>

                <h2 className="text-base font-semibold text-slate-100">
                  Investigation Summary
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  {investigation.summary}
                </p>
              </div>

              <div className="shrink-0 space-y-1 rounded-lg border border-slate-800/80 bg-navy-950/70 px-3.5 py-2.5 font-mono text-[11px] text-slate-400">
                <p>Inv: {investigation.id}</p>
                <p>Inc: {investigation.incident_id}</p>
                <p>Created: {formatTimestamp(investigation.created_at)}</p>
              </div>
            </div>

            {report?.degraded_reason && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p className="font-medium">Degraded Investigation Mode</p>
                  <p className="mt-0.5 text-amber-300/90">
                    {report.degraded_reason}
                  </p>
                </div>
              </div>
            )}

            {report?.risk_assessment?.calibration_note && (
              <p className="mt-3 font-mono text-[11px] text-slate-500">
                Note: {report.risk_assessment.calibration_note}
              </p>
            )}
          </div>

          {/* Main 2-column Workspace */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Left 7 cols: Findings (with Evidence Refs & Human Feedback) + Report */}
            <div className="space-y-6 xl:col-span-7">
              {/* Findings with Evidence References & Feedback */}
              <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Findings &amp; Evidence Provenance
                    </h3>
                    <p className="text-xs text-slate-400">
                      Observed evidence-backed findings vs. AI-generated hypotheses
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-400">
                    {investigation.findings.length} findings
                  </span>
                </div>

                {investigation.findings.length === 0 ? (
                  <div className="px-5 py-10 text-center text-xs text-slate-400">
                    No structured findings were recorded for this investigation.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/70">
                    {investigation.findings.map((finding) => {
                      const isHypothesis =
                        finding.classification.toLowerCase() === 'hypothesis'
                      return (
                        <div key={finding.id} className="space-y-3 p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              {isHypothesis ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-purple-500/35 bg-purple-500/10 px-2.5 py-0.5 font-mono text-[11px] text-purple-300">
                                  <Sparkles className="h-3 w-3" />
                                  AI-Generated Hypothesis
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/35 bg-teal-500/10 px-2.5 py-0.5 font-mono text-[11px] text-teal-300">
                                  <FileCheck2 className="h-3 w-3" />
                                  Observation ({finding.classification})
                                </span>
                              )}

                              <span
                                className={[
                                  'inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px]',
                                  verificationBadgeClass(
                                    finding.verification_status,
                                  ),
                                ].join(' ')}
                              >
                                {verificationLabel(finding.verification_status)}
                              </span>
                            </div>

                            <span className="font-mono text-[11px] text-slate-400">
                              confidence: {finding.confidence}
                            </span>
                          </div>

                          <p className="text-sm leading-relaxed text-slate-200">
                            {finding.finding}
                          </p>

                          {/* Evidence References */}
                          {finding.evidence_ids.length > 0 ? (
                            <div className="space-y-1.5 rounded-lg border border-slate-800/80 bg-navy-950/60 p-3">
                              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                                Cited Supporting Evidence ({finding.evidence_ids.length})
                              </p>
                              {finding.evidence_ids.map((evId) => {
                                const ev = evidenceById.get(evId)
                                return (
                                  <div
                                    key={evId}
                                    className="rounded border border-slate-800/70 bg-navy-900/80 px-2.5 py-1.5 text-xs"
                                  >
                                    {ev ? (
                                      <>
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-mono text-[10px] uppercase text-teal-300">
                                            {ev.evidence_type}
                                          </span>
                                          {ev.source_reference && (
                                            <span className="font-mono text-[10px] text-slate-500">
                                              {ev.source_reference}
                                            </span>
                                          )}
                                        </div>
                                        <p className="mt-1 text-slate-300">
                                          {ev.description}
                                        </p>
                                      </>
                                    ) : (
                                      <span className="font-mono text-[11px] text-slate-400">
                                        Evidence ID: {evId}
                                      </span>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          ) : (
                            <p className="font-mono text-[11px] text-slate-500">
                              No direct evidence IDs cited.
                            </p>
                          )}

                          {/* Human Feedback Controls */}
                          <div className="pt-1">
                            <FeedbackActions
                              token={token}
                              investigationId={investigation.id}
                              findingId={finding.id}
                              onSubmitted={handleFeedbackSubmitted}
                              onSessionExpired={onSessionExpired}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Investigation Report */}
              <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Investigation Report
                    </h3>
                    <p className="text-xs text-slate-400">
                      Hindsight reflection, verified evidence, and recommended checks
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRawReport((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-navy-950 px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-teal-500/40 hover:text-teal-300"
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    {showRawReport ? 'Structured View' : 'Raw JSON'}
                  </button>
                </div>

                {showRawReport ? (
                  <pre className="max-h-96 overflow-auto bg-navy-950/80 p-5 font-mono text-xs text-slate-300">
                    {JSON.stringify(investigation.report, null, 2)}
                  </pre>
                ) : (
                  <div className="space-y-5 p-5 text-xs">
                    {/* Hindsight Reflection */}
                    <div>
                      <h4 className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                        Hindsight Reflection
                      </h4>
                      {report?.hindsight_reflection ? (
                        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                          {report.hindsight_reflection}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-slate-500">
                          No Hindsight reflection text available for this run.
                        </p>
                      )}
                    </div>

                    {/* Supporting Evidence */}
                    <div>
                      <h4 className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                        Verified Supporting Evidence ({supportingEvidence.length})
                      </h4>
                      {supportingEvidence.length === 0 ? (
                        <p className="mt-1.5 text-slate-500">
                          No supporting evidence attached to this incident.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {supportingEvidence.map((ev) => (
                            <li
                              key={ev.evidence_id}
                              className="rounded-lg border border-slate-800/80 bg-navy-950/60 p-3"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[10px] uppercase text-teal-300">
                                  {ev.evidence_type}
                                </span>
                                {ev.source_reference && (
                                  <span className="font-mono text-[10px] text-slate-500">
                                    {ev.source_reference}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-slate-300">{ev.description}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Missing Information & Recommended Steps */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-lg border border-slate-800/80 bg-navy-950/60 p-3.5">
                        <h4 className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                          Missing Information
                        </h4>
                        {missingInfo.length === 0 ? (
                          <p className="mt-2 text-slate-500">None noted.</p>
                        ) : (
                          <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
                            {missingInfo.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="rounded-lg border border-slate-800/80 bg-navy-950/60 p-3.5">
                        <h4 className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                          Recommended Verification
                        </h4>
                        {verificationSteps.length === 0 ? (
                          <p className="mt-2 text-slate-500">None noted.</p>
                        ) : (
                          <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
                            {verificationSteps.map((step, idx) => (
                              <li key={idx}>{step}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 cols: Hindsight Memories, Relationships, Feedback History */}
            <div className="space-y-6 xl:col-span-5">
              {/* Historical Memories Recalled by Hindsight */}
              <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Hindsight Historical Memories
                    </h3>
                    <p className="text-xs text-slate-400">
                      Recalled context &amp; live bank query
                    </p>
                  </div>
                  <BrainCircuit className="h-4 w-4 text-teal-400" />
                </div>

                <div className="space-y-4 p-5">
                  <form onSubmit={handleRecallSubmit} className="flex gap-2">
                    <input
                      type="text"
                      minLength={3}
                      maxLength={1000}
                      value={recallQuery}
                      onChange={(e) => setRecallQuery(e.target.value)}
                      placeholder="Query Hindsight bank (min 3 chars)..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-navy-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={recalling || recallQuery.trim().length < 3}
                      className="rounded-lg border border-teal-500/35 bg-teal-500/15 px-3 py-1.5 text-xs font-medium text-teal-300 hover:bg-teal-500/25 disabled:opacity-50"
                    >
                      {recalling ? 'Recalling...' : 'Recall'}
                    </button>
                  </form>

                  {recallError && (
                    <p className="text-xs text-rose-300">{recallError}</p>
                  )}

                  {recallResults !== null && (
                    <div className="space-y-2">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-teal-400">
                        Live Recall Results ({recallResults.length})
                      </p>
                      {recallResults.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No memories matched that query.
                        </p>
                      ) : (
                        recallResults.map((mem, idx) => (
                          <div
                            key={mem.memory_id ?? idx}
                            className="rounded-lg border border-teal-500/20 bg-navy-950/70 p-3 text-xs"
                          >
                            <p className="text-slate-200">{mem.text}</p>
                            {mem.document_id && (
                              <p className="mt-1 font-mono text-[10px] text-slate-500">
                                doc: {mem.document_id}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      Recalled During Investigation ({historicalMemories.length})
                    </p>
                    {historicalMemories.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-800 px-3 py-3 text-xs text-slate-500">
                        No prior Hindsight memories were recalled for this
                        investigation.
                      </p>
                    ) : (
                      historicalMemories.map((mem, idx) => (
                        <div
                          key={mem.memory_id ?? idx}
                          className="rounded-lg border border-slate-800/80 bg-navy-950/70 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase text-teal-300">
                              {mem.type ?? 'memory'}
                            </span>
                            {typeof mem.metadata?.verification_status === 'string' && (
                              <span
                                className={[
                                  'rounded-full border px-2 py-0.5 font-mono text-[10px]',
                                  memoryBadgeClass(mem.metadata.verification_status),
                                ].join(' ')}
                              >
                                {mem.metadata.verification_status}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-slate-200">{mem.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Related Incidents & Entity Relationships */}
              <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Related Incidents &amp; Relationships
                    </h3>
                    <p className="text-xs text-slate-400">
                      Entity-matched candidates &amp; persisted links
                    </p>
                  </div>
                  <GitBranch className="h-4 w-4 text-teal-400" />
                </div>

                <div className="space-y-3 p-5">
                  {relationships.length === 0 &&
                  reportRelatedIncidents.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-800 px-3 py-4 text-center text-xs text-slate-500">
                      No related incidents or entity relationships found.
                    </p>
                  ) : (
                    <>
                      {relationships.map((rel) => (
                        <div
                          key={rel.id}
                          className="space-y-2.5 rounded-lg border border-slate-800/80 bg-navy-950/70 p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-teal-300">
                              {rel.relationship_type}
                            </span>
                            <span
                              className={[
                                'rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase',
                                verificationBadgeClass(rel.verification_status),
                              ].join(' ')}
                            >
                              {verificationLabel(rel.verification_status)}
                            </span>
                          </div>
                          <p className="text-slate-300">{rel.explanation}</p>
                          <FeedbackActions
                            token={token}
                            investigationId={investigation.id}
                            relationshipId={rel.id}
                            onSubmitted={handleFeedbackSubmitted}
                            onSessionExpired={onSessionExpired}
                          />
                        </div>
                      ))}

                      {reportRelatedIncidents.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                            Pattern-Matched Candidates ({reportRelatedIncidents.length})
                          </p>
                          {reportRelatedIncidents.map((cand, idx) => (
                            <div
                              key={cand.incident_id ?? idx}
                              className="rounded-lg border border-slate-800/80 bg-navy-950/50 p-3 text-xs"
                            >
                              <p className="font-medium text-slate-200">
                                {cand.title ?? cand.incident_id ?? 'Related Incident'}
                              </p>
                              {cand.explanation && (
                                <p className="mt-1 text-slate-400">
                                  {cand.explanation}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Human Feedback Audit Log */}
              <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Feedback History
                    </h3>
                    <p className="text-xs text-slate-400">
                      Recorded analyst decisions &amp; Hindsight retention
                    </p>
                  </div>
                  <CheckCircle2 className="h-4 w-4 text-slate-500" />
                </div>

                <div className="p-5">
                  {feedbackList.length === 0 ? (
                    <p className="text-center text-xs text-slate-500">
                      No human feedback submitted for this investigation yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {feedbackList.map((fb) => (
                        <div
                          key={fb.id}
                          className="rounded-lg border border-slate-800/80 bg-navy-950/70 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] uppercase text-slate-200">
                              {fb.decision}
                            </span>
                            <span
                              className={[
                                'rounded-full border px-2 py-0.5 font-mono text-[10px]',
                                memoryBadgeClass(fb.memory_status),
                              ].join(' ')}
                            >
                              memory: {fb.memory_status}
                            </span>
                          </div>
                          {fb.correction && (
                            <p className="mt-1.5 text-slate-300">{fb.correction}</p>
                          )}
                          <p className="mt-1 font-mono text-[10px] text-slate-500">
                            {formatTimestamp(fb.created_at)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
