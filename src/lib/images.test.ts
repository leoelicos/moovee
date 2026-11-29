import { backdropSrcSet, posterSrcSet, SIZES } from './images'

describe('responsive image candidates', () => {
  it('offers three TMDB poster widths', () => {
    expect(posterSrcSet('https://image.tmdb.org/t/p/w342/abc.jpg')).toBe(
      'https://image.tmdb.org/t/p/w185/abc.jpg 185w, https://image.tmdb.org/t/p/w342/abc.jpg 342w, https://image.tmdb.org/t/p/w500/abc.jpg 500w'
    )
  })

  it('offers Amazon (OMDb) poster widths', () => {
    expect(posterSrcSet('https://m.media-amazon.com/images/M/MV5Bxyz@._V1_SX300.jpg')).toBe(
      'https://m.media-amazon.com/images/M/MV5Bxyz@._V1_SX200.jpg 200w, https://m.media-amazon.com/images/M/MV5Bxyz@._V1_SX300.jpg 300w, https://m.media-amazon.com/images/M/MV5Bxyz@._V1_SX450.jpg 450w'
    )
  })

  it('normalises cropped Amazon variants (what OMDb returns today) to plain widths', () => {
    expect(
      posterSrcSet('https://m.media-amazon.com/images/M/MV5Babc@._V1_QL75_UX380_CR0,0,380,562_.jpg')?.split(', ')[0]
    ).toBe('https://m.media-amazon.com/images/M/MV5Babc@._V1_SX200.jpg 200w')
  })

  it('leaves unknown hosts alone', () => {
    expect(posterSrcSet('https://x.test/p.jpg')).toBeUndefined()
    expect(backdropSrcSet('https://x.test/b.jpg')).toBeUndefined()
  })

  it('offers TMDB backdrop widths', () => {
    expect(backdropSrcSet('https://image.tmdb.org/t/p/w1280/b.jpg')).toBe(
      'https://image.tmdb.org/t/p/w780/b.jpg 780w, https://image.tmdb.org/t/p/w1280/b.jpg 1280w'
    )
  })

  it('has sizes hints for each layout', () => {
    expect(Object.keys(SIZES).sort()).toEqual(['backdrop', 'card', 'detail', 'rail'])
  })
})
