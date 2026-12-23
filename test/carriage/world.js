import { Carriage } from '../../src/carriage/Carriage.js'
import { Cast } from '../../src/people/cast.js'
import { Crowd } from '../../src/people/crowd.js'
import { PathPool } from '../../src/people/paths.js'
import { covers } from '../../src/people/Road.js'
import { rng } from '../../src/random.js'
import { cityColliders } from '../../src/city/paths.js'
import { loadCentre } from '../scenes/world.js'

const clips = { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2, speed: 0 }, skate: { row: 92, frames: 60, duration: 2, speed: 2.4 } }
const character = (age) => ({ id: age, age, clips, acts: { walk: ['walk'], idle: ['idle'], skate: ['skate'] } })
const centre = loadCentre()
const colliders = cityColliders(centre.city)

/**
 * The carriage among the people and the cars of the centre. `each(world, seconds)` runs after every tenth of a second.
 * The player is somebody who sits in the carriage, or `player(world)` tells their place.
 */
export function drive(seconds, each, { seed = 3, limit = 150, player } = {}) {
  const { city, walk, network, road, signals, traffic, narrow } = centre
  const cast = new Cast([character('adult'), character('child')], rng(seed))
  const pool = new PathPool({ network, walk, cast, limit, random: rng(seed) })
  const visitors = new Crowd({ vendors: [], colliders, ground: city.terrain.ground, walk }, cast)
  pool.strollers.road = road
  pool.strollers.covered = (x, z) => road.vehicles.find((v) => covers(v, x, z))
  const isOpen = (x, z) => narrow(x, z, walk(x, z, 1e3))
  const carriage = new Carriage(city.terrain, { isOpen })
  const world = { carriage, pool, traffic, visitors, city }
  let t = 0
  const step = (dt) => {
    const eye = player ? player(world) : { x: carriage.place.x, z: carriage.place.z }
    const people = [...pool.people, ...visitors.people]
    signals.clock = 60000 + t
    traffic.guests = carriage.bodies
    traffic.obstacles = pool.people.map((p) => ({ x: p.x, z: p.z, r: 0.2, yields: !p.street }))
    traffic.claims = road.claimsOf(pool.people)
    traffic.update(dt, eye.x, eye.z)
    carriage.update(dt, { people, player: player ? eye : null, vehicles: traffic.cars, claims: traffic.claims })
    road.vehicles = [...traffic.cars, ...carriage.bodies]
    visitors.update(t, dt, player ? eye : { x: 1e6, z: 1e6 })
    pool.update(dt, player ? eye : { ...eye, x: eye.x + 1e-3 }, () => false, visitors.people)
    t += dt
  }
  for (let k = 0; k < 100; k++) step(0.1)
  for (let k = 0; k < seconds * 10; k++) {
    step(0.1)
    if (each(world, k / 10) === false) break
  }
  return world
}
