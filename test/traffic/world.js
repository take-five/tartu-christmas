import { Fleet } from '../../src/bus/Fleet.js'
import { Timetable } from '../../src/bus/Timetable.js'
import { connect } from '../../src/people/network.js'
import { PathPool } from '../../src/people/paths.js'
import { Road, covers } from '../../src/people/Road.js'
import { rng } from '../../src/random.js'
import { GateFinder, gatePlaces } from '../../src/traffic/gates.js'
import { Signals } from '../../src/traffic/Signals.js'
import { Streets } from '../../src/traffic/Streets.js'
import { Traffic } from '../../src/traffic/Traffic.js'
import { steadyClock } from '../clock.js'
import { rides, tracks } from '../bus/rides.js'
import { readPaths } from '../town/paths.js'
import { index, loadTown, read } from '../town/town.js'

const START = 16 * 3600 + 50 * 60
const clips = { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2, speed: 0 } }
const cast = { choose: () => ({ character: { clips }, acts: { walk: 'walk', idle: 'idle', talk: 'idle' }, scale: 1 }) }

/** Cars, buses, lights and people around a place [x, z]. `each(world, seconds)` runs after every tenth of a second. */
export function runCity([x, z], seconds, each, { limit = 150, seed = 3 } = {}) {
  const data = read('traffic')
  const city = loadTown(...index.chunks.filter(([cx, cz]) => Math.hypot((cx + 0.5) * 768 - x, (cz + 0.5) * 768 - z) < 1300))
  const network = connect([...city.town.chunks.values()].flatMap(({ cx, cz }) => readPaths(cx, cz, city.terrain)))
  const streets = new Streets(data)
  const signals = new Signals(data.plans)
  const finder = new GateFinder(gatePlaces(streets))
  const ways = tracks.map((track) => ({ ...track, gates: finder.along(track) }))
  const fleet = new Fleet(new Timetable(rides), (k) => ways[k], { signals })
  const traffic = new Traffic(streets, signals, { seed: 21 + seed, now: steadyClock() })
  const pool = new PathPool({ network, walk: city.terrain.walk, cast, limit, random: rng(seed) })
  const road = pool.strollers.road = new Road({ traffic, signals, plans: data.plans })
  pool.strollers.covered = (px, pz) => road.vehicles.find((v) => covers(v, px, pz))
  fleet.start(START)
  const world = { traffic, fleet, signals, pool, road, data, streets, city }
  for (let k = 0; k < seconds * 10; k++) {
    const crowd = pool.people.map((p) => ({ x: p.x, z: p.z, yields: !p.street }))
    fleet.step(0.1, { guests: traffic.cars, obstacles: crowd.map((o) => ({ ...o, r: 0.1 })) })
    signals.clock = fleet.clock
    traffic.buses = fleet.buses.filter(({ place }) => Math.hypot(place.x - x, place.z - z) < 560)
    traffic.obstacles = crowd.map((o) => ({ ...o, r: 0.2 }))
    traffic.claims = road.claimsOf(pool.people)
    // At once, because the number of steps in a frame depends on the speed of the computer.
    if (!k) traffic.fill(x, z)
    traffic.update(0.1, x, z)
    road.vehicles = [...traffic.buses, ...traffic.cars]
    pool.update(0.1, { x, z }, () => false)
    each(world, k / 10)
  }
  return world
}
