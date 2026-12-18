import { useCallback, useEffect, useState } from 'react'
import { LoginModal } from './components/auth/LoginModal'
import { PublicLandingPage } from './components/landing/PublicLandingPage'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { IncidentsView } from './components/views/IncidentsView'
import { InvestigationsView } from './components/views/InvestigationsView'
import { MemoryConstellationView } from './components/views/MemoryConstellationView'
import { OverviewView } from './components/views/OverviewView'
import { SectionShell } from './components/views/SectionShell'
import {
  ApiError,
  clearStoredToken,
  demoLogin,
  fetchMe,
  getStoredToken,
  setStoredToken,
} from './lib/api'
import type { AuthUser } from './types/api'
import { NAV_ITEMS, type NavSectionId } from './types/navigation'

export function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('overview')
  const [token, setToken] = useState<string | null>(() => getStoredToken())
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loginOpen, setLoginOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [demoLoading, setDemoLoading] = useState(false)
  const [demoError, setDemoError] = useState<string | null>(null)

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode)
    setLoginOpen(true)
  }, [])

  const handleLogout = useCallback(() => {
    clearStoredToken()
    setToken(null)
    setUser(null)
    setActiveSection('overview')
  }, [])

  const handleAuthenticated = useCallback(
    (accessToken: string, authUser: AuthUser) => {
      setStoredToken(accessToken)
      setToken(accessToken)
      setUser(authUser)
      setDemoError(null)
    },
    [],
  )

  const handleLaunchDemo = useCallback(async () => {
    setDemoError(null)
    setDemoLoading(true)
    try {
      const tokenResponse = await demoLogin()
      const authUser = await fetchMe(tokenResponse.access_token)
      handleAuthenticated(tokenResponse.access_token, authUser)
    } catch (err) {
      setDemoError(
        err instanceof ApiError
          ? err.message
          : 'Unable to reach the TrustLedger backend API for demo login.',
      )
    } finally {
      setDemoLoading(false)
    }
  }, [handleAuthenticated])

  useEffect(() => {
    if (!token) {
      setUser(null)
      return
    }
    let cancelled = false
    fetchMe(token)
      .then((authUser) => {
        if (!cancelled) {
          setUser(authUser)
        }
      })
      .catch(() => {
        if (!cancelled) {
          handleLogout()
        }
      })
    return () => {
      cancelled = true
    }
  }, [token, handleLogout])

  const currentSection =
    NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0]

  return (
    <>
      {!token ? (
        <PublicLandingPage
          onOpenAuth={openAuthModal}
          onLaunchDemo={() => void handleLaunchDemo()}
          demoEnabled={import.meta.env.DEV}
          demoLoading={demoLoading}
          demoError={demoError}
        />
      ) : activeSection === 'memory-constellation' ? (
        <MemoryConstellationView
          token={token}
          developmentPreview={import.meta.env.DEV}
          onOpenLogin={() => openAuthModal('login')}
          onSessionExpired={handleLogout}
          onExit={() => setActiveSection('overview')}
          onCreateIncident={() => setActiveSection('incidents')}
        />
      ) : (
        <DashboardLayout
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          user={user}
          onOpenLogin={() => openAuthModal('login')}
          onLogout={handleLogout}
        >
          {activeSection === 'overview' ? (
            <OverviewView
              token={token}
              user={user}
              onOpenLogin={() => openAuthModal('login')}
              onSessionExpired={handleLogout}
            />
          ) : activeSection === 'incidents' ? (
            <IncidentsView
              token={token}
              onOpenLogin={() => openAuthModal('login')}
              onSessionExpired={handleLogout}
            />
          ) : activeSection === 'investigations' ? (
            <InvestigationsView
              token={token}
              onOpenLogin={() => openAuthModal('login')}
              onSessionExpired={handleLogout}
            />
          ) : (
            <SectionShell section={currentSection} />
          )}
        </DashboardLayout>
      )}

      <LoginModal
        open={loginOpen}
        initialMode={authMode}
        onClose={() => setLoginOpen(false)}
        onAuthenticated={handleAuthenticated}
        demoEnabled={import.meta.env.DEV}
      />
    </>
  )
}

export default App
