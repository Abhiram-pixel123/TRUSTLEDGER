import { ArrowRight, Shield } from 'lucide-react'
import InkOrbitFeatures from '../ui/ink-orbit-features'
import PerspectiveTunnelHero from '../ui/perspective-tunnel-hero'
import { CapabilitiesShowcaseSection } from './CapabilitiesShowcaseSection'
import { ClosingCtaSection } from './ClosingCtaSection'
import { PortfolioGallerySection } from './PortfolioGallerySection'
import { WorkflowFoldersSection } from './WorkflowFoldersSection'

interface PublicLandingPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void
  onLaunchDemo: () => void
  demoLoading?: boolean
  demoError?: string | null
}

export function PublicLandingPage({
  onOpenAuth,
  onLaunchDemo,
  demoLoading = false,
  demoError = null,
}: PublicLandingPageProps) {
  const demoEnabled = import.meta.env.DEV

  return (
    <div className="min-h-screen w-full bg-black text-white">
      {/* Persistent Public Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/5 text-indigo-400">
              <Shield className="h-4 w-4" />
            </div>
            <span className="font-mono text-sm font-semibold tracking-widest text-white uppercase">
              TrustLedger
            </span>
          </a>

          <nav
            aria-label="Landing"
            className="hidden items-center gap-7 text-xs font-medium text-neutral-400 md:flex"
          >
            <a href="#gallery" className="transition-colors hover:text-white">
              Architecture
            </a>
            <a
              href="#lifecycle"
              className="transition-colors hover:text-white"
            >
              Hindsight Memory
            </a>
            <a
              href="#workflow"
              className="transition-colors hover:text-white"
            >
              Investigation Workflow
            </a>
            <a
              href="#capabilities"
              className="transition-colors hover:text-white"
            >
              Capabilities
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="hidden rounded-lg border border-white/15 px-3.5 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-white/30 hover:text-white sm:inline-flex"
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-4 py-1.5 text-xs font-semibold text-white transition-all hover:bg-indigo-500/35"
            >
              Sign In
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 1. Existing Perspective Tunnel Hero */}
      <section id="top">
        <PerspectiveTunnelHero>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/50 bg-indigo-500/25 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(99,102,241,0.3)] backdrop-blur-md transition-all hover:bg-indigo-500/40"
            >
              Sign In to Console
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href="#gallery"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-neutral-900/80 px-5 py-2.5 text-sm font-medium text-neutral-200 backdrop-blur-md transition-all hover:border-white/35 hover:text-white"
            >
              Explore Platform
            </a>
          </div>
        </PerspectiveTunnelHero>
      </section>

      {/* 2. Interactive Portfolio Gallery */}
      <div id="gallery">
        <PortfolioGallerySection />
      </div>

      {/* 3. Hindsight Memory — Ink Orbit */}
      <section id="lifecycle" className="border-t border-white/10 bg-[#050507]">
        <InkOrbitFeatures theme="dark" brand="TrustLedger" />
      </section>

      {/* 4. Investigation Workflow (3D Folders) */}
      <WorkflowFoldersSection />

      {/* 5. Interactive 3D Capabilities Showcase */}
      <CapabilitiesShowcaseSection />

      {/* 6. Dramatic Closing CTA */}
      <ClosingCtaSection
        onOpenAuth={onOpenAuth}
        onLaunchDemo={onLaunchDemo}
        demoLoading={demoLoading}
        demoError={demoError}
        demoEnabled={demoEnabled}
      />
    </div>
  )
}
