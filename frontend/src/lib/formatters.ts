export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function severityBadgeClass(severity: string): string {
  switch (severity.toLowerCase()) {
    case 'critical':
      return 'border-rose-500/35 bg-rose-500/10 text-rose-300'
    case 'high':
      return 'border-amber-500/35 bg-amber-500/10 text-amber-300'
    case 'medium':
      return 'border-teal-500/30 bg-teal-500/10 text-teal-300'
    default:
      return 'border-slate-700 bg-slate-800/70 text-slate-300'
  }
}

export function statusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'open':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-300'
    case 'investigating':
      return 'border-teal-500/30 bg-teal-500/10 text-teal-300'
    case 'closed':
      return 'border-slate-700 bg-slate-800/70 text-slate-300'
    default:
      return 'border-slate-700 bg-slate-800/70 text-slate-300'
  }
}

export function memoryBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'retained':
    case 'ready':
    case 'ok':
    case 'confirmed':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    case 'pending':
    case 'proposed':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-300'
    case 'failed':
    case 'unavailable':
    case 'rejected':
      return 'border-rose-500/30 bg-rose-500/10 text-rose-300'
    default:
      return 'border-slate-700 bg-slate-800/70 text-slate-400'
  }
}
