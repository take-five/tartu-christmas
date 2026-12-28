// node tools/flicker/pictures.mjs <output directory> [url=http://...] [views=name,name] [at=x,y,z,x,y,z;...]
// Holds the time still, moves the camera by less than a millimetre, and counts the pixels that change strongly.
// Surfaces in one plane change many pixels. The edges of things change little, because the step is far below a pixel.
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { VIEWS } from '../../src/views.js'

const root = fileURLToPath(new URL('../..', import.meta.url))
const [folder, ...rest] = process.argv.slice(2)
const options = Object.fromEntries(rest.map((a) => a.split('=')))
const output = resolve(folder)

/** Runs in the page. Returns the strongly changing pixels as a number and as a picture, where they are red. */
async function flicker({ from, to, steps, step, strong }) {
  const { renderer, walker, tiles, picture, frame } = window.tartu
  renderer.setAnimationLoop(null)
  walker.show({ from, to })
  await tiles.load(from[0], from[2])
  walker.show({ from, to })
  for (let k = 0; k < 40; k++) {
    frame(0.05)
    await new Promise((done) => setTimeout(done, 20))
  }
  const { camera } = walker
  const { width, height } = renderer.domElement
  const flat = Object.assign(document.createElement('canvas'), { width, height })
  const context = flat.getContext('2d', { willReadFrequently: true })
  const [low, high] = [new Uint8Array(width * height).fill(255), new Uint8Array(width * height)]
  const start = camera.position.clone()
  let first = null
  for (let k = 0; k < steps; k++) {
    camera.position.set(start.x + step * Math.sin(k * 2.4) * k, start.y + step * Math.cos(k * 1.7) * k, start.z + step * Math.cos(k * 2.4) * k)
    camera.updateMatrixWorld()
    picture.draw(5, 0)
    context.drawImage(renderer.domElement, 0, 0)
    const { data } = context.getImageData(0, 0, width, height)
    if (!first) first = flat.toDataURL('image/jpeg', 0.85)
    for (let i = 0, p = 0; i < low.length; i++, p += 4) {
      const light = 0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2]
      if (light < low[i]) low[i] = light
      if (light > high[i]) high[i] = light
    }
  }
  camera.position.copy(start)
  const image = context.createImageData(width, height)
  const strongly = Uint8Array.from(low, (v, i) => (high[i] - v > strong ? 1 : 0))
  let pixels = 0
  for (let i = 0, p = 0; i < low.length; i++, p += 4) {
    // An edge is one or two pixels wide. A surface that changes has strong pixels on all sides.
    let around = 0
    if (strongly[i]) for (const row of [-width, 0, width]) for (const k of [-1, 0, 1]) around += strongly[i + row + k] ?? 0
    const change = Math.min(255, (high[i] - low[i]) * 6)
    if (around >= 6) pixels++
    image.data.set(around >= 6 ? [255, 40, 40, 255] : [change, change, change, 255], p)
  }
  context.putImageData(image, 0, 0)
  return { pixels, first, difference: flat.toDataURL('image/png') }
}

let server
if (!options.url) {
  const outDir = join(output, 'build')
  await build({ root, logLevel: 'error', build: { outDir, emptyOutDir: true } })
  server = await preview({ root, logLevel: 'error', build: { outDir }, preview: { port: 5460 } })
}
const names = options.views?.split(',')
const places = [
  ...(options.at ? options.at.split(';').map((text) => text.split(',').map(Number)).map((v) => ({ name: v.map(Math.round).join('_'), from: v.slice(0, 3), to: v.slice(3) })) : []),
  ...(options.at && !names ? [] : VIEWS.filter(({ name }) => !names || names.includes(name))),
]
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
page.on('pageerror', (error) => console.error(error.message))
await page.goto(options.url ?? `${server.resolvedUrls.local[0]}?city`)
await page.waitForSelector('body.ready', { timeout: 90_000 })
await page.evaluate(() => window.tartu.arrival)
const results = []
for (const { name, from, to } of places) {
  const { pixels, first, difference } = await page.evaluate(flicker, { from, to, steps: 8, step: 0.00005, strong: 20 })
  const file = name.toLowerCase().replace(/[^\p{L}\d]+/gu, '-')
  for (const [suffix, url] of [['.jpg', first], ['-change.png', difference]]) await writeFile(join(output, file + suffix), Buffer.from(url.split(',')[1], 'base64'))
  results.push({ name, pixels })
  console.log(String(pixels).padStart(7), name)
}
await writeFile(join(output, 'pixels.json'), JSON.stringify(results))
await browser.close()
await server?.close()
