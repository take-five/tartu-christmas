// npm run check-build -- [folder for screenshots]
// Opens the build below /tartu-christmas/ as GitHub Pages serves it. Packed files arrive as application/gzip there, and
// the browser does not unpack them. Fails on missing files, requests to other hosts and errors.
// The light level has shaders of its own, and only a browser compiles them. So the page also draws two rooms on that level.
import { createReadStream } from 'node:fs'
import { mkdir, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { ROOMS } from '../src/rooms/list.js'

const BASE = '/tartu-christmas/'
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.gz': 'application/gzip', '.jpg': 'image/jpeg', '.avif': 'image/avif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8' }
const PHONE = { width: 390, height: 844 }
/** A cafe with light from Blender and a mall. Every other room has the shaders of one of them. */
const DRAWN = ['cruffin', 'kaubamaja']
const dist = resolve(fileURLToPath(new URL('..', import.meta.url)), 'dist')
const shots = process.argv[2]
const problems = []
const check = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`)
  if (!isTrue) problems.push(text)
}

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  const file = resolve(dist, path.slice(BASE.length) || 'index.html')
  const found = path.startsWith(BASE) && file.startsWith(dist + sep) && (await stat(file).catch(() => null))?.isFile()
  response.writeHead(found ? 200 : 404, found ? { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' } : {})
  if (found) createReadStream(file).pipe(response)
  else response.end()
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] })
try {
  const open = async (viewport) => {
    const page = await browser.newPage({ viewport })
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text()) && problems.push(`${m.type()}: ${m.text()} ${m.location().url}`))
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
    page.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(origin + BASE) && problems.push(`Request outside the page: ${r.url()}`))
    return page
  }
  const page = await open({ width: 1280, height: 720 })
  const shot = async (name, of = page) => shots && of.screenshot({ path: join(shots, `${name}.png`) })
  if (shots) await mkdir(shots, { recursive: true })

  await page.goto(`${origin}${BASE}?city`)
  await page.waitForSelector('body.ready', { timeout: 60_000 })
  await page.evaluate(() => window.tartu.arrival)
  check(await page.evaluate(() => ['people', 'buses', 'vehicles', 'scenes'].every((name) => window.tartu[name])), 'people, buses, cars and scenes load')
  check(await page.evaluate(async () => (await document.fonts.ready, [...document.fonts].filter((f) => f.status === 'loaded').length >= 2)), 'the fonts load from the project')
  check(await page.locator('footer').getByText('OpenStreetMap contributors').isVisible(), 'the map credit is visible at the start')
  await shot('start')

  const place = () => page.evaluate(() => [window.tartu.walker.x, window.tartu.walker.z])
  const walk = async (ms) => {
    const [x, z] = await place()
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(ms)
    await page.keyboard.up('KeyW')
    const [x1, z1] = await place()
    return Math.hypot(x1 - x, z1 - z)
  }
  const isOpen = () => page.evaluate(() => document.querySelector('#credits').open)
  check((await walk(1500)) > 1, 'W walks')

  await page.mouse.click(640, 300)
  await page.waitForFunction(() => document.pointerLockElement, null, { timeout: 3000 }).catch(() => {})
  check(await page.evaluate(() => Boolean(document.pointerLockElement)), 'a click locks the mouse')
  await page.keyboard.press('KeyC')
  await page.waitForTimeout(300)
  check(await isOpen(), 'C opens the credits')
  check(await page.evaluate(() => !document.pointerLockElement), 'the credits release the mouse')
  await shot('credits')
  check((await walk(600)) < 0.05, 'the player stands still while the credits are open')
  await page.mouse.click(640, 200)
  await page.keyboard.press('KeyG')
  check(await page.evaluate(() => document.querySelector('#places').hidden), 'the other keys do nothing while the credits are open')
  await page.keyboard.press('PageDown')
  await page.waitForTimeout(400)
  check(await page.evaluate(() => document.querySelector('#credits').scrollTop > 0), 'the keyboard scrolls the credits')
  await page.keyboard.press('Escape')
  check(!(await isOpen()), 'Esc closes the credits')
  check((await walk(1000)) > 0.5, 'W walks again')

  await page.locator('#open-credits').focus()
  await page.keyboard.press('Enter')
  check(await isOpen(), 'Enter on the button opens the credits')
  await page.locator('#credits').getByRole('button', { name: 'Close' }).click()
  check(!(await isOpen()), 'the button Close closes the credits')
  for (const link of await page.locator('#credits a[href^="./"]').evaluateAll((all) => all.map((a) => a.href))) {
    check((await page.request.get(link)).ok(), `${link.slice(origin.length)} exists`)
  }

  await page.setViewportSize(PHONE)
  await page.waitForTimeout(500)
  await shot('phone')
  await page.locator('#open-credits').click()
  check(await page.evaluate(() => document.querySelector('#credits').scrollWidth <= innerWidth), 'the credits fit on a phone')
  await shot('phone-credits')
  await page.close()

  const light = await open({ width: 1180, height: 820 })
  await light.goto(`${origin}${BASE}?city&light`)
  await light.waitForSelector('body.ready', { timeout: 60_000 })
  for (const name of DRAWN) {
    const { frame, doors: [door] } = ROOMS.find((room) => room.name === name)
    const [from, to] = [-4, 4].map((v) => frame.at(door.u, v))
    await light.evaluate(([from, to]) => {
      const { walker, city } = window.tartu
      const eye = city.terrain.ground(...from) + 1.7
      walker.show({ from: [from[0], eye, from[1]], to: [to[0], eye, to[1]] })
    }, [from, to])
    const isDrawn = await light.waitForFunction((name) => window.tartu.rooms.shown?.room.name === name, name, { timeout: 30_000 }).then(() => true, () => false)
    await light.waitForTimeout(500)
    check(isDrawn, `the light level draws ${name}`)
    await shot(`light-${name}`, light)
  }
} finally {
  await browser.close()
  server.close()
}
for (const problem of problems) console.error(problem)
if (problems.length > 0) process.exitCode = 1
