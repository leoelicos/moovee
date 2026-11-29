import { useEffect, useState } from 'react'
import { ANNOUNCE_EVENT } from '../lib/announce'

/** Visually hidden polite live region, mounted once in the layout and present before any update. */
export function Announcer() {
  const [message, setMessage] = useState('')
  useEffect(() => {
    let timer: number | undefined
    const onAnnounce = (event: Event) => {
      const text = (event as CustomEvent<string>).detail
      // Clear first so repeating the same sentence is announced again.
      setMessage('')
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setMessage(text), 60)
    }
    window.addEventListener(ANNOUNCE_EVENT, onAnnounce)
    return () => {
      window.removeEventListener(ANNOUNCE_EVENT, onAnnounce)
      window.clearTimeout(timer)
    }
  }, [])
  return (
    <div className='visually-hidden' role='status' aria-live='polite' aria-atomic='true' data-testid='announcer'>
      {message}
    </div>
  )
}
