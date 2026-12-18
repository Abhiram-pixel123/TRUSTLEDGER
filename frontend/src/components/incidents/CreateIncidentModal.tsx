import { useState, type FormEvent } from 'react'
import { Plus, ShieldPlus, Trash2, X } from 'lucide-react'
import { ApiError, createIncident } from '../../lib/api'
import type {
  EntityInput,
  EntityType,
  EvidenceInput,
  EvidenceType,
  IncidentCreate,
  IncidentRead,
} from '../../types/api'

interface CreateIncidentModalProps {
  open: boolean
  token: string
  onClose: () => void
  onCreated: (incident: IncidentRead) => void
  onSessionExpired: () => void
}

const SEVERITY_OPTIONS: Array<'low' | 'medium' | 'high' | 'critical'> = [
  'low',
  'medium',
  'high',
  'critical',
]

const EVIDENCE_TYPES: EvidenceType[] = [
  'email',
  'invoice',
  'payment_record',
  'note',
  'other',
]

const ENTITY_TYPES: EntityType[] = [
  'vendor',
  'email',
  'invoice_id',
  'vendor_id',
  'domain',
]

export function CreateIncidentModal({
  open,
  token,
  onClose,
  onCreated,
  onSessionExpired,
}: CreateIncidentModalProps) {
  const [title, setTitle] = useState('')
  const [incidentType, setIncidentType] = useState('vendor_payment_fraud')
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high' | 'critical'>('medium')
  const [occurredAt, setOccurredAt] = useState('')
  const [description, setDescription] = useState('')
  const [evidence, setEvidence] = useState<EvidenceInput[]>([])
  const [entities, setEntities] = useState<EntityInput[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const resetForm = () => {
    setTitle('')
    setIncidentType('vendor_payment_fraud')
    setSeverity('medium')
    setOccurredAt('')
    setDescription('')
    setEvidence([])
    setEntities([])
    setError(null)
  }

  const handleClose = () => {
    if (submitting) return
    onClose()
  }

  const addEvidenceRow = () => {
    if (evidence.length >= 50) return
    setEvidence((prev) => [
      ...prev,
      { evidence_type: 'email', description: '', source_reference: '' },
    ])
  }

  const updateEvidenceRow = (
    index: number,
    patch: Partial<EvidenceInput>,
  ) => {
    setEvidence((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    )
  }

  const removeEvidenceRow = (index: number) => {
    setEvidence((prev) => prev.filter((_, idx) => idx !== index))
  }

  const addEntityRow = () => {
    if (entities.length >= 100) return
    setEntities((prev) => [...prev, { entity_type: 'vendor', value: '' }])
  }

  const updateEntityRow = (index: number, patch: Partial<EntityInput>) => {
    setEntities((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    )
  }

  const removeEntityRow = (index: number) => {
    setEntities((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    const payload: IncidentCreate = {
      title: title.trim(),
      description: description.trim(),
      incident_type: incidentType.trim() || 'vendor_payment_fraud',
      severity,
      occurred_at: occurredAt ? new Date(occurredAt).toISOString() : null,
      evidence: evidence
        .filter((item) => item.description.trim().length > 0)
        .map((item) => ({
          evidence_type: item.evidence_type,
          description: item.description.trim(),
          source_reference: item.source_reference?.trim() || null,
        })),
      entities: entities
        .filter((item) => item.value.trim().length > 0)
        .map((item) => ({
          entity_type: item.entity_type,
          value: item.value.trim(),
        })),
    }

    try {
      const created = await createIncident(token, payload)
      resetForm()
      onCreated(created)
      onClose()
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onSessionExpired()
          return
        }
        setError(err.message)
      } else {
        setError('Unable to create incident. Check backend connectivity.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-incident-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="fixed inset-0 bg-navy-950/80 backdrop-blur-xs"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-800 bg-navy-900 shadow-2xl shadow-black/60">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-teal-500/30 bg-teal-500/10 text-teal-400">
              <ShieldPlus className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="create-incident-title"
                className="text-base font-semibold text-slate-100"
              >
                Create Incident
              </h2>
              <p className="text-xs text-slate-400">
                Submit a new incident with optional evidence and entity mentions
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close create incident modal"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-navy-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div>
            <label
              htmlFor="inc-title"
              className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
            >
              Title *
            </label>
            <input
              id="inc-title"
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Suspicious vendor bank change request"
              className="mt-1.5 w-full rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="inc-type"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
              >
                Incident Type *
              </label>
              <input
                id="inc-type"
                type="text"
                required
                maxLength={64}
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-teal-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="inc-severity"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
              >
                Severity *
              </label>
              <select
                id="inc-severity"
                value={severity}
                onChange={(e) =>
                  setSeverity(
                    e.target.value as 'low' | 'medium' | 'high' | 'critical',
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 text-sm text-slate-100 focus:border-teal-500/60 focus:outline-none"
              >
                {SEVERITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt.charAt(0).toUpperCase() + opt.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="inc-occurred"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
              >
                Occurred At
              </label>
              <input
                id="inc-occurred"
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500/60 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="inc-description"
              className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
            >
              Description *
            </label>
            <textarea
              id="inc-description"
              required
              rows={4}
              maxLength={20000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe observed facts, timeline, and affected accounts or invoices..."
              className="mt-1.5 w-full rounded-lg border border-slate-800 bg-navy-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
            />
          </div>

          {/* Evidence list */}
          <div className="space-y-3 rounded-lg border border-slate-800/80 bg-navy-950/60 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
                  Evidence ({evidence.length})
                </p>
                <p className="text-xs text-slate-500">
                  Attach source-referenced emails, invoices, or payment records
                </p>
              </div>
              <button
                type="button"
                onClick={addEvidenceRow}
                className="inline-flex items-center gap-1 rounded-md border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 text-xs font-medium text-teal-300 hover:bg-teal-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Evidence
              </button>
            </div>

            {evidence.map((item, index) => (
              <div
                key={index}
                className="space-y-2 rounded-lg border border-slate-800 bg-navy-900 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={item.evidence_type}
                    onChange={(e) =>
                      updateEvidenceRow(index, {
                        evidence_type: e.target.value as EvidenceType,
                      })
                    }
                    className="rounded-md border border-slate-800 bg-navy-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-teal-500/60 focus:outline-none"
                  >
                    {EVIDENCE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    maxLength={1000}
                    value={item.source_reference ?? ''}
                    onChange={(e) =>
                      updateEvidenceRow(index, {
                        source_reference: e.target.value,
                      })
                    }
                    placeholder="Source reference (e.g. msg-id, INV-1042)"
                    className="flex-1 rounded-md border border-slate-800 bg-navy-950 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => removeEvidenceRow(index)}
                    aria-label={`Remove evidence ${index + 1}`}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-navy-800 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <textarea
                  rows={2}
                  required
                  maxLength={10000}
                  value={item.description}
                  onChange={(e) =>
                    updateEvidenceRow(index, { description: e.target.value })
                  }
                  placeholder="Evidence excerpt or observation..."
                  className="w-full rounded-md border border-slate-800 bg-navy-950 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
                />
              </div>
            ))}
          </div>

          {/* Entities list */}
          <div className="space-y-3 rounded-lg border border-slate-800/80 bg-navy-950/60 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
                  Entities ({entities.length})
                </p>
                <p className="text-xs text-slate-500">
                  Explicit vendor, email, invoice ID, or domain mentions
                </p>
              </div>
              <button
                type="button"
                onClick={addEntityRow}
                className="inline-flex items-center gap-1 rounded-md border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 text-xs font-medium text-teal-300 hover:bg-teal-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Entity
              </button>
            </div>

            {entities.map((entity, index) => (
              <div key={index} className="flex items-center gap-2">
                <select
                  value={entity.entity_type}
                  onChange={(e) =>
                    updateEntityRow(index, {
                      entity_type: e.target.value as EntityType,
                    })
                  }
                  className="rounded-md border border-slate-800 bg-navy-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-teal-500/60 focus:outline-none"
                >
                  {ENTITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  required
                  maxLength={320}
                  value={entity.value}
                  onChange={(e) =>
                    updateEntityRow(index, { value: e.target.value })
                  }
                  placeholder="Entity value (e.g. billing@vendor.com)"
                  className="flex-1 rounded-md border border-slate-800 bg-navy-900 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => removeEntityRow(index)}
                  aria-label={`Remove entity ${index + 1}`}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-navy-800 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="rounded-lg border border-slate-800 bg-navy-950 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-navy-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg border border-teal-500/40 bg-teal-500/15 px-4 py-2 text-xs font-medium text-teal-300 transition-colors hover:bg-teal-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShieldPlus className="h-4 w-4" />
              {submitting ? 'Creating...' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
