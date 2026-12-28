import * as THREE from 'three'
import { joinWays } from './Route.js'

/** Metres that the bird flies ahead of the player, its height, and its highest speed in metres per second. */
const [AHEAD, HIGH, FAST] = [9, 2.15, 13]
/** It goes on at least this far, also around a corner. */
const NEAREST = 3
/** Farther than this from the way the bird shows the straight direction to it. */
const OFF = 15
/** It circles over a place in this radius. */
const CIRCLE = 1.3
/** After this many seconds out of sight the bird comes back into the view for a while, and shows the way again. */
const [LOST, SHOWS] = [2.5, 2.2]
/** Outside this angle to the side the player does not see the bird. */
const SEES = Math.cos(0.72)

/** Where the bird of light is. It flies along the way to the stage that waits, forwards or back, and does not go farther than the player follows. */
export class Guide {
  at = new THREE.Vector3()
  speed = new THREE.Vector3()
  isThere = false
  #id = null
  #hidden = 0
  #shows = 0
  #time = 0

  /** `ways` are lists of points [x, z] by the id of the stage, walk(x, z, from) is the floor below a height, and isWall(x, z) tells whether a house stands there. */
  constructor(ways, walk, isWall = () => false) {
    Object.assign(this, { walk, isWall }, joinWays(ways))
    this.floors = Object.entries(ways).map(([id, points]) => {
      const { from, to } = this.parts[id]
      const floors = []
      let y = walk(...points[0], 50)
      // From the deck of Kaarsild the way goes on the deck, and under Angel's Bridge it stays on the street.
      if (id === 'devil') y = walk(points[0][0] - 1, points[0][1], y + 1)
      for (let s = 0; s <= to - from + 1; s++) floors.push((y = walk(...this.line.at(Math.min(to, from + s)), y + 1.2)))
      return { from, to, floors }
    })
  }

  /** The height of the floor after `s` metres of the whole way. */
  floorAt(s) {
    const { from, floors } = this.floors.find(({ to }) => s <= to) ?? this.floors.at(-1)
    const i = Math.min(floors.length - 2, Math.max(0, Math.floor(s - from)))
    return floors[i] + (floors[i + 1] - floors[i]) * Math.min(1, Math.max(0, s - from - i))
  }

  /** `stage` is the one that waits, or null. `player` is { x, y, z, yaw }. */
  update(dt, stage, player) {
    this.#time += dt
    if (!stage) return void (this.isThere = false)
    if (this.#id !== stage.id || !this.isThere) {
      const isNew = !this.isThere
      ;[this.#id, this.#hidden, this.#shows] = [stage.id, 0, SHOWS]
      if (isNew) this.at.copy(this.#before(player))
      this.isThere = true
    }
    const [x, z, s] = this.ahead(stage.id, player, AHEAD)
    const a = this.#time * 1.7
    const isAtPlace = s !== null && Math.abs(this.parts[stage.id].to - s) < 1.5
    const floor = s === null ? this.walk(x, z, player.y) : this.floorAt(s)
    const r = isAtPlace ? CIRCLE : 0.35
    const goal = new THREE.Vector3(x + Math.cos(a) * r, floor + HIGH + (isAtPlace ? 0.5 : 0) + 0.22 * Math.sin(this.#time * 2.3), z + Math.sin(a) * r)
    this.#hidden = this.#isSeen(player) ? 0 : this.#hidden + dt
    if (this.#hidden > LOST) [this.#hidden, this.#shows] = [0, SHOWS]
    this.#shows -= dt
    if (this.#shows > 0) goal.lerp(this.#before(player), Math.min(1, this.#shows / (SHOWS * 0.6)))
    const step = goal.sub(this.at).multiplyScalar(1 - Math.exp(-dt * 2.4))
    step.clampLength(0, FAST * dt)
    this.at.add(step)
    this.speed.lerp(step.divideScalar(Math.max(dt, 1e-3)), 1 - Math.exp(-dt * 6))
  }

  /** The farthest point [x, z, metres along the way] up to `most` metres ahead on the way to a stage that no house hides from the player. For a player far from the way it is on the straight line to it, without the metres. */
  ahead(id, { x, z }, most) {
    const { line } = this
    const goal = this.parts[id].to
    const { along, away } = line.nearest(x, z, goal)
    const [nx, nz] = line.at(along)
    for (let far = most; ; far -= 1.5) {
      const s = away > OFF ? null : along + Math.sign(goal - along) * Math.min(far, Math.abs(goal - along))
      const at = s === null ? [x + ((nx - x) / away) * far, z + ((nz - z) / away) * far] : line.at(s)
      if (far <= NEAREST || this.#isClear([x, z], at)) return [...at, s]
    }
  }

  #isClear([x, z], [tx, tz]) {
    const steps = Math.ceil(Math.hypot(tx - x, tz - z) / 0.2)
    for (let k = 1; k <= steps; k++) if (this.isWall(x + ((tx - x) * k) / steps, z + ((tz - z) * k) / steps)) return false
    return true
  }

  #before({ x, y, z, yaw }) {
    return new THREE.Vector3(x - Math.sin(yaw) * 5, y + 0.55, z - Math.cos(yaw) * 5)
  }

  #isSeen({ x, z, yaw }) {
    const [dx, dz] = [this.at.x - x, this.at.z - z]
    const away = Math.hypot(dx, dz)
    return away < 2 || -dx * Math.sin(yaw) - dz * Math.cos(yaw) > away * SEES
  }
}
