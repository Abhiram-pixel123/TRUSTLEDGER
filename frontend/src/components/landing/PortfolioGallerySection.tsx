import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

interface GalleryItem {
  id: string
  index: string
  title: string
  summary: string
  image: string
  glowColor: string
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'intake',
    index: '01',
    title: 'EVIDENCE & INCIDENT INTAKE',
    summary:
      'Ingest emails, invoices, payment records, and entity mentions with cryptographic content hashing.',
    image: '/images/gallery/evidence-intake.jpg',
    glowColor: 'rgba(56, 189, 248, 0.32)',
  },
  {
    id: 'bec',
    index: '02',
    title: 'VENDOR PAYMENT FRAUD / BEC',
    summary:
      'Detect suspicious transactions and BEC patterns across your financial ecosystem.',
    image: '/images/gallery/vendor-fraud.jpg',
    glowColor: 'rgba(168, 85, 247, 0.34)',
  },
  {
    id: 'hindsight',
    index: '03',
    title: 'HINDSIGHT MEMORY ENGINE',
    summary:
      'Retain institutional knowledge and surface past incidents for smarter investigations.',
    image: '/images/gallery/hindsight-memory.jpg',
    glowColor: 'rgba(129, 140, 248, 0.36)',
  },
  {
    id: 'investigations',
    index: '04',
    title: 'GROUNDED INVESTIGATIONS',
    summary:
      'Correlate evidence, validate findings, and reduce false positives with verified context.',
    image: '/images/gallery/grounded-investigations.jpg',
    glowColor: 'rgba(34, 211, 238, 0.32)',
  },
  {
    id: 'constellation',
    index: '05',
    title: 'MEMORY CONSTELLATION',
    summary:
      'Explore connected incidents, entities, and relationships across your organisation.',
    image: '/images/gallery/memory-constellation.jpg',
    glowColor: 'rgba(192, 132, 252, 0.36)',
  },
]

export function PortfolioGallerySection() {
  const [activeId, setActiveId] = useState<string>('intake')
  const reduceMotion = useReducedMotion()

  return (
    <section
      aria-label="TrustLedger Capabilities Gallery"
      className="relative overflow-hidden border-t border-white/10 bg-[#030307] px-4 py-20 sm:px-6 lg:px-8"
    >
      {/* Ambient indigo/violet floor & top glow matching reference */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_45%_at_50%_100%,rgba(99,102,241,0.18),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(139,92,246,0.08),transparent_70%)]" />

      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Header matching reference screenshot */}
        <div className="mb-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-3">
              <p className="font-mono text-xs tracking-[0.28em] text-indigo-400 uppercase">
                Platform Architecture
              </p>
              <span className="hidden h-px w-14 bg-white/15 sm:inline-block" />
            </div>
            <h2 className="mt-2.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-4xl">
              Five layers of verifiable{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
                fraud intelligence.
              </span>
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-neutral-400">
            Hover or tap any pillar to inspect how TrustLedger connects intake,
            Hindsight memory, grounded investigations, and relationship graphs.
          </p>
        </div>

        {/* 5-Column Card Grid matching reference */}
        <div
          onMouseLeave={() => setActiveId('intake')}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          {GALLERY_ITEMS.map((item) => {
            const isActive = activeId === item.id

            return (
              <motion.div
                key={item.id}
                role="button"
                tabIndex={0}
                onMouseEnter={() => setActiveId(item.id)}
                onFocus={() => setActiveId(item.id)}
                onClick={() => setActiveId(item.id)}
                aria-pressed={isActive}
                animate={
                  reduceMotion
                    ? undefined
                    : {
                        y: isActive ? -4 : 0,
                      }
                }
                transition={{
                  type: 'spring',
                  stiffness: 220,
                  damping: 24,
                  mass: 0.8,
                }}
                style={{
                  boxShadow: isActive
                    ? `0 20px 50px -15px ${item.glowColor}`
                    : undefined,
                }}
                className={[
                  'group relative flex h-[430px] cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border bg-gradient-to-b from-[#0a0a16] via-[#06060d] to-[#040408] p-5',
                  'transition-[border-color,box-shadow] duration-500 focus-visible:outline-2 focus-visible:outline-indigo-400',
                  isActive
                    ? 'border-indigo-400/55'
                    : 'border-white/10 hover:border-indigo-400/40',
                ].join(' ')}
              >
                {/* Background 3D visual occupying the upper/center canvas */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[72%] overflow-hidden">
                  <motion.img
                    src={item.image}
                    alt={item.title}
                    draggable={false}
                    loading="lazy"
                    animate={
                      reduceMotion
                        ? undefined
                        : {
                            scale: isActive ? 1.07 : 1,
                          }
                    }
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    className={[
                      'h-full w-full object-cover object-center will-change-transform transition-[filter] duration-700',
                      isActive
                        ? 'brightness-115 saturate-125'
                        : 'brightness-95 saturate-105',
                    ].join(' ')}
                  />
                  {/* Smooth fade into the dark bottom text region */}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-[#040408]" />
                </div>

                {/* Subtle bottom ambient glow */}
                <div
                  className={[
                    'pointer-events-none absolute inset-0 transition-opacity duration-500',
                    isActive ? 'opacity-100' : 'opacity-0',
                  ].join(' ')}
                  style={{
                    background: `radial-gradient(circle at 50% 42%, ${item.glowColor}, transparent 65%)`,
                  }}
                />

                {/* Top pill number */}
                <div className="relative z-10 flex items-center justify-between">
                  <span
                    className={[
                      'rounded-full border px-2.5 py-0.5 font-mono text-[11px] tracking-[0.18em] backdrop-blur-md transition-colors duration-300',
                      isActive
                        ? 'border-indigo-400/45 bg-indigo-500/15 text-indigo-200'
                        : 'border-white/15 bg-black/50 text-neutral-300',
                    ].join(' ')}
                  >
                    {item.index}
                  </span>
                </div>

                {/* Bottom Title & Description (always visible, clean spacing) */}
                <div className="relative z-10 mt-auto space-y-2.5 pt-4 text-left">
                  <h3 className="font-mono text-xs leading-snug font-semibold tracking-[0.18em] text-white uppercase">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-neutral-400">
                    {item.summary}
                  </p>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
