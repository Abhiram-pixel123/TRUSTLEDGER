import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  LayoutDashboard,
  Network,
  SearchCheck,
  ShieldAlert,
} from 'lucide-react'

export type NavSectionId =
  | 'overview'
  | 'incidents'
  | 'investigations'
  | 'memory-constellation'
  | 'memory-activity'

export interface NavItem {
  id: NavSectionId
  label: string
  description: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Tenant posture, active triage queue, and system readiness.',
    icon: LayoutDashboard,
  },
  {
    id: 'incidents',
    label: 'Incidents',
    description: 'Vendor-payment fraud and BEC incident intake and evidence.',
    icon: ShieldAlert,
  },
  {
    id: 'investigations',
    label: 'Investigations',
    description: 'Evidence-grounded analysis, findings, and analyst feedback.',
    icon: SearchCheck,
  },
  {
    id: 'memory-constellation',
    label: 'Memory Constellation',
    description: 'Organization-isolated Hindsight memory graph and entity links.',
    icon: Network,
  },
  {
    id: 'memory-activity',
    label: 'Memory Activity',
    description: 'Hindsight retain, recall, and reflect execution log.',
    icon: Activity,
  },
]
