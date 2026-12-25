// Prints how long cars and buses wait at each crossing, from a simulation without a browser.
// Usage: node tools/traffic/waits.mjs [centre|ring|town|x,z] [minutes] [seeds] [processes]
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { Faults } from '../../test/traffic/Faults.js'
import { Waits, summary } from '../../test/traffic/Waits.js'
import { Streets } from '../../src/traffic/Streets.js'
import { driveAround } from '../../test/traffic/drive.js'
import { read } from '../../test/town/town.js'

const self = fileURLToPath(import.meta.url)
const run = promisify(execFile)
const RIIA_TURU = [381, 239]
/** The roundabouts of the ring road have no lights. */
const LOUNAKESKUS = [-2300, 2300]
/** Cars are simulated within 480 m of a place, and the crossings that count are nearer than this. */
const NEAR = 330

/** Places that have each crossing with lights nearby. */
function places() {
  let left = read('traffic').plans.map(({ at }) => at.map((v) => v / 10))
  const out = [RIIA_TURU, LOUNAKESKUS]
  const isFar = ([x, z]) => ([a, b]) => Math.hypot(a - x, b - z) > NEAR
  for (left = left.filter(isFar(RIIA_TURU)); left.length;) {
    const best = left.toSorted((a, b) => left.filter(isFar(a)).length - left.filter(isFar(b)).length)[0]
    out.push(best)
    left = left.filter(isFar(best))
  }
  return out
}

function simulate([x, z], minutes, seed) {
  let [waits, frames] = [null, 0]
  const faults = new Faults()
  let last = null
  driveAround([x, z], minutes * 60, (world) => {
    waits ??= new Waits(world)
    faults.lookForReds(world.traffic, world.signals)
    if (frames++ % 5 === 0) {
      waits.look(world.traffic, 0.5)
      faults.lookForTouches(world.traffic)
    }
    last = world
  }, { seed })
  const { list, queues, deadlocks } = waits.finish()
  return { place: [x, z], seed, list, queues: [...queues], deadlocks: [...deadlocks.values()], touches: [...faults.touches.values()], reds: [...faults.reds.values()], cars: last.traffic.cars.length, cpu: process.cpuUsage().user / 1e6 }
}

if (process.argv[2] === 'one') {
  const [x, z, minutes, seed] = process.argv.slice(3).map(Number)
  console.log(JSON.stringify(simulate([x, z], minutes, seed)))
} else {
  const [area = 'centre', minutes = 30, seeds = 3, processes = 4] = process.argv.slice(2)
  const { plans } = read('traffic')
  const jobs = (area === 'town' ? places() : [area === 'ring' ? LOUNAKESKUS : area === 'centre' ? RIIA_TURU : area.split(',').map(Number)]).flatMap((place) => Array.from({ length: Number(seeds) }, (_, seed) => [...place, minutes, seed]))
  const results = []
  await Promise.all(Array.from({ length: Number(processes) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { stdout } = await run(process.execPath, [self, 'one', ...job.map(String)], { maxBuffer: 1e9 })
      results.push(JSON.parse(stdout))
    }
  }))
  const by = Map.groupBy(results.flatMap((r) => r.list), (w) => w.at)
  const queueOf = (at) => {
    const found = results.flatMap((r) => r.queues.filter(([key]) => String(key) === String(at)).map(([, q]) => q))
    return found.length ? { mean: Math.max(...found.map((q) => q.mean)), most: Math.max(...found.map((q) => q.most)) } : { mean: 0, most: 0 }
  }
  const text = ({ count, mean, most95, most }) => `${String(count).padStart(6)} ${mean.toFixed(1).padStart(6)} ${most95.toFixed(0).padStart(5)} ${most.toFixed(0).padStart(5)}`
  const row = (name, list, queue) => console.log(`${name.padEnd(26)} | ${text(summary(list.filter((w) => w.kind === 'car')))} | ${text(summary(list.filter((w) => w.kind === 'bus')))} | ${queue ? `${queue.mean.toFixed(1).padStart(5)} ${String(queue.most).padStart(4)}` : ''}`)
  console.log(`${'crossing'.padEnd(26)} | ${'cars   mean  95 %  most'.padStart(24)} | ${'buses   mean  95 %  most'.padStart(24)} | queue most`)
  const network = new Streets(read('traffic'))
  const place = (at) => (typeof at === 'number' ? plans[at].at.map((v) => v / 10) : network.ends.get(Number(at.slice(1)))[0].points[0]).map(Math.round).join()
  const rows = [...by].filter(([, list]) => list.length > 20).sort(([, a], [, b]) => summary(b).mean - summary(a).mean)
  for (const [at, list] of rows.slice(0, 45)) row(`${at} at ${place(at)}`, list, queueOf(at))
  row('all with lights', results.flatMap((r) => r.list.filter((w) => typeof w.at === 'number')))
  row('all', results.flatMap((r) => r.list))
  const deadlocks = results.flatMap((r) => r.deadlocks.map((d) => ({ ...d, seed: r.seed })))
  console.log('stood longer than 200 s:', deadlocks.length, deadlocks.slice(0, 12).map((d) => `${d.kind} ${Math.round(d.x)},${Math.round(d.z)} ${Math.round(d.blocked)} s (seed ${d.seed}, crossing ${d.at})`))
  for (const name of ['touches', 'reds']) console.log(name, results.reduce((sum, r) => sum + r[name].length, 0), results.flatMap((r) => r[name].map((f) => `${f} (seed ${r.seed}, place ${r.place})`)).slice(0, 60))
  console.log('cars', results.map((r) => r.cars).join(), 'processor seconds', results.map((r) => r.cpu.toFixed(0)).join())
}
