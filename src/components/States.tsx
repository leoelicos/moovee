import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { ApiError, type ApiErrorKind } from '../api/http'
import { useOnline } from '../hooks/useOnline'

/** Served from public/ and precached by the service worker, so error cards keep their art offline. */
const COW = '/mooveeCow.webp'

export function SkeletonGrid({ count = 10 }: { count?: number }) {
  return (
    <div className='results-region' aria-busy='true'>
      <ul className='grid' aria-hidden='true' data-testid='skeleton'>
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className='card card--skeleton'>
            <div className='poster skeleton' />
            <div className='skeleton skeleton--line' />
            <div className='skeleton skeleton--line skeleton--short' />
          </li>
        ))}
      </ul>
    </div>
  )
}

interface MessageProps {
  title: string
  children?: ReactNode
  action?: ReactNode
  tone?: 'neutral' | 'error'
}

export function Message({ title, children, action, tone = 'neutral' }: MessageProps) {
  return (
    <div className={`message message--${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <img
        src={COW}
        alt=''
        onError={(event) => {
          event.currentTarget.style.display = 'none'
        }}
        width={120}
        height={108}
        className='message__art'
      />
      <h2 className='message__title'>{title}</h2>
      {children ? <div className='message__body'>{children}</div> : null}
      {action ? <div className='message__action'>{action}</div> : null}
    </div>
  )
}

const ERROR_TITLE: Partial<Record<ApiErrorKind, string>> = {
  'missing-key': 'API key needed',
  offline: 'You’re offline',
  quota: 'Daily limit reached'
}

/** Error panel. Offline errors retry by themselves when the connection comes back. */
export function ErrorMessage({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  const kind = error instanceof ApiError ? error.kind : null
  const online = useOnline()
  const wasOffline = useRef(!online)
  useEffect(() => {
    if (kind === 'offline' && online && wasOffline.current) onRetry?.()
    wasOffline.current = !online
  }, [online, kind, onRetry])

  return (
    <Message
      tone='error'
      title={(kind && ERROR_TITLE[kind]) ?? 'Something went wrong'}
      action={
        onRetry && kind !== 'missing-key' ? (
          <button type='button' className='button button--primary' onClick={onRetry}>
            Try again
          </button>
        ) : undefined
      }>
      <p>{error.message}</p>
    </Message>
  )
}
