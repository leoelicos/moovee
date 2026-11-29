import { jsonResponse } from '../test/fixtures'
import { ApiError, buildUrl, getJson, isAbortError } from './http'

describe('getJson', () => {
  it('returns parsed JSON', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse({ ok: 1 }))
    await expect(getJson('https://x.test/')).resolves.toEqual({ ok: 1 })
  })

  it('maps HTTP errors', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse({}, 503))
    await expect(getJson('https://x.test/')).rejects.toMatchObject({ kind: 'http', status: 503 })
  })

  it('maps network errors', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(getJson('https://x.test/')).rejects.toMatchObject({ kind: 'network' })
  })

  it('maps aborts', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'))
    const error = await getJson('https://x.test/').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(isAbortError(error)).toBe(true)
  })

  it('maps unreadable bodies', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('<html>', { status: 200 }))
    await expect(getJson('https://x.test/')).rejects.toMatchObject({ kind: 'api' })
  })
})

describe('buildUrl', () => {
  it('skips empty params', () => {
    expect(buildUrl('https://x.test/a', { a: 1, b: '', c: undefined, d: null, e: 'two words' })).toBe(
      'https://x.test/a?a=1&e=two+words'
    )
  })
})

describe('isAbortError', () => {
  it('is false for other errors', () => {
    expect(isAbortError(new Error('x'))).toBe(false)
    expect(isAbortError(new ApiError('network', 'x'))).toBe(false)
  })
})

describe('getJson resilience', () => {
  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  })

  it('retries one gateway error, then succeeds', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({ a: 1 }))
    await expect(getJson('https://x.test/')).resolves.toEqual({ a: 1 })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('gives up after one retry and keeps the error body', async () => {
    globalThis.fetch = vi.fn().mockImplementation(async () => jsonResponse({ why: 'down' }, 502))
    await expect(getJson('https://x.test/')).rejects.toMatchObject({ kind: 'http', status: 502, body: { why: 'down' } })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('retries a network blip once', async () => {
    globalThis.fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('blip'))
      .mockResolvedValueOnce(jsonResponse([1]))
    await expect(getJson('https://x.test/')).resolves.toEqual([1])
  })

  it('maps 429 to quota', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse({}, 429))
    await expect(getJson('https://x.test/')).rejects.toMatchObject({ kind: 'quota', status: 429 })
  })

  it('fails fast when offline, before and after a failed request', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    globalThis.fetch = vi.fn()
    await expect(getJson('https://x.test/')).rejects.toMatchObject({ kind: 'offline' })
    expect(fetch).not.toHaveBeenCalled()
    let calls = 0
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => calls === 0 })
    globalThis.fetch = vi.fn().mockImplementation(async () => {
      calls++
      throw new TypeError('down')
    })
    await expect(getJson('https://x.test/')).rejects.toMatchObject({ kind: 'offline' })
  })

  it('stops waiting to retry when aborted', async () => {
    const controller = new AbortController()
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse({}, 504))
    const pending = getJson('https://x.test/', controller.signal)
    controller.abort()
    await expect(pending).rejects.toMatchObject({ kind: 'aborted' })
  })
})
