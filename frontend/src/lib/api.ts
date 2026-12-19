import type {
  AuthUser,
  FeedbackCreate,
  FeedbackRead,
  HealthReadyResponse,
  IncidentCreate,
  IncidentRead,
  IncidentUpdate,
  InvestigationRead,
  LoginRequest,
  MemoryRecallResponse,
  MemoryStatusResponse,
  RegisterRequest,
  RelationshipRead,
  TokenResponse,
} from '../types/api'

const TOKEN_STORAGE_KEY = 'trustledger_access_token'
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''
const API_REQUEST_TIMEOUT_MS = 15_000

export class ApiError extends Error {
  status: number
  detail: unknown

  constructor(status: number, message: string, detail?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readinessFromApiError(
  error: unknown,
): HealthReadyResponse | null {
  if (!isRecord(error) || error.status !== 503) return null
  if (!isRecord(error.detail) || !isRecord(error.detail.dependencies)) {
    return null
  }

  const dependencies: HealthReadyResponse['dependencies'] = {}
  for (const name of ['database', 'postgres', 'hindsight'] as const) {
    const dependency = error.detail.dependencies[name]
    if (!isRecord(dependency) || typeof dependency.status !== 'string') {
      continue
    }
    dependencies[name] = {
      status: dependency.status,
      ...(typeof dependency.api_version === 'string'
        ? { api_version: dependency.api_version }
        : {}),
    }
  }

  return {
    status:
      typeof error.detail.status === 'string'
        ? error.detail.status
        : 'not_ready',
    dependencies,
  }
}

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token: string): void {
  try {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export function clearStoredToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // Ignore storage failures
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...init } = options
  const mergedHeaders = new Headers(headers)
  if (!mergedHeaders.has('Content-Type') && init.body) {
    mergedHeaders.set('Content-Type', 'application/json')
  }
  if (token) {
    mergedHeaders.set('Authorization', `Bearer ${token}`)
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(
    () => controller.abort(),
    API_REQUEST_TIMEOUT_MS,
  )

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: mergedHeaders,
      signal: controller.signal,
    })

    const text = await response.text()
    let parsed: unknown = null
    if (text) {
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = text
      }
    }

    if (!response.ok) {
      const detail =
        typeof parsed === 'object' && parsed !== null && 'detail' in parsed
          ? (parsed as { detail: unknown }).detail
          : parsed
      const isHtml =
        typeof detail === 'string' &&
        /^\s*(?:<!doctype\s+html|<html\b)/i.test(detail)
      const message =
        typeof detail === 'string' && detail.trim().length > 0 && !isHtml
          ? detail
          : response.status >= 500
            ? `The TrustLedger API returned HTTP ${response.status}. Please try again.`
            : `Request failed with status ${response.status}`
      throw new ApiError(response.status, message, detail)
    }

    return parsed as T
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError(
        0,
        `The TrustLedger API request timed out after ${
          API_REQUEST_TIMEOUT_MS / 1000
        } seconds. Please try again.`,
      )
    }
    if (error instanceof TypeError) {
      throw new ApiError(
        0,
        'Unable to reach the TrustLedger API. Please try again.',
        error,
      )
    }
    throw error
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function login(payload: LoginRequest): Promise<TokenResponse> {
  return request<TokenResponse>('/api/auth/token', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function register(
  payload: RegisterRequest,
): Promise<TokenResponse> {
  return request<TokenResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function demoLogin(): Promise<TokenResponse> {
  return request<TokenResponse>('/api/auth/demo', {
    method: 'POST',
  })
}

export async function fetchMe(token: string): Promise<AuthUser> {
  return request<AuthUser>('/api/auth/me', { token })
}

export async function fetchHealthReady(): Promise<HealthReadyResponse> {
  return request<HealthReadyResponse>('/api/health/ready')
}

export async function fetchIncidents(
  token: string,
  { offset = 0, limit = 100 }: { offset?: number; limit?: number } = {},
): Promise<IncidentRead[]> {
  return request<IncidentRead[]>(
    `/api/incidents/?offset=${offset}&limit=${limit}`,
    { token },
  )
}

export async function fetchIncident(
  token: string,
  incidentId: string,
): Promise<IncidentRead> {
  return request<IncidentRead>(`/api/incidents/${incidentId}`, { token })
}

export async function createIncident(
  token: string,
  payload: IncidentCreate,
): Promise<IncidentRead> {
  return request<IncidentRead>('/api/incidents/', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  })
}

export async function updateIncident(
  token: string,
  incidentId: string,
  payload: IncidentUpdate,
): Promise<IncidentRead> {
  return request<IncidentRead>(`/api/incidents/${incidentId}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(payload),
  })
}

export async function fetchIncidentRelationships(
  token: string,
  incidentId: string,
): Promise<RelationshipRead[]> {
  return request<RelationshipRead[]>(
    `/api/incidents/${incidentId}/relationships`,
    { token },
  )
}

export async function fetchMemoryStatus(
  token: string,
): Promise<MemoryStatusResponse> {
  return request<MemoryStatusResponse>('/api/memory/status', { token })
}

export async function runInvestigation(
  token: string,
  incidentId: string,
): Promise<InvestigationRead> {
  return request<InvestigationRead>(`/api/investigations/${incidentId}/run`, {
    method: 'POST',
    token,
  })
}

export async function fetchInvestigation(
  token: string,
  investigationId: string,
): Promise<InvestigationRead> {
  return request<InvestigationRead>(`/api/investigations/${investigationId}`, {
    token,
  })
}

export async function fetchInvestigationReport(
  token: string,
  investigationId: string,
): Promise<Record<string, unknown>> {
  return request<Record<string, unknown>>(
    `/api/investigations/${investigationId}/report`,
    { token },
  )
}

export async function recallMemories(
  token: string,
  query: string,
): Promise<MemoryRecallResponse> {
  const params = new URLSearchParams({ q: query })
  return request<MemoryRecallResponse>(`/api/memory/recall?${params.toString()}`, {
    token,
  })
}

export async function fetchFeedbackForInvestigation(
  token: string,
  investigationId: string,
): Promise<FeedbackRead[]> {
  return request<FeedbackRead[]>(`/api/feedback/${investigationId}`, { token })
}

export async function submitFeedback(
  token: string,
  payload: FeedbackCreate,
): Promise<FeedbackRead> {
  return request<FeedbackRead>('/api/feedback/', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  })
}
