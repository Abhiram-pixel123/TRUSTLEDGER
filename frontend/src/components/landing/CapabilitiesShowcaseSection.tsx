import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { GitBranch, Lock, Shield, type LucideIcon } from 'lucide-react'

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const

interface CapabilityItem {
  id: string
  index: string
  title: string
  subtitle: string
  description: string
  image: string
  glowColor: string
  icon: LucideIcon
  layers: Array<{ tag: string; label: string }>
}

const CAPABILITIES: CapabilityItem[] = [
  {
    id: 'isolation',
    index: '01',
    title: 'STRICT TENANT & BANK ISOLATION',
    subtitle: 'JWT-Enforced Scope',
    description:
      'Every organization operates inside its own JWT-enforced database scope and dedicated Hindsight memory bank (trustledger_org_*).',
    image: '/assets/capability-isolation.jpg',
    glowColor: 'rgba(56, 189, 248, 0.35)',
    icon: Lock,
    layers: [
      { tag: 'JWT', label: 'Org-Scoped Claims' },
      { tag: 'BANK', label: 'trustledger_org_*' },
    ],
  },
  {
    id: 'verified',
    index: '02',
    title: 'VERIFIED FACTS VS. AI HYPOTHESES',
    subtitle: 'Epistemic Provenance',
    description:
      'Reports and findings explicitly separate source-reported observations and human-confirmed facts from unverified AI hypotheses.',
    image: '/assets/capability-verified.jpg',
    glowColor: 'rgba(168, 85, 247, 0.38)',
    icon: Shield,
    layers: [
      { tag: 'FACT', label: 'Human-Confirmed' },
      { tag: 'HYP', label: 'Unverified AI' },
    ],
  },
  {
    id: 'constellation',
    index: '03',
    title: 'MEMORY CONSTELLATION GRAPH',
    subtitle: 'Interactive Topology',
    description:
      'Explore actual incidents, shared entities (vendors, emails, domains, invoice IDs), and verified vs. unverified relationships interactively.',
    image: '/assets/capability-constellation.jpg',
    glowColor: 'rgba(129, 140, 248, 0.38)',
    icon: GitBranch,
    layers: [
      { tag: 'NODES', label: 'Incidents & Entities' },
      { tag: 'EDGES', label: 'Verified vs. Candidate' },
    ],
  },
]

