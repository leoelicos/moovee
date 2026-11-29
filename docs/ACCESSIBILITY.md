# Accessibility baseline (WCAG 2.2 AA)

- **Structure:** one `h1` per view, landmarks (`header`, `search`, `main`, `footer`), a skip link, labelled regions.
- **Keyboard:** everything works without a mouse. `/` focuses search; ↓ moves from search into results; arrow keys
  move through the grid by real rows (computed from layout), `Home`/`End` jump; ↑ from the first row returns to search;
  `Enter` opens; `Esc` clears search or closes a dialog; `?` lists shortcuts. Shortcuts never fire while typing.
- **Dialogs:** native `<dialog>` with `showModal()` (inert background, Esc), Tab wraps inside, focus returns to the
  opener on close. Details are linked by `?m=` so Back also closes them.
- **Feedback:** one persistent, visually hidden polite live region (`Announcer`, mounted before anything else) announces
  "Searching for …", the result count and "Loading more results…"; it is cleared when a search fails so the
  `role="alert"` error speaks alone. Counts on screen are plain text, so nothing is read twice.
- **Names:** result buttons read as "Title, Year, Series"; posters inside buttons are decorative; standalone posters
  and placeholders have text alternatives; links that open a new tab say so.
- **Targets:** at least 24×24px everywhere (most are 44px).
- **Contrast:** tokens chosen for AA in both themes and checked by axe in a real browser.
- **Motion:** `prefers-reduced-motion` turns off animations, shimmer and view transitions.
- **Themes:** follows `prefers-color-scheme`, with a persistent manual override.
- **Forced colours / high contrast:** buttons, chips, inputs, skeletons, posters and rating bars keep system-colour
  borders; the selected segment uses Highlight/HighlightText; focus rings use Highlight. Tested with axe under
  `forced-colors: active`.
- **Zoom and text spacing:** usable at 200% zoom (640×400 CSS px: header ≤ 25% of the height, dialogs scroll, no
  sideways scroll) and with WCAG 1.4.12 spacing overrides (no clipped labels).
- **Focus order:** skip link → brand → search → header actions → filters → results, checked in Playwright.
- **Reflow:** no horizontal scrolling from 320px CSS width.

Automated checks: axe-core in Vitest (structure, names, ARIA) and @axe-core/playwright in Chromium (adds colour
contrast), for light and dark. See [TESTING.md](TESTING.md).
