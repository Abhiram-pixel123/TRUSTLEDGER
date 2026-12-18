import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { Building2, FileText, Globe, Hash, Mail, ShieldAlert } from 'lucide-react'
import type { EntityNodeData, IncidentNodeData } from '../../lib/constellationGraph'
import { severityBadgeClass } from '../../lib/formatters'

function EntityIcon({ type }: { type: string }) {
  switch (type.toLowerCase()) {
    case 'email':
      return <Mail className="h-3.5 w-3.5 text-indigo-300" />
    case 'domain':
      return <Globe className="h-3.5 w-3.5 text-indigo-300" />
    case 'invoice_id':
    case 'vendor_id':
      return <Hash className="h-3.5 w-3.5 text-indigo-300" />
    default:
      return <Building2 className="h-3.5 w-3.5 text-indigo-300" />
  }
}

export function IncidentGraphNode({
  data,
  selected,
}: NodeProps<Node<IncidentNodeData>>) {
  const highlighted = Boolean(selected || data.isHighlighted)
  return (
    <div
      className={[
        'w-56 rounded-xl border bg-[#0b0b0f]/95 p-3.5 shadow-2xl backdrop-blur-md transition-all duration-300',
        highlighted
          ? 'scale-105 border-cyan-400 shadow-[0_0_28px_rgba(34,211,238,0.35)]'
          : data.isDimmed
            ? 'border-white/10 opacity-45'
            : 'border-white/20 hover:border-indigo-400/70',
      ].join(' ')}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-black !bg-indigo-400"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-indigo-400/35 bg-indigo-500/15 text-indigo-300">
          <ShieldAlert className="h-3.5 w-3.5" />
        </div>
        <span
          className={[
            'rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase',
            severityBadgeClass(data.severity),
          ].join(' ')}
        >
          {data.severity}
        </span>
      </div>

      <p className="mt-2.5 line-clamp-2 text-xs font-semibold text-white">
        {data.title}
      </p>

      <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-neutral-400">
        <span className="truncate">{data.status}</span>
        <span className="inline-flex items-center gap-1 text-neutral-500">
          <FileText className="h-3 w-3" />
          {data.evidenceCount}
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-black !bg-indigo-400"
      />
    </div>
  )
}

export function EntityGraphNode({
  data,
  selected,
}: NodeProps<Node<EntityNodeData>>) {
  const highlighted = Boolean(selected || data.isHighlighted)
  return (
    <div
      className={[
        'min-w-[160px] max-w-[220px] rounded-full border bg-black/95 px-3.5 py-2 shadow-xl backdrop-blur-md transition-all duration-300',
        highlighted
          ? 'scale-105 border-purple-400 shadow-[0_0_24px_rgba(168,85,247,0.4)]'
          : data.isDimmed
            ? 'border-white/10 opacity-45'
            : 'border-indigo-400/40 hover:border-white/70',
      ].join(' ')}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-1.5 !w-1.5 !border-black !bg-neutral-400"
      />
      <div className="flex items-center gap-2">
        <EntityIcon type={data.entityType} />
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-wider text-indigo-300">
            {data.entityType}
          </p>
          <p className="truncate text-xs font-medium text-white">
            {data.entityValue}
          </p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-1.5 !w-1.5 !border-black !bg-neutral-400"
      />
    </div>
  )
}
