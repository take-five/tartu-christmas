import { TYPES } from '../vehicles/types.js'

const PLAN = 90
/** How far a car moves to the left around a bus at its stop, and the length of that change, in metres. */
export const [ASIDE, CHANGE] = [3.1, 9]
const [SPEED_UP, SLOW_DOWN, HARDEST] = [1.7, 2.2, 7]
/** Metres and seconds behind the car in front. */
const [GAP, HEADWAY] = [1.8, 1.15]

const BACK_UP = 0.9

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const point = [0, 0]

/** The size in the form that the buses use. */
const SIZES = Object.fromEntries(Object.entries(TYPES).map(([name, { width, wheelbase, nose, tail }]) => [name, { width, wheelbase, front: -nose - wheelbase / 2, rear: tail - wheelbase / 2 }]))

/** A car on its way. `s` is the place of its front axle on the piece `path[k]`, and a piece is a lane or a way through a junction. */
export class Car {
  k = 0
  v = 0
  accel = 0
  /** Free metres ahead. The car does not drive farther before its next look. */
  room = Infinity
  blocked = 0
  driven = 0
  age = 0
  aside = null
  /** Cars of other streets in the way of this one. */
  avoids = []
  /** The way through a junction that this car waits for, while others have it or its lane is full. */
  needs = null
  /** The bus that stands behind the junction, where this car would come to a stop. */
  heldBy = null
  /** The streets of a roundabout that are in its path already. */
  round = []
  place = { x: 0, z: 0, dx: 1, dz: 0 }

  constructor(id, look, lane, s, pace) {
    Object.assign(this, { id, look, type: look.type, size: SIZES[look.type], path: [lane], s, pace })
    this.back = this.size.wheelbase + this.size.rear
    this.length = this.back + this.size.front
    lane.cars.push(this)
    this.move(0)
  }

  get piece() {
    return this.path[this.k]
  }

  /** Buses and other cars use the name of the buses for a drive around something. */
  get detour() {
    return this.aside
  }

  /** Where a piece is in the path. A path can lead over the same piece twice, and the place where the car is counts first. */
  #find(piece) {
    for (let i = this.k; i >= 0; i--) if (this.path[i] === piece) return i
    return this.path.indexOf(piece)
  }

  /** The front axle as a distance along the piece `path[at]`, also before its start and after its end. */
  #from(at) {
    let s = this.s
    for (let i = this.k; i > at; i--) s += this.path[i - 1].line.length
    for (let i = this.k; i < at; i++) s -= this.path[i].line.length
    return s
  }

  on(piece) {
    return this.#from(this.#find(piece))
  }

  next(piece) {
    return this.path[this.#find(piece) + 1]
  }

  /** True on a bridge, because another street can lie below it. */
  get onDeck() {
    return this.piece.decks.some(([a, b]) => this.s > a - 1 && this.s < b + 1)
  }

  /** Adds pieces to the path. `choose(lane)` returns a way or nothing. */
  plan(choose) {
    let ahead = this.path.slice(this.k).reduce((sum, p) => sum + p.line.length, -this.s)
    while (ahead < PLAN) {
      const way = choose(this.path.at(-1), this)
      if (!way) return
      this.path.push(way, way.to)
      ahead += way.line.length + way.to.line.length
    }
  }

  /** Writes the point at a distance from the front axle along the path to `out`. */
  pointAt(d, out = [0, 0]) {
    let [k, s] = [this.k, this.s + d]
    while (s < 0 && k > 0) s += this.path[--k].line.length
    while (s > this.path[k].line.length && k < this.path.length - 1) s -= this.path[k++].line.length
    const { line } = this.path[k]
    line.pointAt(s, out)
    if (this.aside) {
      const at = this.driven + d
      const move = ASIDE * Math.min(smooth((at - this.aside.from) / CHANGE), smooth((this.aside.to - at) / CHANGE))
      if (move > 0) {
        const [x, z] = out
        line.pointAt(s + 0.5, point)
        line.pointAt(s - 0.5, out)
        const size = Math.hypot(point[0] - out[0], point[1] - out[1]) || 1
        ;[out[0], out[1]] = [x + ((point[1] - out[1]) / size) * move, z - ((point[0] - out[0]) / size) * move]
      }
    }
    return out
  }

  move(distance) {
    this.s += distance
    this.driven += distance
    while (this.s > this.piece.line.length && this.k < this.path.length - 1) {
      this.s -= this.piece.line.length
      this.k++
      this.piece.cars.push(this)
    }
    // On the way back the car returns to the piece before.
    while (this.s < 0 && this.k > 0) {
      const at = this.piece.cars.indexOf(this)
      this.piece.cars.splice(at, 1)
      this.k--
      this.s += this.piece.line.length
    }
    // A piece is left when the back of the car is out of it.
    while (this.k > 0 && this.#from(0) - this.back - 0.5 > this.path[0].line.length) {
      this.leave(this.path.shift())
      this.k--
    }
    if (this.aside && this.driven - this.size.wheelbase > this.aside.to) this.aside = null
    const [fx, fz] = this.pointAt(0, front)
    const [rx, rz] = this.pointAt(-this.size.wheelbase, rear)
    const size = Math.hypot(fx - rx, fz - rz) || 1
    Object.assign(this.place, { x: (fx + rx) / 2, z: (fz + rz) / 2, dx: (fx - rx) / size, dz: (fz - rz) / size })
  }

  leave(piece) {
    const at = piece.cars.indexOf(this)
    if (at >= 0) piece.cars.splice(at, 1)
    piece.granted?.delete(this)
    for (const { mine } of piece.bends ?? []) mine.delete(this)
  }

  /** Gives back the right to enter junctions that the car has not reached, from path[first] on. */
  giveBack(first = this.k + 1) {
    for (let i = first; i < this.path.length; i++) this.path[i].granted?.delete(this)
  }

  /** Follows something that is `gap` metres ahead and drives with a speed. */
  follow(gap, speed = 0) {
    const wish = GAP + Math.max(0, this.v * HEADWAY + (this.v * (this.v - speed)) / (2 * Math.sqrt(SPEED_UP * SLOW_DOWN)))
    this.accel = Math.min(this.accel, SPEED_UP * (1 - (wish / Math.max(gap, 0.1)) ** 2))
    this.room = Math.min(this.room, Math.max(0, gap - 0.6) + speed * 0.1)
  }

  /** Slows down for a stop line `gap` metres ahead. */
  halt(gap) {
    this.follow(gap + GAP - 0.2, 0)
    this.room = Math.min(this.room, Math.max(0, gap))
  }

  /** Begins a look: only the road and its signs count. */
  begin(limit) {
    this.room = Infinity
    this.accel = this.v > limit ? Math.max(-SLOW_DOWN * 1.2, (limit - this.v) * 2.5) : SPEED_UP * (1 - (this.v / Math.max(limit, 0.1)) ** 4)
  }

  step(dt) {
    if (this.backs) {
      this.blocked += dt
      return this.move(-BACK_UP * dt)
    }
    const accel = Math.max(-HARDEST, this.accel)
    this.brakes = accel < -0.7 || (this.v < 0.3 && accel < 0.2) ? 1 : 0
    this.v = Math.max(0, this.v + accel * dt)
    const way = Math.min(this.v * dt, this.room)
    if (way < this.v * dt) this.v = way / dt
    this.room -= way
    this.blocked = this.v < 0.15 ? this.blocked + dt : 0
    this.age += dt
    if (way > 0) this.move(way)
  }
}

const [front, rear] = [[0, 0], [0, 0]]
