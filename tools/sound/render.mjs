// node tools/sound/render.mjs <output directory> [places]
// A place can be a name with one part of the mixer, for example choirWalk:Concerts.
// Renders places of the city with the real mixer in Chrome, faster than real time, and writes WAV files and their levels.
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const [output, ...wanted] = [resolve(process.argv[2]), ...process.argv.slice(3)]
const RATE = 48000
/** Seconds of the places that need more or less than 20. */
const SECONDS = { busRide: 30, musicianWalk: 41, choirWalk: 30, choirToMarket: 48 }

/** Runs in the page. Returns the levels of a place and its samples as base64. */
async function render({ name, seconds, rate, only: part }) {
  const { Mixer } = await import('/src/sound/Mixer.js')
  const { decode, unpack } = await import('/src/sound/pack.js')
  const { place } = await import('/src/square/layout.js')
  const { Feet } = await import('/src/fourLegs/Feet.js')
  const { GAIT } = await import('/src/carriage/horse/Horse.js')
  const { city, people } = window.tartu
  const context = new OfflineAudioContext(2, seconds * rate, rate)
  const sounds = await decode(context, unpack(await (await fetch('./sound.bin')).arrayBuffer()))
  const mixer = new Mixer(context, sounds, city)
  mixer.fade(1, 0.01)

  const bus = (key, x, z, more) => ({ key, kind: 'bus', x, y: 0, z, speed: 0, doors: 0, inside: false, ...more })
  const crowd = people.cast.people
  // Each place: where the player starts, the way in m/s, and what drives there at a time.
  const [mx, mz] = place(82, -0.3)
  const [sx, sz] = [-10, -37]
  const PLACES = {
    market: { at: [mx, mz], yaw: 1.9 },
    marketWalk: { at: place(100, 0), to: place(40, 0), speed: 1.9 },
    // Only the voices: the player turns once on the spot, and walks across the whole square.
    voicesTurn: { at: [mx, mz], yaw: 0, turn: Math.PI / 10, only: 'Crowd' },
    voicesWalk: { at: place(125, 0), to: place(0, 0), speed: 6.25, only: 'Crowd' },
    streetWalk: { at: [sx, sz], to: [-54, -177], speed: 1.9 },
    streetRun: { at: [sx, sz], to: [-54, -177], speed: 5.2 },
    quietStreet: { at: [-122, -152], yaw: 0 },
    river: { at: [160, -61], yaw: -1.5 },
    flight: { at: [215, -122], to: [-200, 0], speed: 24, height: 46 },
    busPasses: { at: [230, -400], yaw: 0, vehicles: (t) => [bus('a', 224, -480 + 11 * t, { speed: 11 })] },
    busRide: { at: [230, -400], yaw: 0, seat: true, vehicles: (t) => [bus('a', 230, -400, { inside: true, speed: t < 4 ? 0 : t < 18 ? Math.min(12, (t - 4) * 1.1) : Math.max(0, 12 - (t - 18) * 2), doors: Math.max(0, Math.min(1, t < 3 ? 1 - (t - 1) / 1.4 : (t - 25) / 1.4)) })] },
    // A walk past the violinist on Küüni and past the choir, a walk from the choir to the market, and one turn before the choir.
    musicianWalk: { at: [92, 121], to: [146, 184], speed: 2, concert: { id: 'musician', at: [115.7, 158.9], from: 8 } },
    choirWalk: { at: [-20, 34], to: [-37, -22], speed: 1.9, concert: { id: 'choir', at: [-29.7, 6], from: 8 } },
    choirToMarket: { at: place(-26, 12), to: place(66, 0), speed: 1.9, concert: { id: 'choir', at: [-29.7, 6], from: 8 } },
    choirTurn: { at: [-21, 1], yaw: 0, turn: Math.PI / 10, concert: { id: 'choir', at: [-29.7, 6], from: 8 } },
    // The horse walks past the player on stone and on snow.
    horseOnStone: { at: [sx, sz], yaw: 0, horse: 'paving' },
    horseOnSnow: { at: [sx, sz], yaw: 0, horse: 'snow' },
    bell: { at: [-180, -284.8], yaw: -1.5, late: 30 },
    worst: { at: [mx, mz], yaw: 1.9, late: 30, vehicles: (t) => [0, 1, 2, 3].map((k) => bus(`${k}`, mx + 3 + k, mz + 3, { speed: 12, doors: (t * 0.7 + k * 0.2) % 1 })) },
  }
  const { at, to, speed = 0, yaw, height = 0, seat = null, vehicles = () => [], late = 0, turn = 0, only = part, concert: scene, horse } = PLACES[name]
  const music = scene && window.tartu.scenes.start(scene.id, scene.at).walkers.story.concert
  if (music) music.at = scene.from
  let [x, z] = at
  const length = to ? Math.hypot(to[0] - x, to[1] - z) : 1
  const dir = to ? [(to[0] - x) / length, (to[1] - z) / length] : [0, 0]
  const walker = { x, z, y: 0, floor: 0, yaw: yaw ?? Math.atan2(-dir[0], -dir[1]), stride: 0, free: height > 0, seat, speed: { x: dir[0] * speed, z: dir[1] * speed } }
  mixer.t = mixer.parts[3].time = late
  if (only) mixer.parts = mixer.parts.filter((p) => p.constructor.name === only)
  if (only) mixer.steps.update = () => {}
  let t = 0
  const feet = new Feet(GAIT)
  let steps = []
  const carriage = () => {
    const now = steps
    steps = []
    return { x: at[0] - 18 + 1.8 * t, y: walker.floor + 0.6, z: at[1] - 3, v: 1.8, floor: horse, steps: now }
  }
  const step = (dt) => {
    t += dt
    feet.update(1.8 * dt, dt)
    steps = [...steps.map((ago) => ago + dt), ...feet.landed.map(() => 0)].slice(-4)
    walker.x += walker.speed.x * dt
    walker.z += walker.speed.z * dt
    walker.yaw += turn * dt
    walker.stride += (speed * dt * Math.PI * 2) / 1.5
    walker.floor = city.terrain.walk(walker.x, walker.z, walker.floor || 60)
    walker.y = walker.floor + 1.68 + height
    music?.update(dt)
    mixer.update(dt, { walker, people: () => crowd, carriage: horse && carriage, concerts: () => (music ? [music] : []), vehicles: () => vehicles(t).map((v) => ({ ...v, y: walker.y - 0.7 })) })
  }
  step(0.02)
  // The recordings that are loaded near their place arrive before the first sample.
  await new Promise((done) => setTimeout(done, 1500))
  for (let k = 1; k < seconds * 50; k++) context.suspend(k / 50).then(() => { step(0.02); return context.resume() })
  const buffer = await context.startRendering()
  const [left, right] = [0, 1].map((c) => buffer.getChannelData(c))
  const pcm = new Int16Array(left.length * 2)
  const from = rate
  let [peak, sum, jump] = [0, 0, 0]
  const parts = []
  for (let i = 0; i < left.length; i++) {
    pcm[2 * i] = Math.round(Math.max(-1, Math.min(1, left[i])) * 32767)
    pcm[2 * i + 1] = Math.round(Math.max(-1, Math.min(1, right[i])) * 32767)
    if (i < from) continue
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
    jump = Math.max(jump, Math.abs(left[i] - left[i - 1]))
    sum += (left[i] ** 2 + right[i] ** 2) / 2
    if ((i - from) % rate === rate - 1) {
      parts.push(sum)
      sum = 0
    }
  }
  const dB = (power) => Math.round(100 * Math.log10(power + 1e-12)) / 10
  const bytes = new Uint8Array(pcm.buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return { name, peak: Math.round(peak * 1000) / 1000, jump: Math.round(jump * 1000) / 1000, rms: dB(parts.reduce((a, b) => a + b, 0) / parts.length / rate), quietest: dB(Math.min(...parts) / rate), loudest: dB(Math.max(...parts) / rate), pcm: btoa(text) }
}

/** Runs in the page. How exactly the part before a loop equals its end, in dB, and the step at the join against the usual one. */
async function joins() {
  const { decode, unpack } = await import('/src/sound/pack.js')
  const context = new OfflineAudioContext(1, 1, 48000)
  const start = performance.now()
  const sounds = await decode(context, unpack(await (await fetch('./sound.bin')).arrayBuffer()))
  const report = { decodeMs: Math.round(performance.now() - start) }
  for (const [name, { buffer, loop }] of sounds) {
    if (!loop) continue
    const x = buffer.getChannelData(0)
    const [a, b] = loop.map((s) => Math.round(s * buffer.sampleRate))
    let [same, apart, usual] = [0, 0, 0]
    for (let i = -2000; i < 2000; i++) {
      same += x[a + i] ** 2
      apart += (x[a + i] - x[b + i]) ** 2
      usual = Math.max(usual, Math.abs(x[a + i] - x[a + i - 1]))
    }
    report[name] = { likeness: Math.round(10 * Math.log10(same / apart)), joinStep: Math.abs(x[a] - x[b - 1]).toFixed(4), usualStep: usual.toFixed(4) }
  }
  return report
}

function wav(pcm) {
  const head = Buffer.alloc(44)
  head.write('RIFF', 0)
  head.writeUInt32LE(36 + pcm.length, 4)
  head.write('WAVEfmt ', 8)
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20)
  head.writeUInt16LE(2, 22)
  head.writeUInt32LE(RATE, 24)
  head.writeUInt32LE(RATE * 4, 28)
  head.writeUInt16LE(4, 32)
  head.writeUInt16LE(16, 34)
  head.write('data', 36)
  head.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([head, pcm])
}

