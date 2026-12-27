/** Seconds for which the hand shakes the globe. */
const LASTS = 1.5

/** The movement of the globe in the hand of somebody. `isCalm` is true for people who asked for less motion. */
export class Shake {
  age = Infinity
  constructor(isCalm = () => false) {
    this.isCalm = isCalm
  }

  start() {
    this.age = 0
  }

  update(dt) {
    this.age += dt
  }

  /** 1 at the start and 0 at the end. */
  get strength() {
    return Math.max(0, 1 - this.age / LASTS) ** 1.5
  }

  /** How far the view moves in metres, and turns in radians. */
  get sway() {
    if (this.isCalm() || this.strength === 0) return { x: 0, y: 0, roll: 0, pitch: 0 }
    const [t, k] = [this.age, this.strength]
    return { x: Math.sin(t * 21) * 0.3 * k, y: Math.sin(t * 33 + 1) * 0.12 * k, roll: Math.sin(t * 19) * 0.075 * k, pitch: Math.sin(t * 26 + 2) * 0.035 * k }
  }
}
