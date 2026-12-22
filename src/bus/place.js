import { BUS } from './size.js'
import { pointAt } from './Track.js'

/** The place of a vehicle whose front axle is `s` metres along a track. Both axles are on the track. */
export function placeAt(track, s, detour) {
  const [fx, fz] = pointAt(track, s, detour)
  const [rx, rz] = pointAt(track, s - BUS.wheelbase, detour)
  const size = Math.hypot(fx - rx, fz - rz) || 1
  return { x: (fx + rx) / 2, z: (fz + rz) / 2, dx: (fx - rx) / size, dz: (fz - rz) / size }
}

/** World place of a point given in the axes of the bus: `right` of its middle and `back` from it. */
export const beside = ({ x, z, dx, dz }, right, back) => [x - dz * right - dx * back, z + dx * right - dz * back]

/** The same point in the axes of the bus: [right, back]. */
export function insideOf({ x, z, dx, dz }, px, pz) {
  const [ox, oz] = [px - x, pz - z]
  return [-ox * dz + oz * dx, -ox * dx - oz * dz]
}
