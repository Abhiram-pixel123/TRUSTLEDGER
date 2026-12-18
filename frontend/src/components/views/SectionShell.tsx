import type { NavItem } from '../../types/navigation'

interface SectionShellProps {
  section: NavItem
}

export function SectionShell({ section }: SectionShellProps) {
  const Icon = section.icon

  return (
    <section aria-labelledby={`section-heading-${section.id}`} className="space-y-6">
      {/* Section summary banner */}
      <div className="rounded-xl border border-slate-800/90 bg-navy-900/90 p-6 shadow-lg shadow-black/20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-teal-500/30 bg-teal-500/10 text-teal-400">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h2
                id={`section-heading-${section.id}`}
                className="text-lg font-semibold text-slate-100"
              >
                {section.label}
              </h2>
              <p className="mt-1 text-sm text-slate-400">{section.description}</p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 font-mono text-xs text-teal-300">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
            Module Ready
          </span>
        </div>
      </div>

      {/* Empty dashboard layout grid ready for live API modules */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-dashed border-slate-800 bg-navy-900/50 p-6 lg:col-span-2">
          <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
            Primary Workspace
          </p>
          <p className="mt-2 text-sm text-slate-400">
            No data loaded. Connect this panel to the TrustLedger FastAPI backend to
            display live {section.label.toLowerCase()} records.
          </p>
        </div>

        <div className="rounded-xl border border-dashed border-slate-800 bg-navy-900/50 p-6">
          <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
            Context &amp; Controls
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Filters, provenance status, and actions for {section.label.toLowerCase()} will
            appear here.
          </p>
        </div>
      </div>
    </section>
  )
}
