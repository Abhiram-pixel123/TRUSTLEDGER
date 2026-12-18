import { useState } from 'react'
import { Check, HelpCircle, X } from 'lucide-react'
import { ApiError, submitFeedback } from '../../lib/api'
import type { FeedbackDecision, FeedbackRead } from '../../types/api'

interface FeedbackActionsProps {
  token: string
  investigationId: string
  findingId?: string
  relationshipId?: string
  onSubmitted: (feedback: FeedbackRead) => void
  onSessionExpired: () => void
}

export function FeedbackActions({
  token,
  investigationId,
  findingId,
  relationshipId,
  onSubmitted,
  onSessionExpired,
}: FeedbackActionsProps) {
  const [submitting, setSubmitting] = useState<FeedbackDecision | null>(null)
  const [showCorrectBox, setShowCorrectBox] = useState(false)
  const [correctionText, setCorrectionText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const sendDecision = async (
    decision: FeedbackDecision,
    correction?: string,
  ) => {
    setError(null)
    setSubmitting(decision)
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `fb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

      const created = await submitFeedback(token, {
        investigation_id: investigationId,
        finding_id: findingId ?? null,
        relationship_id: relationshipId ?? null,
        decision,
        correction: decision === 'correct' ? correction?.trim() : null,
        idempotency_key: idempotencyKey,
      })
      setShowCorrectBox(false)
      setCorrectionText('')
      onSubmitted(created)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onSessionExpired()
          return
        }
        setError(err.message)
      } else {
        setError('Unable to submit feedback.')
      }
    } finally {
      setSubmitting(null)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={submitting !== null}
          onClick={() => void sendDecision('confirm')}
          className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
        >
          <Check className="h-3 w-3" />
          {submitting === 'confirm' ? 'Confirming...' : 'Confirm'}
        </button>

        <button
          type="button"
          disabled={submitting !== null}
          onClick={() => void sendDecision('reject')}
          className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
        >
          <X className="h-3 w-3" />
          {submitting === 'reject' ? 'Rejecting...' : 'Reject'}
        </button>

        <button
          type="button"
          disabled={submitting !== null}
          onClick={() => setShowCorrectBox((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 transition-colors hover:bg-amber-500/20 disabled:opacity-50"
        >
          <HelpCircle className="h-3 w-3" />
          Inconclusive / Correct
        </button>
      </div>

      {showCorrectBox && (
        <div className="space-y-2 rounded-lg border border-slate-800 bg-navy-950/80 p-3">
          <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Correction / Inconclusive Rationale (required by API)
          </label>
          <textarea
            rows={2}
            maxLength={4000}
            value={correctionText}
            onChange={(e) => setCorrectionText(e.target.value)}
            placeholder="Explain why this finding is inconclusive or provide the corrected interpretation..."
            className="w-full rounded-md border border-slate-800 bg-navy-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-teal-500/60 focus:outline-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCorrectBox(false)
                setCorrectionText('')
              }}
              className="rounded-md border border-slate-800 px-2.5 py-1 text-[11px] text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting !== null || correctionText.trim().length === 0}
              onClick={() => void sendDecision('correct', correctionText)}
              className="rounded-md border border-teal-500/40 bg-teal-500/15 px-2.5 py-1 text-[11px] font-medium text-teal-300 hover:bg-teal-500/25 disabled:opacity-50"
            >
              {submitting === 'correct' ? 'Submitting...' : 'Submit Correction'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
    </div>
  )
}
