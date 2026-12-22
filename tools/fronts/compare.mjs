// node tools/fronts/compare.mjs <output folder> <id>=<camera.json>[,<camera.json>...] ...
// Writes one picture per house: for each camera the photo, the house in grey daylight without snow and the house in the
// page, and below them the page at eye height from the street. A camera file names its photo in `picture`.
// With `street=` in place of an id, the picture has each whole photo beside the page, for data/streets.
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { inside } from '../../src/geo/polygon.js'
import { cropAround, nearOf } from './camera.js'
import { loadCity, measureHouse, readFronts } from './houses.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const PANEL = 900
const EYE = 1.68
/** Above this height the fog of the page hides the town. */
const AIR = 60

/** tools/evidence writes the pictures to a folder beside that of the cameras. A picture can also stand next to its camera. */
async function readCamera(path) {
  const camera = JSON.parse(await readFile(path, 'utf8'))
  const places = ['.', '../photos'].map((folder) => resolve(dirname(path), folder, camera.picture))
  return { ...camera, picture: places.find(existsSync) ?? places[0] }
}

/** The corners of the house at its foot and above its roof. */
function cornersOf(house) {
  const eave = Math.max(...house.walls.flatMap((w) => w.eaves.filter((y) => y < 60)), 6)
  return house.walls.flatMap(({ left: [x, z], soil }) => [[x, house.base + soil, z], [x, house.base + eave + 4, z]])
}

/** A place on the street in front of the longest described street wall, and the point to look at. */
function streetView(city, house, front) {
  const described = new Set(front?.walls?.map((w) => w.ringPoint))
  const walls = house.walls.map((w) => ({ ...w, score: w.length * (w.street ? 4 : 1) * (described.has(w.ringPoint) ? 4 : 1) })).filter((w) => !w.shared)
  const { left, right, normal, length, eaves } = walls.toSorted((a, b) => b.score - a.score)[0]
  const middle = left.map((v, i) => (v + right[i]) / 2)
  const spot = (d, along) => middle.map((v, i) => v + normal[i] * d + ((right[i] - left[i]) / length) * along)
  const free = (d) => [0.25, 0.5, 0.75, 1, 1.1].every((k) => city.buildings.every((b) => !inside(b.ring, ...spot(d * k, 0))))
  const distance = [16, 13, 10, 8, 6, 4].find(free) ?? 3
  const [x, z] = spot(distance, Math.min(5, length / 4))
  const up = Math.min(eaves[0] === 60 ? 8 : eaves[0], 14) * 0.45
  return { from: [x, city.terrain.ground(x, z) + EYE, z], to: [middle[0], house.base + up, middle[1]] }
}

const png = async (page, clip) => `data:image/png;base64,${(await page.screenshot({ clip })).toString('base64')}`

async function openPage(browser, url) {
  const page = await browser.newPage({ viewport: { width: PANEL, height: PANEL } })
  page.on('pageerror', (error) => console.error(error.message))
  await page.goto(url)
  await page.waitForSelector('body.ready', { timeout: 90_000 })
  return page
}

/** Draws the page once with the player at a place, and optionally through the camera of a photo. */
async function dusk(page, { view, camera, crop, near, width, height }) {
  await page.setViewportSize({ width, height })
  await page.evaluate(async ({ view, camera, crop, near }) => {
    const { aim } = await import('/tools/fronts/camera.js')
    const { tartu } = window
    const { walker } = tartu
    tartu.update ??= walker.update
    tartu.renderer.setAnimationLoop(null)
    walker.show(view)
    await tartu.tiles.load(view.from[0], view.from[2])
    walker.show(view)
    // The camera of a photo has a turn and a lens that the player cannot have.
    walker.update = camera ? () => aim(walker.camera, camera, crop, near) : tartu.update
    if (!camera) {
      walker.camera.clearViewOffset()
      Object.assign(walker.camera, { fov: 62, near: 0.12, far: 1000, aspect: innerWidth / innerHeight })
      walker.camera.up.set(0, 1, 0)
      walker.camera.updateProjectionMatrix()
    }
    tartu.ambient.jump()
    for (let i = 0; i < 90; i++) tartu.frame(0.016)
  }, { view, camera, crop, near })
  // One more frame in the same task as the picture, because the browser empties the canvas after it.
  return page.evaluate(() => {
    window.tartu.frame(0.016)
    return window.tartu.renderer.domElement.toDataURL('image/jpeg', 0.92)
  })
}

