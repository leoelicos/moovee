import { jsonResponse, mockFetch } from '../test/fixtures'
import { ApiError } from './http'
import {
  embedUrl,
  findTrailer,
  isQuotaError,
  QUOTA_COOLDOWN_MS,
  youtubeSearchUrl,
  YOUTUBE_QUOTA_MESSAGE
} from './youtube'

describe('youtube', () => {
  it('finds a trailer and caches it on the device, including misses', async () => {
    const calls = mockFetch({
      'www.googleapis.com': (url) =>
        jsonResponse({ items: url.searchParams.get('q')?.includes('Nothing') ? [] : [{ id: { videoId: 'abc' } }] })
    })
    await expect(findTrailer('Alien', '1979', 'k')).resolves.toBe('abc')
    expect(calls[0]?.searchParams.get('q')).toBe('Alien 1979 official trailer')
    expect(calls[0]?.searchParams.get('videoEmbeddable')).toBe('true')
    await expect(findTrailer('alien', '1979', 'k')).resolves.toBe('abc')
    await expect(findTrailer('Nothing', '2000', 'k')).resolves.toBeNull()
    await expect(findTrailer('Nothing', '2000', null)).resolves.toBeNull()
    expect(calls).toHaveLength(2)
  })

  it('needs a key when not cached', async () => {
    await expect(findTrailer('X', '1', null)).rejects.toMatchObject({ kind: 'missing-key' })
  })

  it('ignores a corrupt or blocked cache', async () => {
    localStorage.setItem('moovee:trailers', '{oops')
    mockFetch({ 'www.googleapis.com': () => jsonResponse({}) })
    await expect(findTrailer('Y', '2', 'k')).resolves.toBeNull()
    localStorage.setItem('moovee:trailers', '"str"')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    await expect(findTrailer('Z', '3', 'k')).resolves.toBeNull()
  })

  it('builds privacy-friendly embed and search URLs', () => {
    expect(embedUrl('a b')).toBe('https://www.youtube-nocookie.com/embed/a%20b?autoplay=1&rel=0&modestbranding=1')
    expect(youtubeSearchUrl('Up', '2009')).toBe('https://www.youtube.com/results?search_query=Up+2009+trailer')
  })
})

describe('youtube quota', () => {
  const quotaBody = { error: { code: 403, errors: [{ reason: 'quotaExceeded' }] } }

  it('turns quotaExceeded into a quota error and stops asking for an hour', async () => {
    const calls = mockFetch({ 'www.googleapis.com': () => jsonResponse(quotaBody, 403) })
    await expect(findTrailer('A', '1', 'k')).rejects.toMatchObject({ kind: 'quota', message: YOUTUBE_QUOTA_MESSAGE })
    await expect(findTrailer('B', '2', 'k')).rejects.toMatchObject({ kind: 'quota' })
    expect(calls).toHaveLength(1)
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + QUOTA_COOLDOWN_MS + 1)
    await expect(findTrailer('C', '3', 'k')).rejects.toMatchObject({ kind: 'quota' })
    expect(calls).toHaveLength(2)
  })

  it('keeps other 403s as HTTP errors', async () => {
    sessionStorage.clear()
    mockFetch({ 'www.googleapis.com': () => jsonResponse({ error: { errors: [{ reason: 'forbidden' }] } }, 403) })
    await expect(findTrailer('D', '4', 'k')).rejects.toMatchObject({ kind: 'http' })
  })

  it('recognises quota errors', () => {
    expect(isQuotaError(new ApiError('quota', 'x'))).toBe(true)
    expect(isQuotaError(new ApiError('http', 'x', 403, {}))).toBe(false)
    expect(isQuotaError(new Error('x'))).toBe(false)
  })

  it('survives blocked session storage', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    mockFetch({ 'www.googleapis.com': () => jsonResponse(quotaBody, 403) })
    await expect(findTrailer('E', '5', 'k')).rejects.toMatchObject({ kind: 'quota' })
  })
})
