import { QueryClient } from '@tanstack/react-query'

const base = (import.meta.env.VITE_API_BASE || '/api').replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message: string, public status: number, public retryAfter: number | null = null) {
    super(message)
    this.name = 'ApiError'
  }
}

function retrySeconds(header: string | null) {
  if (!header) return null
  const seconds = /^\d+$/.test(header) ? Number(header) : Math.ceil((Date.parse(header) - Date.now()) / 1000)
  return Number.isFinite(seconds) ? Math.max(0, seconds) : null
}

export async function request<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const { method = 'GET', body, signal } = options
  const headers = new Headers({ Accept: 'application/json, application/geo+json' })
  if (method !== 'GET') headers.set('X-CSRF-Protection', '1')
  if (body !== undefined) headers.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(`${base}${path}`, {
      method, headers, credentials: 'include', signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError('Could not reach the trail service. Check your connection and try again.', 0)
  }
  if (response.status === 204) return undefined as T
  const payload: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const detail = payload && typeof payload === 'object' && 'detail' in payload ? payload.detail : null
    const wait = retrySeconds(response.headers.get('Retry-After'))
    if (response.status === 429) {
      const message = wait ? `Too many requests. Try again in ${wait} seconds.` : 'Too many requests. Try again shortly.'
      throw new ApiError(message, 429, wait)
    }
    throw new ApiError(typeof detail === 'string' ? detail.slice(0, 220) : 'The trail service could not complete the request.', response.status)
  }
  if (payload === undefined) throw new ApiError('The trail service returned an unexpected response.', 502)
  return payload as T
}

export function withQuery(path: string, query: Record<string, string | number | null | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  return search.size ? `${path}?${search}` : path
}

export function isStatus(error: unknown, status: number) {
  return error instanceof ApiError && error.status === status
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
}

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 45_000,
        retry: (failures, error) => failures < 1 &&
          error instanceof ApiError && (error.status === 0 || error.status >= 500),
      },
    },
  })
}
