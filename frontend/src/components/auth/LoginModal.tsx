import { useEffect, useState, type FormEvent } from 'react'
import { KeyRound, ShieldCheck, Sparkles, UserPlus, X } from 'lucide-react'
import { ApiError, demoLogin, fetchMe, login, register } from '../../lib/api'
import type { AuthUser } from '../../types/api'

interface LoginModalProps {
  open: boolean
  initialMode?: 'login' | 'register'
  onClose: () => void
  onAuthenticated: (token: string, user: AuthUser) => void
}

const DEMO_EMAIL = 'demo@trustledger.local'
const DEMO_PASSWORD = 'TrustLedgerDemo2026!'

export function LoginModal({
  open,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}: LoginModalProps) {
  const demoEnabled = import.meta.env.DEV
  const [mode, setMode] = useState<'login' | 'register'>(initialMode)
  const [organizationName, setOrganizationName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [demoSubmitting, setDemoSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setMode(initialMode)
      setError(null)
    }
  }, [open, initialMode])

  if (!open) return null

  const completeAuth = async (accessToken: string) => {
    const user = await fetchMe(accessToken)
    onAuthenticated(accessToken, user)
    setPassword('')
    onClose()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const tokenResponse =
        mode === 'register'
          ? await register({
              organization_name: organizationName.trim(),
              email: email.trim(),
              password,
            })
          : await login({
              email: email.trim(),
              password,
            })
      await completeAuth(tokenResponse.access_token)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Unable to reach the TrustLedger backend API.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDemoLogin = async () => {
    setError(null)
    setDemoSubmitting(true)
    try {
      const tokenResponse = await demoLogin()
      await completeAuth(tokenResponse.access_token)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Unable to reach the TrustLedger backend API for demo login.')
      }
    } finally {
      setDemoSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
      />

      <div className="relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0b0e] p-6 text-white shadow-2xl shadow-black/80">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/35 bg-indigo-500/15 text-indigo-400">
              {mode === 'register' ? (
                <UserPlus className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="text-base font-semibold text-white"
              >
                {mode === 'register'
                  ? 'Create Organization Workspace'
                  : 'Sign in to TrustLedger'}
              </h2>
              <p className="text-xs text-neutral-400">
                {mode === 'register'
                  ? 'Provision an isolated tenant and Hindsight memory bank'
                  : 'Authenticate with your email and password'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="reg-org-name"
                className="block font-mono text-[11px] uppercase tracking-wider text-neutral-400"
              >
                Organization Name
              </label>
              <input
                id="reg-org-name"
                type="text"
                required
                minLength={2}
                maxLength={200}
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Acme Security Operations"
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white placeholder:text-neutral-600 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-neutral-400"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="analyst@organization.com"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white placeholder:text-neutral-600 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block font-mono text-[11px] uppercase tracking-wider text-neutral-400"
            >
              Password {mode === 'register' ? '(min 8 chars)' : ''}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white placeholder:text-neutral-600 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || demoSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-400/50 bg-indigo-500/25 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting
              ? mode === 'register'
                ? 'Creating Workspace...'
                : 'Signing In...'
              : mode === 'register'
                ? 'Create Account & Workspace'
                : 'Sign In'}
          </button>
        </form>

        {/* Sign Up / Sign In toggle directly below */}
        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-neutral-400">
          <span>
            {mode === 'login'
              ? "Don't have an organization workspace?"
              : 'Already have an account?'}
          </span>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login')
              setError(null)
            }}
            className="font-medium text-indigo-400 underline-offset-4 hover:text-indigo-300 hover:underline"
          >
            {mode === 'login' ? 'Sign Up' : 'Sign In'}
          </button>
        </div>

        {demoEnabled && (
          <div className="mt-5 rounded-xl border border-white/10 bg-black/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                <span>Demo Analyst Access</span>
              </div>
              <span className="font-mono text-[10px] text-neutral-500">
                POST /api/auth/demo
              </span>
            </div>

            <div className="mt-2.5 space-y-1 rounded-lg border border-white/10 bg-neutral-950 px-3 py-2 font-mono text-[11px] text-neutral-300">
              <p>
                Email: <span className="text-white">{DEMO_EMAIL}</span>
              </p>
              <p>
                Password: <span className="text-white">{DEMO_PASSWORD}</span>
              </p>
            </div>

            <button
              type="button"
              disabled={submitting || demoSubmitting}
              onClick={() => void handleDemoLogin()}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-indigo-400/40 hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              {demoSubmitting
                ? 'Authenticating Demo Session...'
                : 'Sign in with Demo Account'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
