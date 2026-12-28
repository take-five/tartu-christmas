// node tools/sound/globe.mjs <output directory> [places]
// Renders places of the snow globe with the real mixer in Chrome and writes WAV files, their levels and the cost. It needs no picture, so it does not use the graphics card.
import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { wav } from './wav.mjs'

const [output, ...wanted] = [resolve(process.argv[2]), ...process.argv.slice(3)]
const RATE = 48000

/** Runs in the page once: the town, and the sounds of both worlds. */
async function open(rate) {
  const { decode, unpack } = await import('/src/sound/pack.js')
  const { City } = await import('/src/city/City.js')
  const { pageCity } = await import('/src/globe/city.js')
  const { globeSounds } = await import('/src/globe/sound/globeSounds.js')
  const [map, fronts, streets] = await Promise.all(['city', 'fronts', 'streets'].map(async (name) => (await fetch(`/${name}.json`)).json()))
  const heights = await (await fetch('/heights.bin')).arrayBuffer()
  const source = () => ({ ...structuredClone(map), fronts: structuredClone(fronts), streets: structuredClone(streets) })
  const context = new OfflineAudioContext(2, 1, rate)
  const recorded = await decode(context, unpack(await (await fetch('/sound.bin')).arrayBuffer()))
  const start = performance.now()
  let [last, longest] = [start, 0]
  const watch = setInterval(() => { longest = Math.max(longest, performance.now() - last); last = performance.now() }, 1)
  const made = await globeSounds({}).prepare(context)
  clearInterval(watch)
  window.world = { city: new City(source(), heights), globe: pageCity(source(), heights), recorded, sounds: new Map([...recorded, ...made]) }
  const bytes = [...made.values()].reduce((sum, { buffer }) => sum + buffer.length * buffer.numberOfChannels * 4, 0)
  return { 'worker ms': Math.round(performance.now() - start), 'longest pause of the page ms': Math.round(longest), 'MB of samples': Math.round(bytes / 1e5) / 10 }
}

