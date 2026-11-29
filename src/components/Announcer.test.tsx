import { act, render, screen } from '@testing-library/react'
import { announce } from '../lib/announce'
import { Announcer } from './Announcer'

describe('Announcer', () => {
  it('is a polite live region that re-announces repeated messages', async () => {
    vi.useFakeTimers()
    render(<Announcer />)
    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toBeEmptyDOMElement()
    act(() => announce('Showing 10 of 24 results'))
    expect(region).toBeEmptyDOMElement()
    act(() => vi.advanceTimersByTime(100))
    expect(region).toHaveTextContent('Showing 10 of 24 results')
    act(() => announce('Showing 10 of 24 results'))
    expect(region).toBeEmptyDOMElement()
    act(() => vi.advanceTimersByTime(100))
    expect(region).toHaveTextContent('Showing 10 of 24 results')
    vi.useRealTimers()
  })
})
