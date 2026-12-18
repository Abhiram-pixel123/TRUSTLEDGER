import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  BrainCircuit,
  CheckCircle2,
  Database,
  FileCheck2,
  GitBranch,
  Lock,
  Shield,
  type LucideIcon,
} from 'lucide-react'
import { WorkflowStageIllustration } from './CyberIllustrations'

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const

interface WorkflowStage {
  step: string
  code: 'RETAIN' | 'RECALL' | 'REFLECT' | 'FEEDBACK'
  title: string
  description: string
  icon: LucideIcon
  innerCards: Array<{ label: string; detail: string }>
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    step: '01 — RETAIN',
    code: 'RETAIN',
    title: 'Evidence & Incident Intake',
    description:
      'Every incident, SHA-256 hashed evidence artifact, and extracted entity is queued in PostgreSQL and retained into the organization’s isolated Hindsight memory bank.',
    icon: Database,
    innerCards: [
      { label: 'PGSQL', detail: 'Incident + Evidence' },
      { label: 'SHA-256', detail: 'Content Hash' },
      { label: 'BANK', detail: 'Hindsight Retain' },
    ],
  },
  {
    step: '02 — RECALL',
    code: 'RECALL',
    title: 'Historical Context Retrieval',
    description:
      'When an investigation runs, TrustLedger queries Hindsight for prior vendor-payment fraud or BEC incidents, returning traceable memories with document provenance.',
    icon: BrainCircuit,
    innerCards: [
      { label: 'QUERY', detail: 'Prior BEC Cases' },
      { label: 'DOC ID', detail: 'Source Trace' },
      { label: 'MATCH', detail: 'Entity Overlap' },
    ],
  },
  {
    step: '03 — REFLECT',
    code: 'REFLECT',
    title: 'Structured Grounded Synthesis',
    description:
      'Hindsight synthesizes observations, AI hypotheses, missing information, and verification steps—strictly rejecting any citation outside the incident’s evidence.',
    icon: FileCheck2,
    innerCards: [
      { label: 'OBS', detail: 'Evidence Cited' },
      { label: 'HYP', detail: 'AI Unverified' },
      { label: 'GAPS', detail: 'Next Checks' },
    ],
  },
  {
    step: '04 — HUMAN FEEDBACK',
    code: 'FEEDBACK',
    title: 'Verified Institutional Learning',
    description:
      'Analysts confirm, reject, or correct findings and relationships. Every decision is audit-logged and retained so future investigations learn from verified truth.',
    icon: CheckCircle2,
    innerCards: [
      { label: 'CONFIRM', detail: 'Verified Fact' },
      { label: 'REJECT', detail: 'False Signal' },
      { label: 'AUDIT', detail: 'Retained Truth' },
    ],
  },
]

const CAPABILITIES = [
  {
    title: 'STRICT TENANT & BANK ISOLATION',
    description:
      'Every organization operates inside its own JWT-enforced database scope and dedicated Hindsight memory bank (trustledger_org_*).',
    icon: Lock,
  },
  {
    title: 'VERIFIED FACTS VS. AI HYPOTHESES',
    description:
      'Reports and findings explicitly separate source-reported observations and human-confirmed facts from unverified AI hypotheses.',
    icon: Shield,
  },
  {
    title: 'MEMORY CONSTELLATION GRAPH',
    description:
      'Explore actual incidents, shared entities (vendors, emails, domains, invoice IDs), and verified vs. unverified relationships interactively.',
    icon: GitBranch,
  },
]

