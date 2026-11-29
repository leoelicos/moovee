/** Build `srcset` candidates so phones download small posters and big screens get sharp ones. */

const TMDB = /^(https:\/\/image\.tmdb\.org\/t\/p\/)w\d+(\/.+)$/
const AMAZON = /^(https:\/\/m\.media-amazon\.com\/images\/M\/[^/]+?\._V1_)[^/]*?(\.jpg)$/

const tmdb = (url: string, widths: number[]): string | undefined => {
  const match = TMDB.exec(url)
  if (!match) return undefined
  const [, base = '', path = ''] = match
  return widths.map((w) => `${base}w${w}${path} ${w}w`).join(', ')
}

export function posterSrcSet(url: string): string | undefined {
  const amazon = AMAZON.exec(url)
  if (amazon) {
    const [, base = '', ext = ''] = amazon
    return [200, 300, 450].map((w) => `${base}SX${w}${ext} ${w}w`).join(', ')
  }
  return tmdb(url, [185, 342, 500])
}

export const backdropSrcSet = (url: string): string | undefined => tmdb(url, [780, 1280])

/** Layout widths, matching the CSS grid, rail and dialog columns. */
export const SIZES = {
  card: '(min-width: 64rem) 13rem, (min-width: 40rem) 11rem, 45vw',
  rail: '(min-width: 37.5rem) 168px, 28vw',
  detail: '(min-width: 42rem) 150px, 22vw',
  backdrop: '100vw'
} as const

export type PosterLayout = Exclude<keyof typeof SIZES, 'backdrop'>
