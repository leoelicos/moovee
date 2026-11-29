export const ANNOUNCE_EVENT = 'moovee:announce'

/**
 * Speaks a message through the one persistent polite live region (see <Announcer />).
 * Live regions that appear together with their text are often skipped by screen readers,
 * so pages announce through this instead of mounting their own.
 */
export function announce(message: string): void {
  window.dispatchEvent(new CustomEvent<string>(ANNOUNCE_EVENT, { detail: message }))
}