function WorkflowFolderCard({
  stage,
  reduceMotion,
}: {
  stage: WorkflowStage
  reduceMotion: boolean | null
}) {
  const [isActive, setIsActive] = useState(false)
  const Icon = stage.icon

  const fanPositions = [
    { x: -64, rotate: -9 },
    { x: 0, rotate: 0 },
    { x: 64, rotate: 9 },
  ]

  return (
    <div
      role="button"
      tabIndex={0}
      onMouseEnter={() => setIsActive(true)}
      onMouseLeave={() => setIsActive(false)}
      onFocus={() => setIsActive(true)}
      onBlur={() => setIsActive(false)}
      onClick={() => setIsActive((prev) => !prev)}
      aria-expanded={isActive}
      className="group relative mx-auto w-full max-w-[300px] cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
      style={{ perspective: '1200px', zIndex: isActive ? 30 : 1 }}
    >
      {/* Back 3D Folder Panel (ZIP 2 reference) */}
      <motion.div
        className="relative z-0 h-[250px] rounded-2xl border border-white/10"
        animate={{
          rotateX: reduceMotion ? 0 : isActive ? 14 : 0,
          backgroundColor: isActive ? '#181826' : '#12121a',
        }}
        transition={{
          rotateX: { type: 'spring', stiffness: 200, damping: 25, mass: 0.8 },
          backgroundColor: { duration: 0.3, ease: EASE_OUT_EXPO },
        }}
        style={{
          transformStyle: 'preserve-3d',
          transformOrigin: 'center bottom',
        }}
      >
        {/* Fanned layered inner cards + elevated central illustration */}
        <motion.div
          className="pointer-events-none absolute inset-0"
          animate={{ rotateX: reduceMotion ? 0 : isActive ? -14 : 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 25, mass: 0.8 }}
        >
          {/* Central stage illustration that elevates on hover */}
          <motion.div
            className="absolute top-2.5 left-1/2 z-10 w-[210px] -translate-x-1/2 overflow-hidden rounded-xl border border-indigo-400/35 shadow-2xl"
            initial={false}
            animate={{
              y: isActive ? -22 : 4,
              scale: isActive ? 1.04 : 0.94,
              opacity: isActive ? 1 : 0.88,
            }}
            transition={{
              type: 'spring',
              stiffness: 140,
              damping: 18,
              mass: 0.9,
            }}
          >
            <div className="h-[104px] w-full">
              <WorkflowStageIllustration stageCode={stage.code} />
            </div>
          </motion.div>

          {/* Side fanned cards */}
          {stage.innerCards
            .filter((_, idx) => idx !== 1)
            .map((card, idx) => {
              const pos = idx === 0 ? fanPositions[0] : fanPositions[2]
              return (
                <motion.div
                  key={card.label}
                  className="absolute top-4 left-1/2"
                  initial={false}
                  animate={{
                    x: `calc(-50% + ${isActive ? pos.x * 1.35 : pos.x * 0.72}px)`,
                    y: isActive ? -4 : 14,
                    rotate: isActive ? pos.rotate * 1.25 : pos.rotate * 0.7,
                    scale: isActive ? 0.96 : 0.86,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 120,
                    damping: 17,
                    mass: 0.9,
                    delay: 0.06,
                  }}
                  style={{ zIndex: 5 }}
                >
                  <div className="flex h-[96px] w-[86px] flex-col justify-between rounded-xl border border-white/10 bg-[#0b0b10]/95 p-2.5 shadow-xl">
                    <span className="font-mono text-[9px] tracking-wider text-indigo-300 uppercase">
                      {card.label}
                    </span>
                    <span className="text-[10px] leading-tight font-medium text-neutral-200">
                      {card.detail}
                    </span>
                  </div>
                </motion.div>
              )
            })}
        </motion.div>
      </motion.div>

      {/* Front Glassmorphic Folder Cover (ZIP 2 reference) */}
      <motion.div
        className="relative z-10 -mt-[144px] overflow-hidden rounded-2xl border border-white/10 p-5 shadow-2xl"
        animate={{
          rotateX: reduceMotion ? 0 : isActive ? -20 : 0,
          backgroundColor: isActive
            ? 'rgba(20, 20, 32, 0.9)'
            : 'rgba(15, 15, 22, 0.86)',
        }}
        transition={{
          rotateX: { type: 'spring', stiffness: 180, damping: 22, mass: 0.8 },
          backgroundColor: { duration: 0.3, ease: EASE_OUT_EXPO },
        }}
        style={{
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          transformStyle: 'preserve-3d',
          transformOrigin: 'center bottom',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold tracking-wider text-indigo-400">
            {stage.step}
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-indigo-300">
            <Icon className="h-4 w-4" />
          </div>
        </div>

        <h3 className="mt-3 text-base font-semibold text-white">
          {stage.title}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-neutral-300">
          {stage.description}
        </p>
      </motion.div>
    </div>
  )
}

export function WorkflowFoldersSection() {
  const reduceMotion = useReducedMotion()

  return (
    <section
      id="workflow"
      className="border-t border-white/10 bg-neutral-950 px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-[0.25em] text-indigo-400 uppercase">
            Investigation Workflow
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Memory that distinguishes suspicion from verified proof.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            TrustLedger connects PostgreSQL evidence provenance with Hindsight’s
            four-stage memory loop so analysts never lose track of why a finding
            was confirmed or rejected.
          </p>
        </div>

        {/* 4 Interactive 3D Folder Cards */}
        <div className="mt-14 grid grid-cols-1 gap-8 sm:grid-cols-2 xl:grid-cols-4">
          {WORKFLOW_STAGES.map((stage) => (
            <WorkflowFolderCard
              key={stage.step}
              stage={stage}
              reduceMotion={reduceMotion}
            />
          ))}
        </div>

        {/* 3 Capability Sections below */}
        <div
          id="capabilities"
          className="mt-20 grid grid-cols-1 gap-6 lg:grid-cols-3"
        >
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon
            return (
              <div
                key={cap.title}
                className="rounded-2xl border border-white/10 bg-[#0b0b10] p-6 transition-colors duration-300 hover:border-indigo-400/35"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-mono text-xs font-semibold tracking-[0.16em] text-white uppercase">
                  {cap.title}
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed text-neutral-400">
                  {cap.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
