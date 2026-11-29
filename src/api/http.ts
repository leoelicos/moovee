export type ApiErrorKind = 'missing-key' | 'network' | 'offline' | 'quota' | 'http' | 'api' | 'aborted'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | undefined
  /** Parsed JSON error body, when the service sent one. */
  readonly body: unknown

  constructor(kind: ApiErrorKind, message: string, status?: number, body?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.body = body
  }
}

export const isAbortError = (error: unknown): boolean =>
  (error instanceof ApiError && error.kind === 'aborted') ||
  (error instanceof DOMException && error.name === 'AbortError')

/** Gateway hiccups worth one quiet retry. */
const RETRY_STATUS = new Set([502, 503, 504])
export const RETRY_DELAY_MS = 400

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError('aborted', 'Request was cancelled'))
      return
    }
    const id = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(id)
      reject(new ApiError('aborted', 'Request was cancelled'))
    })
  })

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

async function readBody(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

/**
 * Fetches JSON and turns every failure into a typed ApiError.
 * Network blips and 502/503/504 are retried once; offline fails fast with its own kind.
 */
export async function getJson<T>(url: string, signal?: AbortSignal, retries = 1): Promise<T> {
  if (isOffline()) throw new ApiError('offline', 'You’re offline. This will work again when you reconnect.')
  let response: Response
  try {
    response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  } catch (error) {
    if (isAbortError(error)) throw new ApiError('aborted', 'Request was cancelled')
    if (isOffline()) throw new ApiError('offline', 'You’re offline. This will work again when you reconnect.')
    if (retries > 0) {
      await wait(RETRY_DELAY_MS, signal)
      return getJson<T>(url, signal, retries - 1)
    }
    throw new ApiError('network', 'Network error. Check your connection and try again.')
  }
  if (!response.ok) {
    if (retries > 0 && RETRY_STATUS.has(response.status)) {
      await wait(RETRY_DELAY_MS, signal)
      return getJson<T>(url, signal, retries - 1)
    }
    const body = await readBody(response)
    const kind = response.status === 429 ? 'quota' : 'http'
    const message =
      kind === 'quota'
        ? 'Too many requests right now. Please wait a moment and try again.'
        : `The service answered with an error (${response.status}).`
    throw new ApiError(kind, message, response.status, body)
  }
  const body = await readBody(response)
  if (body === undefined) throw new ApiError('api', 'The service sent a response we could not read.')
  return body as T
}

export function buildUrl(base: string, params: Record<string, string | number | undefined | null>): string {
  const url = new URL(base)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }
  return url.toString()
}
