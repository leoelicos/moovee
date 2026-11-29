import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Trailer } from './Trailer'

const setOnline = (value: boolean) => Object.defineProperty(window.navigator, 'onLine', { configurable: true, value })

describe('Trailer', () => {
  afterEach(() => setOnline(true))

  it('explains an offline lookup in its own words and still links out', async () => {
    setOnline(false)
    render(<Trailer title='Heat' year='1995' />)
    await userEvent.click(screen.getByRole('button', { name: 'Play trailer' }))
    expect(await screen.findByText('You’re offline. The trailer will play when you reconnect.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /YouTube/ })).toHaveAttribute('href', expect.stringContaining('Heat'))
  })
})
