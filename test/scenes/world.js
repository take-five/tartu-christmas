import { cityColliders } from '../../src/city/paths.js'
import { Road, covers } from '../../src/people/Road.js'
import { connect } from '../../src/people/network.js'
import { clearInCity } from '../../src/people/obstacles.js'
import { Signals } from '../../src/traffic/Signals.js'
import { Streets } from '../../src/traffic/Streets.js'
import { Traffic } from '../../src/traffic/Traffic.js'
import { steadyClock } from '../clock.js'
import { centrePaths } from '../town/paths.js'
import { loadTown, read } from '../town/town.js'

/** The real centre with its paths, streets and obstacles. */
export function loadCentre() {
  const city = loadTown([0, 0], [-1, 0], [0, -1], [-1, -1])
  const { walk } = city.terrain
  const network = connect(centrePaths(city.terrain))
  const data = read('traffic')
  const streets = new Streets(data)
  const signals = new Signals(data.plans)
  const traffic = new Traffic(streets, signals, { seed: 5, now: steadyClock() })
  const road = new Road({ traffic, signals, plans: data.plans })
  // A body in the crowd needs 0.4 m. Shoulders may come nearer to a wall for a moment.
  const colliders = cityColliders(city)
  const free = clearInCity(city, colliders, 0.25)
  /** For things that people carry. */
  const narrow = clearInCity(city, colliders, 0.02)
  const covered = (x, z) => road.vehicles.find((v) => covers(v, x, z))
  return { city, walk, network, road, signals, traffic, free, narrow, covered, crossingsOn: (edge) => road.along(edge) }
}
