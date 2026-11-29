// Runs Lighthouse CI against the production build with Playwright's Chromium (no extra browser download).
// Budgets live in lighthouserc.json. External APIs are blocked, so scores never depend on keys or the network.
import { spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { chromium } from '@playwright/test'

rmSync('lighthouse-report', { recursive: true, force: true })
rmSync('.lighthouseci', { recursive: true, force: true })
// Mobile takes the best of three runs: simulated 4× CPU throttling on shared CI runners is noisy.
const env = { ...process.env, CHROME_PATH: process.env.CHROME_PATH ?? chromium.executablePath() }
const run = (args) => spawnSync('npx', ['lhci', ...args], { stdio: 'inherit', env })
for (const formFactor of ['mobile', 'desktop']) {
  console.log(`\nLighthouse (${formFactor})`)
  const result = run(['autorun', `--config=lighthouserc.${formFactor}.json`])
  if (result.status !== 0) process.exit(result.status ?? 1)
}
