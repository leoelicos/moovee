import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { Trailer } from './Trailer'

/** Straight-to-trailer player, opened from the home hero. */
export function TrailerDialog({ title, year, onClose }: { title: string; year: string; onClose: () => void }) {
  return (
    <Dialog labelledBy='trailer-title' onClose={onClose} className='dialog--trailer'>
      <div className='dialog__bar dialog__bar--titled'>
        <h2 id='trailer-title' className='dialog__title'>
          {title} <span className='dialog__year'>{year}</span>
        </h2>
        <button type='button' className='icon-button' aria-label='Close trailer' onClick={onClose}>
          <Icon name='close' />
        </button>
      </div>
      <Trailer title={title} year={year} autoStart />
    </Dialog>
  )
}
