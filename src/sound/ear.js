import { muffled } from './walls.js'

/** Air and houses take the high tones away first. At this distance, in metres, half of them are left. */
const DULL = 45
const BRIGHT = 16000
/** Quieter sounds are not heard, and nobody looks for houses in front of them. */
const SILENT = 0.002

/**
 * How a sound at a place reaches the player: { gain, pan, cutoff }. `near` is the distance up to which it has its full
 * loudness, and nothing is left at `reach`. `ear` is { x, y, z, yaw }, and with `cover(at)` from walls.js the houses make sounds quieter.
 */
export function hear(ear, { x, y = ear.y, z, near, reach }) {
  const [dx, dy, dz] = [x - ear.x, y - ear.y, z - ear.z]
  const distance = Math.hypot(dx, dy, dz)
  const left = Math.max(0, 1 - distance / reach)
  const right = dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)
  const way = {
    gain: (near / Math.max(near, distance)) * Math.min(1, left * 2.5),
    // One ear alone is unpleasant, and a sound right beside the player has no side.
    pan: (0.8 * right) / Math.max(near, distance, 1),
    cutoff: BRIGHT / (1 + (distance / DULL) ** 1.4),
  }
  return ear.cover && way.gain > SILENT ? muffled(way, ear.cover({ x, y, z })) : way
}
