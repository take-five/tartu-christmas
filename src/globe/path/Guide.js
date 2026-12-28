import * as THREE from 'three'
import { joinWays } from './Route.js'

/** Metres that the bird flies ahead of the player, its height, and its highest speed in metres per second. */
const [AHEAD, HIGH, FAST] = [9, 2.15, 13]
/** It goes on at least this far, also around a corner. */
const NEAREST = 3
/** Farther than this from the way the bird shows the straight direction to it. */
const OFF = 15
/** At a place it waits this far from the player and this many radians beside what the player looks for, and flies in small circles. */
const [WAITS, BESIDE, CIRCLE] = [6, 0.52, 0.4]
/** On the way it stays this many radians beside a thing that is nearer than this many metres. */
const [CLEAR, NEARBY] = [0.32, 45]
/** It changes to the other side only for this many radians more. */
const BETTER = 0.25
/** The way goes through a door in the ruins, and there the outline of a house is no wall so near to the way. */
const DOOR = 1.2
/** After this many seconds out of sight the bird comes back into the view for a while, and shows the way again. */
const [LOST, SHOWS] = [2.5, 2.2]
/** Outside this angle to the side the player does not see the bird. */
const SEES = Math.cos(0.72)

/** Where the bird of light is. It flies along the way to the stage that waits, forwards or back, and does not go farther than the player follows. */
export class Guide {
  at = new THREE.Vector3()
  speed = new THREE.Vector3()
  isThere = false
  /** From 0 on the way to 1 where it waits at a place. It is small and weak there, so that it does not hide the place. */
  rest = 0
  #id = null
  #hidden = 0
  #shows = 0
  #time = 0
  #turn = null
  /** What the bird must not cover now, points [x, z]. */
  #seen = []

  /** `ways` are lists of points [x, z] by the id of the stage, walk(x, z, from) is the floor below a height, isWall(x, z) tells whether a house stands there, and `things` has the points [x, z] that the player looks at, by the same ids. */
  constructor(ways, walk, isWall = () => false, things = {}) {
    Object.assign(this, { walk, isWall, things }, joinWays(ways))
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

  /** `stage` is the one that waits, or null. `player` is { x, y, z, yaw }, and `shown` are more points [x, z] that the bird must not cover, for example what has just woken. */
  update(dt, stage, player, shown = []) {
    this.#time += dt
    this.#seen = [...shown, ...(this.things[stage?.id] ?? [])]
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
    this.rest += ((isAtPlace ? 1 : 0) - this.rest) * (1 - Math.exp(-dt * 3))
    const [gx, gz] = isAtPlace ? this.#beside(stage.id, player) : this.#aside([x, z], player)
    if (!isAtPlace) this.#turn = null
    const r = isAtPlace ? CIRCLE : 0.35
    const goal = new THREE.Vector3(gx + Math.cos(a) * r, floor + HIGH + 0.22 * Math.sin(this.#time * 2.3), gz + Math.sin(a) * r)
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

  /** Where it waits [x, z]: beside all the things of a place as the player sees them, and not in a house. */
  #beside(id, { x, z }) {
    const { line, parts } = this
    const looks = [...this.#seen, line.at(parts[id].to)].filter(([tx, tz]) => Math.hypot(tx - x, tz - z) > 1).map(([tx, tz]) => Math.atan2(tx - x, tz - z))
    const at = (a, far = WAITS) => [x + Math.sin(a) * far, z + Math.cos(a) * far]
    const free = (a) => Math.min(BESIDE, ...looks.map((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))))) - (this.#isClear([x, z], at(a)) ? 0 : 1)
    const best = looks.flatMap((b) => [b - BESIDE, b + BESIDE]).sort((a, b) => free(b) - free(a))[0] ?? 0
    if (this.#turn === null || free(best) > free(this.#turn) + BETTER) this.#turn = best
    return at(this.#turn, this.#isClear([x, z], at(this.#turn)) ? WAITS : NEAREST)
  }

  #isClear([x, z], [tx, tz]) {
    const steps = Math.ceil(Math.hypot(tx - x, tz - z) / 0.2)
    for (let k = 1; k <= steps; k++) {
      const at = [x + ((tx - x) * k) / steps, z + ((tz - z) * k) / steps]
      if (this.isWall(...at) && this.line.nearest(...at).away > DOOR) return false
    }
    return true
  }

  #before({ x, y, z, yaw }) {
    const [bx, bz] = this.#aside([x - Math.sin(yaw) * 5, z - Math.cos(yaw) * 5], { x, z })
    return new THREE.Vector3(bx, y + 0.55, bz)
  }

  /** The same distance from the player, but turned so far that no thing is behind the bird. */
  #aside([gx, gz], { x, z }) {
    const [away, a] = [Math.hypot(gx - x, gz - z), Math.atan2(gx - x, gz - z)]
    const looks = this.#seen.filter(([tx, tz]) => { const d = Math.hypot(tx - x, tz - z); return d > 1 && d < NEARBY }).map(([tx, tz]) => Math.atan2(tx - x, tz - z))
    const isFree = (b) => looks.every((c) => Math.abs(Math.atan2(Math.sin(b - c), Math.cos(b - c))) >= CLEAR - 1e-6)
    if (isFree(a)) return [gx, gz]
    const at = (b) => [x + Math.sin(b) * away, z + Math.cos(b) * away]
    const turns = looks.flatMap((c) => [c - CLEAR, c + CLEAR]).filter(isFree).sort((b, c) => Math.cos(c - a) - Math.cos(b - a))
    const best = turns.find((b) => this.#isClear([x, z], at(b))) ?? turns[0]
    return best === undefined ? [gx, gz] : at(best)
  }

  #isSeen({ x, z, yaw }) {
    const [dx, dz] = [this.at.x - x, this.at.z - z]
    const away = Math.hypot(dx, dz)
    return away < 2 || -dx * Math.sin(yaw) - dz * Math.cos(yaw) > away * SEES
  }
}
