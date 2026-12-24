import * as THREE from 'three'

const GRAVITY = 9.8
/** Metres per second over the ground. Children throw softly. */
const SPEED = 8
/** Seconds until all crumbs of a broken ball lie in the snow. */
const CRUMBLES = 0.75
export const CRUMBS = 7

/** The ways of the crumbs from the place where the ball breaks, in m/s: across, up and across. */
const WAYS = Array.from({ length: CRUMBS }, (_, i) => {
  const a = i * 2.4
  return new THREE.Vector3(Math.cos(a) * (0.5 + 0.12 * i), 0.5 + ((i * 0.37) % 1) * 1.1, Math.sin(a) * (0.5 + 0.12 * i))
})

/** A snowball that flies in an arc from one point through another one, and breaks on what it meets first. */
export class Flight {
  /** 'flies', 'breaks' or 'gone'. */
  state = 'flies'
  /** Seconds since the start, or since it broke. */
  age = 0
  /** The size of the crumbs. They are smaller before the eyes of the player, where they look large. */
  size = 1

  /** `floor(x, z)` is the height of the snow. `hits(p)` tells whether the ball touches somebody at a point. */
  constructor(from, to, { floor, hits = () => false }) {
    Object.assign(this, { floor, hits, from: from.clone(), at: from.clone() })
    /** Seconds until the ball is at `to`. */
    this.seconds = Math.max(0.3, Math.hypot(to.x - from.x, to.z - from.z) / SPEED)
    this.way = to.clone().sub(from).divideScalar(this.seconds)
    this.way.y += (GRAVITY * this.seconds) / 2
  }

  /** Returns true at the moment when the ball breaks. */
  update(dt) {
    this.age += dt
    if (this.state === 'breaks' && this.age > CRUMBLES) this.state = 'gone'
    if (this.state !== 'flies') return false
    this.at.copy(this.from).addScaledVector(this.way, this.age)
    this.at.y -= (GRAVITY * this.age ** 2) / 2
    const low = this.floor(this.at.x, this.at.z)
    const isDown = this.at.y <= low
    if (!isDown && !this.hits(this.at)) return false
    this.at.y = Math.max(this.at.y, low)
    this.state = 'breaks'
    this.age = 0
    return true
  }

  /** The place of a crumb. Returns its size from 1 to 0. */
  crumb(i, target) {
    const t = this.age
    target.copy(this.at).addScaledVector(WAYS[i], t)
    target.y = Math.max(this.floor(target.x, target.z), target.y - (GRAVITY * t * t) / 2)
    return Math.max(0, 1 - (t / CRUMBLES) ** 2) * this.size
  }
}
