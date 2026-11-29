import { act, fireEvent, render, screen } from '@testing-library/react'
import { ApiError } from '../api/http'
import { ErrorMessage } from './States'

const setOnline = (value: boolean) => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value })
  window.dispatchEvent(new Event(value ? 'online' : 'offline'))
}

describe('ErrorMessage', () => {
  afterEach(() => setOnline(true))

  it.each([
    ['offline', 'You’re offline'],
    ['quota', 'Daily limit reached'],
    ['missing-key', 'API key needed'],
    ['http', 'Something went wrong']
  ] as const)('titles %s errors', (kind, title) => {
    render(<ErrorMessage error={new ApiError(kind, 'msg')} onRetry={() => undefined} />)
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: 'Try again' })).toHaveLength(kind === 'missing-key' ? 0 : 1)
  })

  it('retries an offline error by itself when the connection returns', () => {
    const onRetry = vi.fn()
    act(() => setOnline(false))
    render(<ErrorMessage error={new ApiError('offline', 'off')} onRetry={onRetry} />)
    expect(onRetry).not.toHaveBeenCalled()
    act(() => setOnline(true))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('handles plain errors', () => {
    render(<ErrorMessage error={new Error('plain')} />)
    expect(screen.getByText('plain')).toBeInTheDocument()
  })

  it('drops the illustration rather than show a broken image', () => {
    const { container } = render(<ErrorMessage error={new ApiError('offline', 'off')} />)
    const art = container.querySelector('img') as HTMLImageElement
    fireEvent.error(art)
    expect(art).not.toBeVisible()
  })
})
