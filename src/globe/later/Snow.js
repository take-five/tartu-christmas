import { rng } from '../../random.js'
import { GLASS, ISLAND, groundAt } from './layout.js'

/** So many flakes fall at all times. The others lie on the ground until somebody shakes the globe. */
export const ALWAYS = 1100
const COUNT = 11000
/** A flake that lies on the ground is part of the snow, and is not drawn. */
const HIDDEN = -50
/** Seconds in which the whirl and the wind upwards become about a third. */
const [WHIRL_LASTS, LIFT_LASTS] = [6, 1.3]

/** Moves the flakes in the globe: a light fall, and a storm after a shake. */
export class Snow {
  whirl = 0
  lift = 0
  /** Flakes in the air, without those that fall at all times. */
  flying = 0

  constructor(count = COUNT, seed = 5) {
    this.count = count
    this.random = rng(seed)
    this.position = new Float32Array(count * 3)
    this.speed = new Float32Array(count * 3)
    // Heavier flakes after a shake, so that the storm ends within a minute.
    this.fall = Float32Array.from({ length: count }, (_, i) => (i < ALWAYS ? this.random.range(0.7, 1.9) : this.random.range(0.9, 2.3)))
    for (let i = 0; i < count; i++) {
      if (i < ALWAYS) this.drop(i, this.random.range(5, 50))
      else this.position[i * 3 + 1] = HIDDEN
    }
  }

  /** Puts a flake somewhere in the air at this height. */
  drop(i, y) {
    const r = Math.sqrt(this.random()) * Math.min(ISLAND, Math.sqrt(GLASS.radius ** 2 - (y - GLASS.y) ** 2)) * 0.95
    const a = this.random() * Math.PI * 2
    this.position.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3)
    this.speed.fill(0, i * 3, i * 3 + 3)
  }

  shake() {
    const { position, speed, random } = this
    this.whirl = 1
    this.lift = 1
    for (let i = 0; i < this.count; i++) {
      const k = i * 3
      if (position[k + 1] === HIDDEN) {
        // Snow also lies on roofs and in trees.
        this.drop(i, 0)
        position[k + 1] = groundAt(position[k], position[k + 2]) + random() ** 2 * 12
      }
      speed[k] += random.range(-7, 7)
      speed[k + 1] += random.range(3, 20)
      speed[k + 2] += random.range(-7, 7)
    }
    this.flying = this.count - ALWAYS
  }

  /** The number of flakes to draw. Those that fall at all times come first. */
  get drawn() {
    return this.flying ? this.count : ALWAYS
  }

  update(dt) {
    const { position, speed, fall, drawn } = this
    this.whirl *= Math.exp(-dt / WHIRL_LASTS)
    this.lift *= Math.exp(-dt / LIFT_LASTS)
    const follow = 1 - Math.exp(-dt * 1.6)
    const inner = GLASS.radius - 1.5
    this.flying = 0
    for (let i = 0; i < drawn; i++) {
      const k = i * 3
      if (position[k + 1] === HIDDEN) continue
      const [x, y, z] = [position[k], position[k + 1], position[k + 2]]
      const r = Math.hypot(x, z) + 1
      // The whirl turns around the middle, and each flake has its own share of it.
      const turn = (this.whirl * (9 + 7 * fall[i])) / r
      const near = Math.min(1, r / 14)
      const sway = Math.sin(y * 0.7 + i) * 0.35
      speed[k] += (-z * turn * near + sway - speed[k]) * follow
      speed[k + 1] += (this.lift * 9 - fall[i] - speed[k + 1]) * follow
      speed[k + 2] += (x * turn * near + sway - speed[k + 2]) * follow
      let [px, py, pz] = [x + speed[k] * dt, y + speed[k + 1] * dt, z + speed[k + 2] * dt]
      const out = Math.hypot(px, py - GLASS.y, pz)
      if (out > inner) {
        const s = inner / out
        ;[px, py, pz] = [px * s, GLASS.y + (py - GLASS.y) * s, pz * s]
        speed[k] *= 0.5
        speed[k + 2] *= 0.5
        // A flake at the glass still slides down.
        if (speed[k + 1] > 0) speed[k + 1] *= 0.5
      }
      if (py < groundAt(px, pz)) {
        if (i < ALWAYS) this.drop(i, this.random.range(38, 60))
        else position[k + 1] = HIDDEN
        continue
      }
      position[k] = px
      position[k + 1] = py
      position[k + 2] = pz
      if (i >= ALWAYS) this.flying++
    }
  }
}
