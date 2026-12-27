import { Channel, startLoop } from './Channel.js'

/** The nearest water in some directions: distances in metres to look at. */
const RINGS = [0, 3, 6, 10, 16, 24]
const ANGLES = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2)

/** Loudness and tone of the wind. `height` is metres above the ground and `speed` the speed of a flight, both 0 for a walk. */
export function windOf(t, height, speed) {
  // Three slow waves without a common period give gusts.
  const gust = 0.5 + 0.22 * Math.sin(t * 0.31) + 0.17 * Math.sin(t * 0.73 + 1) + 0.11 * Math.sin(t * 1.27 + 2)
  const force = Math.min(1, height / 70) * 0.45 + Math.min(1, speed / 24) * 0.55
  return { gain: (0.035 + 0.3 * force) * (0.55 + 0.9 * gust), cutoff: 260 + 240 * gust + 700 * force }
}

/** The nearest water: { x, z, distance }, or null when there is none within 24 m. */
export function waterNear(isWater, x, z) {
  for (const distance of RINGS) {
    const found = ANGLES.map((a) => [x + Math.cos(a) * distance, z + Math.sin(a) * distance]).filter(([px, pz]) => isWater(px, pz))
    if (found.length) return { x: found.reduce((sum, p) => sum + p[0], 0) / found.length, z: found.reduce((sum, p) => sum + p[1], 0) / found.length, distance }
  }
  return null
}

/** Wind, the distant city, and water that moves along the banks of the river. */
export class Air {
  constructor({ context, sounds, world }) {
    const noise = sounds.get('noise')
    const channel = (sound, share) => {
      const c = new Channel(context, world)
      startLoop(context, sound, c.input, share)
      return c
    }
    // The same noise from two places of the loop, one for each ear, sounds wide.
    this.wind = [channel(noise, 0), channel(noise, 0.41)]
    this.city = [channel(noise, 0.2), channel(noise, 0.73)]
    this.water = channel(sounds.get('water'), 0)
  }

  update({ t, ear, walker, isWater, level, isStill }) {
    const height = walker.free ? ear.y - walker.floor : 0
    const speed = walker.free ? Math.hypot(walker.speed.x, walker.speed.z) : 0
    this.wind.forEach((c, i) => c.set({ ...windOf(t + i * 1.7, height, speed), pan: i ? 0.7 : -0.7 }, 0.35))
    const hum = isStill?.(ear.x, ear.z) ? 0.25 : 1
    this.city.forEach((c, i) => c.set({ gain: hum * (0.1 + 0.02 * Math.sin(t * 0.11 + i)), cutoff: 170, pan: i ? 0.5 : -0.5 }, 0.8))
    const water = waterNear(isWater, ear.x, ear.z)
    const away = water ? Math.hypot(water.distance, ear.y - level) : Infinity
    const side = water && water.distance ? ((water.x - ear.x) * Math.cos(ear.yaw) - (water.z - ear.z) * Math.sin(ear.yaw)) / water.distance : 0
    // Ice lies along the banks, and little water moves in winter.
    this.water.set({ gain: 0.2 * Math.max(0, 1 - away / 26) ** 1.5, pan: 0.6 * side, cutoff: 5000 }, 0.4)
  }
}
