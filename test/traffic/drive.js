import { Fleet } from '../../src/bus/Fleet.js'
import { Timetable } from '../../src/bus/Timetable.js'
import { GateFinder, gatePlaces } from '../../src/traffic/gates.js'
import { Signals } from '../../src/traffic/Signals.js'
import { Streets } from '../../src/traffic/Streets.js'
import { Traffic } from '../../src/traffic/Traffic.js'
import { steadyClock } from '../clock.js'
import { rides, tracks } from '../bus/rides.js'
import { read } from '../town/town.js'

const START = 16 * 3600 + 50 * 60

/** Cars and buses around a place, without people. `each(world)` runs after every tenth of a second. Each seed has other cars, and buses of another time. */
export function driveAround([x, z], seconds, each, { seed = 0 } = {}) {
  const data = read('traffic')
  const streets = new Streets(data)
  const signals = new Signals(data.plans)
  const finder = new GateFinder(gatePlaces(streets))
  const ways = tracks.map((track) => ({ ...track, gates: finder.along(track) }))
  const fleet = new Fleet(new Timetable(rides), (k) => ways[k], { signals })
  const traffic = new Traffic(streets, signals, { seed: 24 + seed, now: steadyClock() })
  fleet.start(START + seed * 157)
  const world = { traffic, fleet, signals, streets, data }
  for (let k = 0; k < seconds * 10; k++) {
    fleet.step(0.1, { guests: traffic.cars })
    signals.clock = fleet.clock
    traffic.buses = fleet.buses.filter(({ place }) => Math.hypot(place.x - x, place.z - z) < 560)
    // At once, because the number of steps in a frame depends on the speed of the computer.
    if (!k) traffic.fill(x, z)
    traffic.update(0.1, x, z)
    each({ ...world, seconds: k / 10 })
  }
  return world
}
