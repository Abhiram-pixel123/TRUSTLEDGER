import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { AuthUser } from '../../types/api'
import { NAV_ITEMS, type NavSectionId } from '../../types/navigation'
import { Sidebar } from './Sidebar'
import { TopNav } from './TopNav'

interface DashboardLayoutProps {
  activeSection: NavSectionId
  onSelectSection: (section: NavSectionId) => void
  user: AuthUser | null
  onOpenLogin: () => void
  onLogout: () => void
  children: ReactNode
}

export function DashboardLayout({
  activeSection,
  onSelectSection,
  user,
  onOpenLogin,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const mainRef = useRef<HTMLElement>(null)

  const currentItem =
    NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0]

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    mainRef.current?.scrollTo(0, 0)
  }, [activeSection])

  return (
    <div className="flex min-h-screen bg-black text-neutral-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          currentItem={currentItem}
          user={user}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenLogin={onOpenLogin}
          onLogout={onLogout}
        />

        <main
          ref={mainRef}
          className="bg-cyber-grid flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8"
        >
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
