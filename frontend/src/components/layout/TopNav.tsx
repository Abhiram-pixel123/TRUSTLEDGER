import { LogIn, LogOut, Menu, Terminal } from 'lucide-react'
import type { AuthUser } from '../../types/api'
import type { NavItem } from '../../types/navigation'

interface TopNavProps {
  currentItem: NavItem
  user: AuthUser | null
  onOpenMobileMenu: () => void
  onOpenLogin: () => void
  onLogout: () => void
}

export function TopNav({
  currentItem,
  user,
  onOpenMobileMenu,
  onOpenLogin,
  onLogout,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-white/10 bg-[#09090c]/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex items-center justify-center rounded-lg border border-white/15 bg-black p-2 text-neutral-300 transition-colors hover:border-indigo-400/50 hover:text-indigo-300 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-neutral-500">
            <span>TrustLedger</span>
            <span className="text-neutral-700">/</span>
            <span className="truncate text-indigo-400">{currentItem.label}</span>
          </div>
          <h1 className="truncate text-base font-semibold text-white sm:text-lg">
            {currentItem.label}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-black/80 px-3 py-1.5 sm:flex">
          <Terminal className="h-3.5 w-3.5 text-indigo-400" />
          <span className="font-mono text-xs text-neutral-400">
            {user ? (
              <span className="text-indigo-300">{user.email}</span>
            ) : (
              <span>Unauthenticated</span>
            )}
          </span>
        </div>

        {user ? (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/80 px-3 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-500/35"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  )
}
