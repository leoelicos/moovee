# Testing

`npm test` runs, in order: `tsc -b`, ESLint (`--max-warnings 0`), Prettier check, Vitest with coverage, Playwright, the gzipped
bundle budget (`scripts/check-size.mjs`: JS 115 KB, CSS 12 KB), then Lighthouse CI on mobile and desktop
(`scripts/lighthouse.mjs`, budgets in `lighthouserc.mobile.json` / `lighthouserc.desktop.json`: performance ≥ 0.9,
accessibility 1.0, best practices and SEO ≥ 0.9, CLS ≤ 0.1, LCP ≤ 2.5 s, TBT ≤ 200 ms; external APIs are blocked so the
score never depends on keys). Lighthouse uses Playwright's Chromium, so there is nothing extra to install.
CI runs the same steps in three jobs: quality, e2e and lighthouse (see `.github/workflows/ci.yml`). There is no manual test plan.

## Unit and integration (Vitest, jsdom)

- `src/api/*.test.ts`: request building, parsing of every OMDb/TMDB/YouTube shape we rely on (including OMDb's
  "N/A" values and HTTP-200 errors), caching, missing keys, network/HTTP/abort mapping.
- `src/lib/*.test.ts`: URL state parsing and writing, sorting, recent-search storage (with the CRA-era migration),
  theme persistence, DOM helpers, focus wrapping.
- `src/hooks/useSearchResults.test.tsx`: paging, partial failure and retry, de-duplication.
- `src/App.test.tsx`: the whole app on a memory router with mocked `fetch`: debounced search, Enter, URL sync,
  filters, load more, empty/error/missing-key states, keyboard navigation, shortcuts dialog, detail dialog, trailer
  success/none/error, theme, 404 and the route error page. Key screens are scanned with axe-core.
- Coverage thresholds live in `vite.config.ts` (lines/statements/functions 95%, branches 90%).

## End to end (Playwright, Chromium)

`playwright.config.ts` builds the app with placeholder keys and serves it with `vite preview`. `e2e/mocks.ts` answers
OMDb, TMDB, YouTube, the trailer embed and both image CDNs with deterministic fixtures (generated SVG posters), and
**aborts every other external request**, so the suite never touches the real network.

| Spec                    | Covers                                                                                                                                                                                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `journey.spec.ts`       | Search → results → detail → trailer; one request per settled query; trailer cache; URL state across reload, share, Back/Forward; filters, year, sort, load more; recent searches; trending links                                                                                               |
| `keyboard.spec.ts`      | Mouse-free flow: skip link, `/`, Enter, arrow keys across real grid rows, focus kept in the modal, trailer, Esc returns focus to the card; `?` shortcuts; visible focus                                                                                                                        |
| `states.spec.ts`        | Missing and 404 posters fall back to placeholders; skeletons; debounce; empty and 404 pages; OMDb down, bad key and daily limit; TMDB down; YouTube no result, server error and quota (with a one-hour pause, checked by request count); offline and automatic recovery; reduced motion; theme |
| `a11y.spec.ts`          | axe WCAG 2.2 A/AA (with colour contrast) on home, results, detail, trailer, empty, 404 and shortcuts, in light and dark                                                                                                                                                                        |
| `responsive.spec.ts`    | 320, 375, 390, 768, 1024 and 1280px in light and dark: no horizontal scroll on home, results or detail, every control inside the viewport and at least 24×24px, sensible column counts                                                                                                         |
| `features.spec.ts`      | Watchlist, trending movies/series, More like this, command palette, hero Play trailer                                                                                                                                                                                                          |
| `a11y-extended.spec.ts` | Forced colours (axe, visible selection, focus outlines, poster and skeleton borders), 200% zoom (640×400), WCAG 1.4.12 text spacing at 320 and 1280px, focus order, skip link target                                                                                                           |
| `performance.spec.ts`   | `srcset`/`sizes` pick small images on a 320px phone and sharp ones on a 2× desktop, lazy below-the-fold posters, width/height on every image, layout shift < 0.1 on home, search and the detail dialog                                                                                         |
| `pwa.spec.ts`           | Manifest, service worker, the app shell offline, an offline search with its illustration intact                                                                                                                                                                                                |
| `live.spec.ts`          | Opt-in (`LIVE_URL=…`): real APIs against a deployment                                                                                                                                                                                                                                          |
| `screenshots.spec.ts`   | Skipped unless `SCREENSHOTS=1`; writes review screenshots                                                                                                                                                                                                                                      |

Mock switches (`test.use({ mocks: { omdb: 'error' } })`): `omdb: ok | error | invalid-key | quota`, `tmdb: ok | error`,
`youtube: ok | none | error | quota`, `omdbDelay` (ms). OMDb mock posters use the real cropped Amazon URL shape
(`…@._V1_QL75_UX380_CR0,0,380,562_.jpg`) so `srcset` is exercised end to end.

Service workers are blocked in every spec except `pwa.spec.ts`, so cached shells can't leak between tests.