async function photo(sheet, { picture }, crop, width, height) {
  const data = `data:image/jpeg;base64,${(await readFile(picture)).toString('base64')}`
  await sheet.setViewportSize({ width, height })
  const k = width / crop.w
  await sheet.setContent(`<style>body{margin:0;overflow:hidden}img{position:absolute;left:${-crop.x * k}px;top:${-crop.y * k}px;transform-origin:0 0;transform:scale(${k})}</style><img src="${data}">`)
  await sheet.waitForFunction(() => document.images[0].complete)
  return png(sheet)
}

/** Whole photos beside the page through the same cameras. */
async function streetRows(page, sheet, paths) {
  const rows = []
  for (const path of paths) {
    const camera = await readCamera(path)
    const [x, , z] = camera.position
    const crop = { x: 0, y: 0, w: camera.width, h: camera.height }
    const [width, height] = [PANEL, Math.round((PANEL * crop.h) / crop.w)]
    const view = { from: [x, city.terrain.ground(x, z) + EYE, z], to: camera.target }
    rows.push([
      { label: `photo ${camera.id}, ${camera.date}`, src: await photo(sheet, camera, crop, width, height), width },
      { label: 'the page', src: await dusk(page, { view, camera, crop, near: 0.3, width, height }), width },
    ])
  }
  return rows
}

async function writeSheet(sheet, path, title, rows) {
  const figure = ({ label, src, width }) => `<figure style="width:${width}px"><img src="${src}" style="width:100%"><figcaption>${label}</figcaption></figure>`
  await sheet.setContent(`<style>body{margin:0;padding:8px;background:#fff;font:16px sans-serif;width:max-content}div{display:flex;gap:8px;margin-bottom:8px}figure{margin:0}h1{font-size:20px;margin:0 0 8px}</style><h1>${title}</h1>${rows.map((row) => `<div>${row.map(figure).join('')}</div>`).join('')}`)
  await sheet.waitForFunction(() => [...document.images].every((i) => i.complete))
  await writeFile(path, await sheet.locator('body').screenshot({ type: 'jpeg', quality: 88 }))
  console.log(path)
}

const [output, ...jobs] = process.argv.slice(2)
if (!jobs.length) throw new Error('Usage: node tools/fronts/compare.mjs <output folder> <id>=<camera.json>[,<camera.json>...] ...')
await mkdir(output, { recursive: true })
const fronts = Object.fromEntries(readFronts().map(({ front }) => [front.id, front]))
const city = loadCity(fronts)
const server = await createServer({ root, logLevel: 'silent', server: { host: '127.0.0.1', port: 5391, hmr: false, watch: null } })
let browser
try {
  await server.listen()
  const url = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] })
  const [day, page, sheet] = await Promise.all([openPage(browser, `${url}tools/fronts/daylight.html`), openPage(browser, url), browser.newPage()])
  for (const job of jobs) {
    const [id, cameras = ''] = job.split('=')
    if (id === 'street') {
      await writeSheet(sheet, join(output, 'street.jpg'), 'Photo and page', await streetRows(page, sheet, cameras.split(',')))
      continue
    }
    const house = measureHouse(city, Number(id), fronts[id])
    if (!house) throw new Error(`The map has no ordinary house with the id ${id}`)
    const corners = cornersOf(house)
    const at = [0, 1, 2].map((k) => (Math.min(...corners.map((c) => c[k])) + Math.max(...corners.map((c) => c[k]))) / 2)
    const view = streetView(city, house, fronts[id])
    const rows = []
    for (const path of cameras.split(',').filter(Boolean)) {
      const camera = await readCamera(path)
      const crop = cropAround(camera, corners)
      if (!crop) {
        console.error(`${path} does not show ${house.address}`)
        continue
      }
      const [width, height] = [PANEL, Math.round((PANEL * crop.h) / crop.w)]
      const near = camera.position[1] > AIR ? 300 : nearOf(camera, corners)
      await day.setViewportSize({ width, height })
      await day.evaluate((task) => window.draw(task), { camera, crop, near, width, height, at })
      const row = [
        { label: `photo ${camera.id}, ${camera.date}`, src: await photo(sheet, camera, crop, width, height), width },
        { label: 'daylight without snow', src: await png(day), width },
      ]
      const [x, y, z] = camera.position
      if (y < AIR) row.push({ label: 'the page', src: await dusk(page, { view: { from: [x, city.terrain.ground(x, z) + EYE, z], to: at }, camera, crop, near, width, height }), width })
      rows.push(row)
    }
    const [width, height] = [1360, 765]
    rows.push([{ label: 'the page from the street', src: await dusk(page, { view, width, height }), width }])
    await writeSheet(sheet, join(output, `${id}.jpg`), `${house.address}, ${id}`, rows)
  }
} finally {
  await browser?.close()
  await server.close()
}
