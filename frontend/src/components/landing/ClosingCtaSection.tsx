import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Sparkles, UserPlus } from 'lucide-react'

interface ClosingCtaSectionProps {
  onOpenAuth: (mode?: 'login' | 'register') => void
  onLaunchDemo: () => void
  demoEnabled: boolean
  demoLoading?: boolean
  demoError?: string | null
}

const ORBIT_PARTICLES = [
  { top: '18%', left: '22%', size: 5, color: '#22d3ee', delay: 0 },
  { top: '28%', left: '78%', size: 6, color: '#a855f7', delay: 0.6 },
  { top: '68%', left: '18%', size: 4, color: '#818cf8', delay: 1.2 },
  { top: '74%', left: '74%', size: 5, color: '#ec4899', delay: 1.8 },
  { top: '42%', left: '12%', size: 4, color: '#38bdf8', delay: 2.2 },
  { top: '48%', left: '86%', size: 4, color: '#c084fc', delay: 0.9 },
]

export function ClosingCtaSection({
  onOpenAuth,
  onLaunchDemo,
  demoEnabled,
  demoLoading = false,
  demoError = null,
}: ClosingCtaSectionProps) {
  const reduceMotion = useReducedMotion()

  return (
    <section
      aria-label="Get Started with TrustLedger"
      className="relative overflow-hidden border-t border-white/10 bg-[#030306] px-4 py-24 sm:px-6 sm:py-32 lg:px-8"
    >
      {/* Deep violet / electric blue / purple ambient backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(124,58,237,0.22),rgba(59,130,246,0.1)_38%,transparent_72%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:28px_28px] opacity-40 [mask-image:radial-gradient(ellipse_65%_65%_at_50%_50%,#000_45%,transparent_100%)]" />

      {/* Central Glowing 3D Glass Sphere & Orbital Rings */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="relative flex h-[420px] w-[420px] items-center justify-center sm:h-[540px] sm:w-[540px]">
          {/* Outer rotating orbital ring */}
          <motion.div
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 46, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0 rounded-full border border-dashed border-indigo-400/25"
          />

          {/* Inner counter-rotating orbital ring */}
          <motion.div
            animate={reduceMotion ? undefined : { rotate: -360 }}
            transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-10 rounded-full border border-purple-400/25 shadow-[0_0_40px_rgba(168,85,247,0.15)]"
          />

          {/* Central 3D Glowing Glass Sphere Artwork */}
          <motion.div
            animate={
              reduceMotion
                ? undefined
                : {
                    scale: [1, 1.03, 1],
                  }
            }
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="relative h-64 w-64 overflow-hidden rounded-full border border-white/20 shadow-[0_0_90px_rgba(129,140,248,0.38)] sm:h-80 sm:w-80"
          >
            <img
              src="/assets/tunnel-spheres.jpg"
              alt=""
              aria-hidden="true"
              className="h-full w-full scale-110 object-cover brightness-105 saturate-125"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#030306]/85 via-[#030306]/25 to-transparent" />
          </motion.div>

          {/* Ambient floating particles */}
          {!reduceMotion &&
            ORBIT_PARTICLES.map((p, idx) => (
              <motion.span
                key={idx}
                className="absolute rounded-full"
                style={{
                  top: p.top,
                  left: p.left,
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  boxShadow: `0 0 14px ${p.color}`,
                }}
                animate={{
                  y: [0, -14, 0],
                  opacity: [0.35, 0.95, 0.35],
                }}
                transition={{
                  duration: 3.8,
                  delay: p.delay,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            ))}
        </div>
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/35 bg-black/65 px-3.5 py-1 font-mono text-[11px] tracking-[0.22em] text-indigo-300 uppercase backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
          Institutional Fraud Memory
        </span>

        <h2 className="mt-6 bg-gradient-to-b from-white via-white to-indigo-200/80 bg-clip-text text-3xl leading-tight font-semibold tracking-tight text-transparent sm:text-5xl">
          Every investigation leaves a memory. Every memory strengthens the next.
        </h2>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-300">
          Provision an isolated organization workspace, sign in to your
          existing tenant.
          {demoEnabled &&
            ' You can also launch a development Demo Analyst session.'}
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-black/75 px-5 py-3 text-xs font-semibold text-white backdrop-blur-md transition-all hover:border-indigo-400/60 hover:bg-white/10"
          >
            <UserPlus className="h-4 w-4 text-indigo-300" />
            Create Organization
          </button>

          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/60 bg-indigo-500/30 px-6 py-3 text-xs font-semibold text-white shadow-[0_0_28px_rgba(99,102,241,0.38)] backdrop-blur-md transition-all hover:bg-indigo-500/45"
          >
            Sign In
            <ArrowRight className="h-4 w-4" />
          </button>

          {demoEnabled && (
            <button
              type="button"
              disabled={demoLoading}
              onClick={onLaunchDemo}
              className="inline-flex items-center gap-2 rounded-xl border border-purple-400/45 bg-purple-500/20 px-5 py-3 text-xs font-semibold text-purple-100 backdrop-blur-md transition-all hover:border-purple-300/70 hover:bg-purple-500/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4 text-purple-300" />
              {demoLoading ? 'Launching Demo...' : 'Launch Demo Analyst'}
            </button>
          )}
        </div>

        {demoEnabled && demoError && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-rose-500/35 bg-rose-500/15 px-4 py-2 text-xs text-rose-200 backdrop-blur-md"
          >
            {demoError}
          </p>
        )}
      </div>
    </section>
  )
}