await mkdir(output, { recursive: true })
const server = await createServer({ root: fileURLToPath(new URL('../..', import.meta.url)), logLevel: 'warn', server: { host: '127.0.0.1', port: 5391, hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] })
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  page.on('pageerror', (error) => console.log('page error:', error.message))
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('body.ready', { timeout: 60_000 })
  await page.evaluate(() => window.tartu.arrival)
  await page.evaluate(() => window.tartu.renderer.setAnimationLoop(null))
  console.log(await page.evaluate(joins))
  const names = wanted.length ? wanted : ['market', 'marketWalk', 'voicesTurn', 'voicesWalk', 'streetWalk', 'streetRun', 'quietStreet', 'river', 'flight', 'busPasses', 'busRide', 'bell', 'worst']
  const reports = []
  for (const wish of names) {
    const [name, only] = wish.split(':')
    const report = await page.evaluate(render, { name, seconds: SECONDS[name] ?? 20, rate: RATE, only })
    const { pcm, ...rest } = report
    await writeFile(join(output, `${wish.replace(':', '-')}.wav`), wav(Buffer.from(pcm, 'base64')))
    reports.push({ ...rest, name: wish })
  }
  console.table(reports)
  const market = []
  for (const only of ['Crowd', 'Air', 'Music']) {
    const { pcm, ...rest } = await page.evaluate(render, { name: 'market', seconds: 20, rate: RATE, only })
    market.push({ only, ...rest })
  }
  console.table(market)
} finally {
  await browser.close()
  await server.close()
}
