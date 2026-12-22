import { boxOf, Lookup } from '../../geo/Lookup.js'
import { outline } from '../outline.js'
import { TYPES } from '../types.js'
import { unpack } from './look.js'

/** Obstacles for the paths of people: the parked cars and the poles of the traffic lights. The result lists those with their middle in a box. */
export function standingIn(blocks, plans, ground) {
  const lookup = new Lookup()
  const add = (x, z, height, collider) => {
    const y = ground(x, z)
    lookup.add({ x, z, collider: { ...collider, y0: y - 0.5, y1: y + height } }, boxOf([[x, z]]))
  }
  for (const [key, list] of Object.entries(blocks)) for (const car of unpack(key, list)) add(car.x, car.z, TYPES[car.look.type].height, { ring: outline(car, car.look.type) })
  for (const { posts } of plans) for (const [x, z] of posts) add(x / 10, z / 10, 3, { x: x / 10, z: z / 10, r: 0.1 })
  return (x0, x1, z0, z1) => lookup.near([x0, x1, z0, z1])
    .filter(({ x, z }) => x >= x0 && x < x1 && z >= z0 && z < z1).map(({ collider }) => collider)
}