/** Runs in the page. */
async function render({ name, rate }) {
  const { Mixer } = await import('/src/sound/Mixer.js')
  const { globeSounds } = await import('/src/globe/sound/globeSounds.js')
  const { CHOIR, FIDDLE } = await import('/src/globe/sound/pieces.js')
  const { LAYERS } = await import('/src/globe/sound/turn.js')
  const { Wake } = await import('/src/globe/wake/Wake.js')
  const { Performance } = await import('/src/scenes/music/Performance.js')
  const { rng } = await import('/src/random.js')
  const { RINK, place } = await import('/src/square/layout.js')
  const { BRAZIERS } = await import('/src/globe/square/plan.js')
  const { world } = window
  const near = place(BRAZIERS[1].u, BRAZIERS[1].v + 2.5)
  const rink = place(RINK.u + 6, RINK.v + 8)
  const { STAGES } = await import('/src/globe/wake/stages.js')
  const { WAY } = await import('/src/globe/path/way.js')
  const ids = STAGES.map(({ id }) => id)
  const before = (id) => JSON.stringify(ids.slice(0, ids.indexOf(id)))
  const [ALL, SQUARE] = [JSON.stringify(ids), before('ruutli')]
  const choir = { piece: CHOIR, at: [-29.7, 6], near: 9, reach: 85, loudness: 0.42 }
  const PLACES = {
    frozen: { at: near, seconds: 45 },
    // Each place of the way at the moment of its press.
    ...Object.fromEntries(ids.map((id) => [id, { at: WAY[id].at(-1), seconds: id === 'ruins' ? 60 : 30, ring: 2, kept: before(id) }])),
    bell: { at: place(-20, 4), seconds: 60, ring: 2, kept: before('square') },
    market: { at: near, seconds: 60, kept: SQUARE },
    all: { at: near, seconds: 60, kept: ALL },
    tune: { at: near, seconds: 60, kept: ALL, only: ['MusicBox'] },
    ...Object.fromEntries(LAYERS.map((layer) => [layer, { at: near, seconds: 40, kept: ALL, only: ['MusicBox'], layer }])),
    things: { at: near, seconds: 40, kept: ALL, only: ['Things'] },
    air: { at: near, seconds: 20, only: ['GlobeAir'] },
    figures: { at: near, seconds: 60, kept: ALL, only: ['Figures'] },
    rink: { at: rink, seconds: 30, kept: SQUARE },
    choir: { at: place(-22, 6), seconds: 50, kept: SQUARE, concert: choir },
    fiddle: { at: [115.7, 164], seconds: 60, kept: ALL, concert: { piece: FIDDLE, at: [115.7, 158.9], near: 5, reach: 70, loudness: 0.4 } },
    // The toy comes from the left, waits for two seconds in front of the player and drives on.
    tractor: { at: near, seconds: 30, kept: SQUARE, tractor: true },
    tractorAlone: { at: near, seconds: 30, kept: SQUARE, tractor: true, only: ['ToyTractor'] },
    church: { at: [-180, -284.8], seconds: 30, kept: ALL, late: 30 },
    flight: { at: [160, -61], seconds: 20, kept: ALL, height: 46, speed: 24 },
    worst: { at: place(-22, 6), seconds: 30, ring: 2, kept: before('square'), concert: { ...choir, from: 1 }, height: 46, speed: 24 },
    // The city at the same place, to compare the levels and the cost.
    city: { at: near, seconds: 30, isCity: true },
  }
  const { at, seconds, kept = null, ring, only, layer, concert, late = 0, height = 0, speed = 0, isCity, tractor } = PLACES[name]
  const context = new OfflineAudioContext(2, seconds * rate, rate)
  // The page plays nothing while its audio stands still, and this one stands still at each step.
  Object.defineProperty(context, 'state', { value: 'running' })
  const wake = new Wake({ read: () => kept, write() {} })
  const isStill = isCity ? undefined : (x, z) => !wake.isAwake(x, z)
  const city = isCity ? world.city : world.globe
  const started = performance.now()
  const mixer = new Mixer(context, isCity ? world.recorded : world.sounds, city, { isStill, createParts: isCity ? undefined : globeSounds(wake).createParts })
  const making = performance.now() - started
  mixer.fade(1, 0.01)
  mixer.t = mixer.bell.time = late
  if (only) mixer.parts = mixer.parts.filter((part) => only.includes(part.constructor.name))
  if (layer) for (const [key, desk] of Object.entries(mixer.parts[0].desk)) if (key !== layer) desk.gain.value = 0
  const [x, z] = at
  const y = city.terrain.walk(x, z, 60)
  const person = (id, age, dx, dz, more) => ({ x: x + dx, y, z: z + dz, kind: 'stand', character: { id, age }, ...more })
  const people = [person('m1', 'adult', 2, 1), person('c1', 'child', -1.5, 1.6), person('m7', 'adult', -2.5, -1), person('w4', 'adult', 3, -2), person('c3', 'child', 0.5, 3), person('w6', 'adult', -4, 2)]
  const skaters = name !== 'rink' ? [] : [0, 1, 2].map((k) => person('m8', 'adult', 0, 0, { kind: 'skate', speed: 2.2, a: k * 2, acts: { skate: 's' }, motion: { clip: 's', time: k * 0.4 }, character: { id: 'm8', clips: { s: { duration: 1.5 } } } }))
  const music = concert && Object.assign(new Performance(concert.piece, concert, { random: rng(1), first: [0, 0], pause: [99, 99] }), { x: concert.at[0], y: y + 1.6, z: concert.at[1], at: null, left: concert.from ?? 1 })
  const walker = { x, z, y: y + 1.68 + height, floor: y, yaw: 0, stride: 0, free: height > 0, seat: null, speed: { x: speed, z: 0 } }
  const toy = { key: 'tractor', kind: 'tractor', x: x - 16, y: y + 0.9, z: z - 2, speed: 1.25 }
  let [t, longest, busy] = [0, 0, 0]
  const step = (dt) => {
    t += dt
    const from = performance.now()
    if (ring && t >= ring && t - dt < ring) wake.ring(wake.asleep[0])
    wake.update(dt)
    music?.update(dt)
    for (const p of skaters) {
      p.a += (dt * p.speed) / 9
      p.motion.time = (p.motion.time + dt) % 1.5
      ;[p.x, p.z] = place(RINK.u + Math.cos(p.a) * 9.5, RINK.v + Math.sin(p.a) * 8)
    }
    toy.speed = Math.max(0, Math.min(1.25, toy.speed + (t > 12 && t < 15 ? -1.6 : 0.45) * dt))
    toy.x += toy.speed * dt
    mixer.update(dt, { walker, people: () => [...people, ...skaters].filter((p) => !isStill?.(p.x, p.z)), vehicles: () => (tractor ? [toy] : []), concerts: () => (music ? [music] : []), time: () => late + t })
    const took = performance.now() - from
    busy += took
    if (t > 0.3) longest = Math.max(longest, took)
  }
  step(0.02)
  for (let k = 1; k < seconds * 10; k++) context.suspend(k / 10).then(() => { step(0.1); return context.resume() })
  const begin = performance.now()
  busy = 0
  const buffer = await context.startRendering()
  const cost = performance.now() - begin - busy
  const [left, right] = [0, 1].map((c) => buffer.getChannelData(c))
  const pcm = new Int16Array(left.length * 2)
  let [peak, sum, jump] = [0, 0, 0]
  const parts = []
  for (let i = 0; i < left.length; i++) {
    pcm[2 * i] = Math.round(Math.max(-1, Math.min(1, left[i])) * 32767)
    pcm[2 * i + 1] = Math.round(Math.max(-1, Math.min(1, right[i])) * 32767)
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
    if (i) jump = Math.max(jump, Math.abs(left[i] - left[i - 1]), Math.abs(right[i] - right[i - 1]))
    sum += (left[i] ** 2 + right[i] ** 2) / 2
    if (i % rate === rate - 1) {
      parts.push(sum / rate)
      sum = 0
    }
  }
  const dB = (power) => Math.round(100 * Math.log10(power + 1e-12)) / 10
  const bytes = new Uint8Array(pcm.buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  const round = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n
  return { name, peak: round(peak, 3), jump: round(jump, 3), rms: dB(parts.reduce((a, b) => a + b, 0) / parts.length), quietest: dB(Math.min(...parts)), loudest: dB(Math.max(...parts)), 'audio % of a core': round(cost / seconds / 10, 2), 'make ms': round(making), 'longest update ms': round(longest), pcm: btoa(text) }
}

await mkdir(output, { recursive: true })
const server = await createServer({ root: fileURLToPath(new URL('../..', import.meta.url)), cacheDir: join(tmpdir(), 'tartu-sound-vite'), logLevel: 'warn', worker: { format: 'es' }, server: { host: '127.0.0.1', port: 5397, hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] })
try {
  const page = await browser.newPage()
  page.on('pageerror', (error) => console.log('page error:', error.message))
  // A page of the server without the town in it.
  await page.route('**/empty.html', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.goto(`${server.resolvedUrls.local[0]}empty.html`)
  console.log(await page.evaluate(open, RATE))
  const reports = []
  for (const name of wanted.length ? wanted : ['frozen', 'bell', 'lantern', 'finale', 'square', 'all', 'music', 'box', 'celesta', 'strings', 'bells', 'pad', 'things', 'air', 'figures', 'rink', 'choir', 'fiddle', 'tractor', 'tractorAlone', 'church', 'flight', 'worst', 'city']) {
    const { pcm, ...rest } = await page.evaluate(render, { name, rate: RATE })
    await writeFile(join(output, `${name}.wav`), wav(Buffer.from(pcm, 'base64'), RATE))
    reports.push(rest)
  }
  console.table(reports)
} finally {
  await browser.close()
  await server.close()
}
