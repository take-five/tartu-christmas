// npm run heat -- [name of a place] ...
// Prints how much GPU time, CPU time and power the page needs, and fails when a value is over its limit in src/budget.js.
// Run it while the computer does nothing else. Other programs that use the graphics chip make the times longer.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { heatViolations } from '../../src/budget.js'
import { Meter } from './Meter.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const places = process.argv.length > 2 ? process.argv.slice(2) : ['From the river', 'Over the city', 'Annelinn']
// The page draws less often after 5 seconds without input.
const [SETTLE_MS, SECONDS, ROUNDS] = [6000, 4, 3]
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]

const outDir = await mkdtemp(join(tmpdir(), 'heat-page-'))
await build({ root, logLevel: 'warn', build: { outDir, emptyOutDir: true } })
const server = await preview({ root, logLevel: 'warn', build: { outDir }, preview: { host: '127.0.0.1' } })
const chrome = await chromium.launchServer({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] })
try {
  const browser = await chromium.connect(chrome.wsEndpoint())
  // A window of a 14 inch MacBook Pro. The other measurement uses one pixel for each point, which hides the cost of pixels.
  const page = await browser.newPage({ viewport: { width: 1512, height: 860 }, deviceScaleFactor: 2 })
  await page.goto(`${server.resolvedUrls.local[0]}?city`)
  await page.waitForSelector('body.ready', { timeout: 60_000 })
  await page.evaluate(() => window.tartu.arrival)
  // The page resets these counts once in each frame, also when it draws fewer frames than the screen shows.
  await page.evaluate(() => {
    const { info } = window.tartu.renderer
    const { reset } = info
    window.framesDrawn = 0
    info.reset = () => { window.framesDrawn++; reset.call(info) }
  })
  const meter = new Meter(chrome.process().pid)
  const report = []
  const measure = async (state) => {
    await page.waitForTimeout(SETTLE_MS)
    const rounds = []
    for (let i = 0; i < ROUNDS; i++) rounds.push(await meter.measure(SECONDS, () => page.evaluate(() => window.framesDrawn)))
    report.push({ ...state, ...Object.fromEntries(Object.keys(rounds[0]).map((key) => [key, Math.round(median(rounds.map((r) => r[key])) * 100) / 100])) })
  }
  const go = (place) => page.evaluate((name) => [...document.querySelectorAll('#places button')].find((b) => b.textContent === name).click(), place)
  const use = (isInUse) => page.evaluate((isInUse) => {
    clearInterval(window.input)
    if (isInUse) window.input = setInterval(() => dispatchEvent(new Event('pointermove')), 500)
  }, isInUse)
  await use(true)
  for (const place of places) {
    await go(place)
    await measure({ place, state: 'in use' })
  }
  const [place] = places
  await go(place)
  await page.keyboard.press('KeyP')
  await measure({ place, state: 'battery saver' })
  await page.keyboard.press('KeyP')
  await use(false)
  await measure({ place, state: 'quiet' })
  // A browser without a window always says that it has the focus.
  await page.evaluate(() => { document.hasFocus = () => false })
  await measure({ place, state: 'no focus' })
  console.table(report)
  const problems = heatViolations(report)
  for (const problem of problems) console.error(problem)
  if (problems.length) process.exitCode = 1
} finally {
  await chrome.close()
  await server.close()
  await rm(outDir, { recursive: true })
}