function CapabilityFolderCard({
  item,
  reduceMotion,
}: {
  item: CapabilityItem
  reduceMotion: boolean | null
}) {
  const [isActive, setIsActive] = useState(false)
  const [parallax, setParallax] = useState({ x: 0, y: 0 })
  const Icon = item.icon

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion) return
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setParallax({ x: nx * -12, y: ny * -12 })
  }

  return (
    <motion.div
      role="button"
      tabIndex={0}
      onMouseEnter={() => setIsActive(true)}
      onMouseLeave={() => {
        setIsActive(false)
        setParallax({ x: 0, y: 0 })
      }}
      onFocus={() => setIsActive(true)}
      onBlur={() => setIsActive(false)}
      onClick={() => setIsActive((prev) => !prev)}
      onPointerMove={isActive ? handlePointerMove : undefined}
      aria-expanded={isActive}
      style={{
        perspective: '1200px',
        zIndex: isActive ? 30 : 1,
      }}
      className="group relative cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
    >
      {/* Layered 3D Back Housing (folders-ui inspired) */}
      <motion.div
        animate={{
          rotateX: reduceMotion ? 0 : isActive ? 8 : 0,
          y: reduceMotion ? 0 : isActive ? -6 : 0,
        }}
        transition={{
          type: 'spring',
          stiffness: 180,
          damping: 22,
          mass: 0.85,
        }}
        style={{
          transformStyle: 'preserve-3d',
          transformOrigin: 'center bottom',
          boxShadow: isActive
            ? `0 28px 65px -18px ${item.glowColor}`
            : '0 10px 30px -15px rgba(0,0,0,0.8)',
        }}
        className={[
          'relative h-[430px] overflow-hidden rounded-3xl border bg-[#050509] transition-colors duration-500',
          isActive ? 'border-indigo-400/55' : 'border-white/10',
        ].join(' ')}
      >
        {/* Full-bleed Abstract 3D Artwork with smooth scaling & parallax */}
        <motion.div
          animate={
            reduceMotion
              ? undefined
              : {
                  scale: isActive ? 1.09 : 1.02,
                  x: isActive ? parallax.x : 0,
                  y: isActive ? parallax.y : 0,
                }
          }
          transition={{
            type: 'spring',
            stiffness: 120,
            damping: 22,
            mass: 0.8,
          }}
          className="absolute inset-0 h-full w-full will-change-transform"
        >
          <img
            src={item.image}
            alt={item.title}
            draggable={false}
            loading="lazy"
            className={[
              'h-full w-full object-cover transition-[filter] duration-700',
              isActive
                ? 'brightness-115 saturate-125'
                : 'brightness-85 saturate-100',
            ].join(' ')}
          />
        </motion.div>

        {/* Iridescent vignette */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040408] via-[#040408]/40 to-black/30" />

        {/* Top header row */}
        <div className="relative z-10 flex items-center justify-between p-6">
          <span
            className={[
              'rounded-full border px-2.5 py-0.5 font-mono text-[11px] tracking-[0.18em] backdrop-blur-md transition-colors duration-300',
              isActive
                ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                : 'border-white/15 bg-black/50 text-neutral-300',
            ].join(' ')}
          >
            {item.index}
          </span>

          <div
            className={[
              'flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-md transition-all duration-500',
              isActive
                ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-300 shadow-[0_0_24px_rgba(99,102,241,0.35)]'
                : 'border-white/15 bg-black/55 text-neutral-300',
            ].join(' ')}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>

        {/* Layered floating metadata pills that elevate on hover */}
        <div className="relative z-10 flex justify-center gap-2.5 px-6 pt-4">
          {item.layers.map((layer, idx) => (
            <motion.div
              key={layer.tag}
              initial={false}
              animate={
                reduceMotion
                  ? undefined
                  : {
                      y: isActive ? -6 : 6,
                      rotate: isActive
                        ? idx === 0
                          ? -3
                          : 3
                        : idx === 0
                          ? -1
                          : 1,
                      opacity: isActive ? 1 : 0.72,
                    }
              }
              transition={{
                type: 'spring',
                stiffness: 160,
                damping: 20,
                delay: idx * 0.05,
              }}
              className="rounded-xl border border-white/15 bg-black/65 px-3 py-2 backdrop-blur-xl"
            >
              <p className="font-mono text-[9px] tracking-wider text-cyan-300 uppercase">
                {layer.tag}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-white">
                {layer.label}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Front Glassmorphic Content Panel */}
        <motion.div
          animate={{
            rotateX: reduceMotion ? 0 : isActive ? -6 : 0,
            backgroundColor: isActive
              ? 'rgba(10, 10, 18, 0.86)'
              : 'rgba(7, 7, 13, 0.78)',
          }}
          transition={{
            rotateX: { type: 'spring', stiffness: 180, damping: 22, mass: 0.8 },
            backgroundColor: { duration: 0.3, ease: EASE_OUT_EXPO },
          }}
          style={{
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            transformStyle: 'preserve-3d',
            transformOrigin: 'center bottom',
          }}
          className="absolute inset-x-3 bottom-3 z-20 rounded-2xl border border-white/15 p-5"
        >
          <p className="font-mono text-[10px] tracking-[0.22em] text-indigo-300 uppercase">
            {item.subtitle}
          </p>
          <h3 className="mt-1 font-mono text-xs font-semibold tracking-[0.16em] text-white uppercase">
            {item.title}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-neutral-300">
            {item.description}
          </p>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

export function CapabilitiesShowcaseSection() {
  const reduceMotion = useReducedMotion()

  return (
    <section
      id="capabilities"
      aria-label="Core Capabilities"
      className="relative overflow-hidden border-t border-white/10 bg-[#040408] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(99,102,241,0.12),transparent_70%)]" />

      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="mb-12 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-xs tracking-[0.28em] text-indigo-400 uppercase">
              Security &amp; Isolation Guarantees
            </p>
            <h2 className="mt-2.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Built for multi-tenant{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
                fraud provenance.
              </span>
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-neutral-400">
            Hover or tap each layer to inspect TrustLedger’s isolation, epistemic
            verification, and interactive graph architecture.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {CAPABILITIES.map((item) => (
            <CapabilityFolderCard
              key={item.id}
              item={item}
              reduceMotion={reduceMotion}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
