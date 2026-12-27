import * as THREE from 'three'
import { Line } from './Line.js'

/** Metres that the bird flies ahead of the player, its height, and its highest speed in metres per second. */
const [AHEAD, HIGH, FAST] = [9, 2.15, 13]
/** It circles over a place in this radius. */
const CIRCLE = 1.3
/** After this many seconds out of sight the bird comes back into the view for a while, and shows the way again. */
const [LOST, SHOWS] = [2.5, 2.2]
/** Outside this angle to the side the player does not see the bird. */
const SEES = Math.cos(0.72)

/** Where the bird of light is. It flies along the way of the stage that waits, and does not go farther than the player follows. */
export class Guide {
  at = new THREE.Vector3()
  speed = new THREE.Vector3()
  isThere = false
  #id = null
  #hidden = 0
  #shows = 0
  #time = 0

  /** `ways` are lists of points [x, z] by the id of the stage, and walk(x, z, from) is the floor below a height. */
  constructor(ways, walk) {
    this.lines = Object.fromEntries(Object.entries(ways).map(([id, points]) => {
      const line = new Line(points)
      const floors = []
      let y = walk(...points[0], 50)
      // From the deck of Kaarsild the way goes on the deck, and under Angel's Bridge it stays on the street.
      if (id === 'devil') y = walk(points[0][0] - 1, points[0][1], y + 1)
      for (let s = 0; s <= line.length + 1; s++) floors.push((y = walk(...line.at(s), y + 1.2)))
      return [id, { line, floorAt: (s) => { const i = Math.min(floors.length - 2, Math.max(0, Math.floor(s))); return floors[i] + (floors[i + 1] - floors[i]) * Math.min(1, s - i) } }]
    }))
  }

  /** `stage` is the one that waits, or null. `player` is { x, y, z, yaw }. */
  update(dt, stage, player) {
    this.#time += dt
    if (!stage) return void (this.isThere = false)
    const { line, floorAt } = this.lines[stage.id]
    if (this.#id !== stage.id || !this.isThere) {
      const isNew = !this.isThere
      ;[this.#id, this.#hidden, this.#shows] = [stage.id, 0, SHOWS]
      if (isNew) this.at.copy(this.#before(player))
      this.isThere = true
    }
    const { along } = line.nearest(player.x, player.z)
    const s = Math.min(line.length, along + AHEAD)
    const [x, z] = line.at(s)
    const a = this.#time * 1.7
    const isAtPlace = s > line.length - 1.5
    const r = isAtPlace ? CIRCLE : 0.35
    const goal = new THREE.Vector3(x + Math.cos(a) * r, floorAt(s) + HIGH + (isAtPlace ? 0.5 : 0) + 0.22 * Math.sin(this.#time * 2.3), z + Math.sin(a) * r)
    this.#hidden = this.#isSeen(player) ? 0 : this.#hidden + dt
    if (this.#hidden > LOST) [this.#hidden, this.#shows] = [0, SHOWS]
    this.#shows -= dt
    if (this.#shows > 0) goal.lerp(this.#before(player), Math.min(1, this.#shows / (SHOWS * 0.6)))
    const step = goal.sub(this.at).multiplyScalar(1 - Math.exp(-dt * 2.4))
    step.clampLength(0, FAST * dt)
    this.at.add(step)
    this.speed.lerp(step.divideScalar(Math.max(dt, 1e-3)), 1 - Math.exp(-dt * 6))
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
