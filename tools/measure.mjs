// npm run measure -- [output directory]
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { violations } from '../src/budget.js'
import { VIEWS } from '../src/views.js'
import { GPU_MEMORY_SCRIPT } from './gpuMemory.mjs'
import { gpuName, recordFrames } from './pageProbes.mjs'
import { ROUTE } from './route.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = resolve(process.argv[2] ?? join(root, 'measurements'))
const SETTLE_MS = 500
const ARRIVAL_SECONDS = 8
const megabytes = (bytes) => Math.round(bytes / 1e4) / 100

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  const consoleErrors = []
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(`${m.text()} ${m.location().url}`.trim()))
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  const network = { bytes: 0 }
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Network.enable')
  devtools.on('Network.loadingFinished', (e) => (network.bytes += e.encodedDataLength))
  await page.addInitScript({ content: GPU_MEMORY_SCRIPT })
  return { page, consoleErrors, network }
}

async function load(page, url, consoleErrors) {
  const start = performance.now()
  await page.goto(url, { waitUntil: 'commit' })
  try {
    await page.waitForSelector('body.ready', { timeout: 60_000 })
  } catch (cause) {
    throw new Error(`The page is not ready: ${await page.textContent('#status')} ${consoleErrors.join('\n')}`, { cause })
  }
  return Math.round(performance.now() - start) / 1000
}

async function measureRoute(page) {
  await page.evaluate((places) => {
    const { walker, city } = window.tartu
    const [from, to] = places.map(({ x, z }) => [x, city.terrain.ground(x, z) + 1.68, z])
    walker.show({ from, to })
  }, ROUTE.slice(0, 2))
  await page.waitForTimeout(SETTLE_MS)
  return page.evaluate(recordFrames, { route: ROUTE })
}

async function measureView(page, index) {
  await page.evaluate((i) => window.tartu.show(i), index)
  await page.waitForTimeout(SETTLE_MS)
  const frames = await page.evaluate(recordFrames, { seconds: 2 })
  const { name } = VIEWS[index]
  const screenshot = `${index + 1}-${name.toLowerCase().replaceAll(' ', '-')}.png`
  await page.screenshot({ path: join(output, screenshot) })
  return { name, ...frames, screenshot }
}

async function measure(browser, url) {
  const { page, consoleErrors, network } = await openPage(browser)
  const loadSeconds = await load(page, url, consoleErrors)
  // The first seconds, because people, cars and buses came just before.
  const arrival = await page.evaluate(recordFrames, { seconds: ARRIVAL_SECONDS })
  await page.evaluate(() => window.tartu.arrival)
  if (!(await page.evaluate(() => Boolean(window.tartu.people)))) consoleErrors.push('The people did not load')
  if (!(await page.evaluate(() => Boolean(window.tartu.vehicles)))) consoleErrors.push('The cars did not load')
  // The route is first, because visiting the views would prepare the scene for it.
  const route = await measureRoute(page)
  const views = []
  for (const index of VIEWS.keys()) views.push(await measureView(page, index))
  const { unknownFormats, ...memory } = await page.evaluate(() => window.gpuMemory())
  return {
    gpu: await page.evaluate(gpuName),
    loadSeconds,
    downloadMB: megabytes(network.bytes),
    gpuMemoryTotalMB: megabytes(Object.values(memory).reduce((sum, bytes) => sum + bytes, 0)),
    gpuMemoryMB: { ...Object.fromEntries(Object.entries(memory).map(([kind, bytes]) => [kind, megabytes(bytes)])), unknownFormats },
    arrival,
    route,
    views,
    consoleErrors,
  }
}

await mkdir(output, { recursive: true })
await build({ root, logLevel: 'warn' })
const server = await preview({ root, logLevel: 'warn', preview: { host: '127.0.0.1' } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] })
  const report = await measure(browser, `${server.resolvedUrls.local[0]}?city`)
  report.violations = violations(report)
  const json = JSON.stringify(report, null, 2)
  await writeFile(join(output, 'report.json'), json)
  console.log(json)
  if (report.violations.length > 0) process.exitCode = 1
} finally {
  await browser?.close()
  await server.close()
}
