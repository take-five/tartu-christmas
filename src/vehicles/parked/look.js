import { rng } from '../../random.js'
import { createLook } from '../types.js'

/** The look of a parked car comes from its place, so the file has only places. */
export const lookAt = (x, z) => createLook(rng(Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(z * 10), 19349663)), { parked: true })

/** The file has blocks of this many metres. A car is x and z in tenths of a metre inside its block, and its direction from 0 to 255. */
export const BLOCK = 256
export const TURNS = 256

/** Cars of a block of the file: { x, z, dx, dz, look }. */
export function unpack(key, list) {
  const [bx, bz] = key.split(',').map((v) => v * BLOCK)
  const cars = []
  for (let i = 0; i < list.length; i += 3) {
    const [x, z] = [bx + list[i] / 10, bz + list[i + 1] / 10]
    const a = (list[i + 2] / TURNS) * Math.PI * 2
    cars.push({ x, z, dx: Math.cos(a), dz: Math.sin(a), look: lookAt(x, z) })
  }
  return cars
}
