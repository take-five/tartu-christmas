import { distanceToSegment } from '../geo/polygon.js'
import { mealOf } from '../people/dining.js'
import { nearestPath } from '../people/network.js'
import { linger } from '../people/linger.js'
import { advance, play } from '../people/playback.js'
import { turn } from '../people/turn.js'
import { stepTo } from '../passengers/moves.js'
import { rng } from '../random.js'
import { BAR, TOP, sittingAt, undress, wrapUp } from './guests.js'
import { waysIn } from './ways.js'

/** Seconds until the first visitor and between two visitors, at the counter, and on a chair. */
const [FIRST, NEXT, ORDER, STAY] = [[2, 6], [10, 30], [7, 12], [40, 100]]
/** The share of the visitors who leave with their cup at once. */
const TAKEAWAY = 0.35
/** Somebody who walks this near to the way into the room can come in, in metres. Paths farther than the second distance do not count. */
const [PASSING, JOIN] = [3.5, 12]
/** Visitors walk slower than people on the street, and need this many seconds to sit down. */
const [PACE, SIT] = [0.8, 0.6]
/** A visitor stops when the player is this near to the next part of the way, which is this long, in metres. */
const [BODIES, AHEAD] = [0.6, 0.8]
const CLIMB = 10
/** Seconds behind the player before a visitor takes another way. */
const PATIENCE = 1
/** The places in front of the door and behind it. */
const [BEFORE, BEHIND] = [-1.1, 1.1]
/** The doorway has room for one person. A visitor who makes way for the player comes back when the player is this far from the way through the door, in metres. */
const CLEAR = 1
/** The distance from the player on the way around them, in metres. */
const ASIDE = 0.9
const isIn = ([, v]) => v > BEHIND - 0.3

/**
 * One passer-by after another who comes into a room, orders at the counter, sits down for a while and goes back to the street.
 * It works only while the page draws the room. `visits` of the room has `order`, the place at the counter with its `turn`, and
 * `seats`, the free ones in the form of the guests. `meal` is what the visitor has at a table.
 */
export class Visits {
  /** The visitor, or null. */
  person = null
  /** The visitor without coat and hat, see people/Wardrobe.js, or null. */
  twin = null
  /** What the visitor does next: { to } is a place on the map, { wait, act, heading }, { until, act }, { slide, time } or { run }. */
  steps = []
  path = null
  blocked = 0

  /** `colliders` are the obstacles in the room, and `walk` is that of the terrain. */
  constructor({ room, floor, colliders, walk, random = rng(6006) }) {
    Object.assign(this, { room, floor, walk, random })
    this.find = waysIn(room, colliders)
    this.next = random.range(...FIRST)
  }

  get people() {
    return this.person ? [this.person] : []
  }

  /** The visitor as an obstacle for the player, also in front of the door. Like all people on the street, it is none farther out. */
  get colliders() {
    return this.people.filter(({ x, z }) => this.room.frame.local(x, z)[1] >= BEFORE - 0.5).map(({ x, z }) => ({ x, z, r: 0.25 }))
  }

  /** `crowd` is the result of loadPeople(). Nobody comes in who has the face of one of the `others` in the room. */
  update(dt, player, crowd, others = []) {
    Object.assign(this, { pool: crowd.pool, wardrobe: crowd.wardrobe, player, sees: (p) => crowd.drawing.sees(p.x, p.y, p.z) })
    if (!this.person) return this.#invite(dt, others)
    const { person: p, steps } = this
    const from = { x: p.x, z: p.z }
    const [step] = steps
    let act = 'idle'
    if (step.run) {
      steps.shift()
      step.run()
      if (!this.person) return
    } else if (step.to) {
      const [x, z] = step.to
      act = 'walk'
      if (this.#isBlocked(player, x, z)) {
        act = 'idle'
        if ((this.blocked += dt) > PATIENCE) this.#giveWay(player)
      }
      else if (stepTo(p, { x, z }, (p.character.clips[p.acts.walk].speed || 1.2) * p.scale * PACE, dt)) steps.shift()
    } else if (step.slide) {
      const share = Math.min(1, dt / step.time)
      act = step.act
      for (const k of ['x', 'y', 'z']) p[k] += (step.slide[k] - p[k]) * share
      turn(p, step.slide.heading, dt)
      if ((step.time -= dt) <= 0) steps.shift()
    } else {
      act = step.act
      turn(p, step.heading ?? p.heading, dt)
      if (step.isWarm) this.#change(true)
      if (step.until ? step.until() : (step.wait -= dt) <= 0) steps.shift()
    }
    if (act !== 'sit' && act !== 'dine' && !step.slide) {
      p.floor = this.walk(p.x, p.z, p.floor)
      p.y += (p.floor - p.y) * Math.min(1, CLIMB * dt)
    }
    this.#dress(p)
    if (act === 'walk') play(p.motion, p.acts.walk)
    else linger(p, act, dt)
    advance(p.motion, p.character.clips, dt, act === 'walk' ? Math.hypot(p.x - from.x, p.z - from.z) / p.scale : 0)
  }

  /** The page does not draw the room any more. A visitor on the street goes on as a passer-by, and one in the room stays there. */
  close() {
    if (this.person && !this.person.inside) this.#release()
  }

  /** The room leaves the memory. */
  leave() {
    if (this.twin) this.wardrobe.giveBack(this.twin)
    this.twin = null
  }

  /** Takes the coat and the hat off or puts them on, while the player does not look. Returns whether the visitor is dressed like that. */
  #change(isWarm) {
    const { person: p, twin } = this
    if (Boolean(p.outdoors) === isWarm) return true
    if (this.sees(p) || !twin || (isWarm && !twin.isReady)) return false
    if (isWarm) undress(p, twin)
    else wrapUp(p)
    return true
  }

  #at = (u, v) => this.room.frame.at(u, v)

  #heading(degrees) {
    const { n } = this.room.stand([0, 0], degrees, 0)
    return Math.atan2(n[0], n[1])
  }

  /** The light of the room and the shadow on its floor. */
  #dress(p) {
    const [, v] = this.room.frame.local(p.x, p.z)
    const isInside = v > 0
    if (p.inside === isInside) return
    Object.assign(p, { inside: isInside, light: isInside ? 'room' : null, slope: isInside ? { y: this.floor, pitch: 0, roll: 0 } : null })
  }

  /** Whether the player stands on the next metre of the way to a place. */
  #isBlocked(player, x, z) {
    const { person: p } = this
    const away = Math.hypot(x - p.x, z - p.z)
    const share = Math.min(1, AHEAD / (away || 1))
    return away > 0 && distanceToSegment(player.x, player.z, [p.x, p.z], [p.x + (x - p.x) * share, p.z + (z - p.z) * share]) < BODIES && (player.x - p.x) * (x - p.x) + (player.z - p.z) * (z - p.z) > 0
  }

  #go(way) {
    return way.map((place) => ({ to: this.#at(...place), place }))
  }

  /** The player stands in the way. */
  #giveWay(player) {
    this.blocked = 0
    const { person, steps, room } = this
    const from = room.frame.local(person.x, person.z)
    const [{ to, place, isBack }] = steps
    if (from[1] < BEFORE - 0.1) this.#stepAside(player, to)
    else if (place && isIn(from) && isIn(place)) this.#goAround(player)
    else if (place && !isBack) this.#stepBack(isIn(place))
  }

  /** Around a player who stands on the street, on the side where the visitor is already. */
  #stepAside({ x, z }, [tx, tz]) {
    const { person: p, steps } = this
    const far = Math.hypot(tx - p.x, tz - p.z)
    const [dx, dz] = [(tx - p.x) / far, (tz - p.z) / far]
    const side = (p.x - x) * dz - (p.z - z) * dx < 0 ? -1 : 1
    const beside = (ahead) => ({ to: [x + dx * ahead + dz * side * ASIDE, z + dz * ahead - dx * side * ASIDE] })
    steps.unshift(beside(-ASIDE), beside(ASIDE))
  }

  /** Out of the doorway to the side that the visitor comes from, so that the player can pass, and then the same way again. */
  #stepBack(isComing) {
    const { steps, room } = this
    const { u } = room.doors[0]
    const inside = [u, BEHIND]
    const way = isComing ? [] : [inside, ...(this.find(inside, room.visits.order.at) ?? [])]
    const back = isComing ? [{ to: this.#joint(), isBack: true }] : this.#go(way).map((step) => ({ ...step, isBack: true }))
    const again = isComing ? this.#go([[u, BEFORE], inside]) : this.#go([...way].reverse())
    const isFree = () => distanceToSegment(this.player.x, this.player.z, this.#at(u, BEFORE - 0.5), this.#at(u, BEHIND + 0.7)) > CLEAR
    while (isComing && steps[0].place && steps[0].place[1] <= BEHIND) steps.shift()
    steps.unshift(...back, { until: isFree, act: 'idle' }, ...again)
  }

  /** A new way in the room when the player stands in the way. Without one the visitor waits. */
  #goAround({ x, z }) {
    const { person: p, steps, room } = this
    const until = steps.findIndex(({ place }) => !place || !isIn(place))
    const from = room.frame.local(p.x, p.z)
    if (until < 1 || !isIn(from)) return
    const { place, isBack } = steps[until - 1]
    const way = this.find(from, place, [{ x, z, r: BODIES }])
    if (way) steps.splice(0, until, ...this.#go(way).map((step) => ({ ...step, isBack })))
  }

  #invite(dt, others) {
    if ((this.next -= dt) > 0) return
    // A look at all people each half a second is enough.
    this.next = 0.5
    const { pool, room } = this
    const { network } = pool.strollers
    const { u } = room.doors[0]
    if (this.version !== network.version) Object.assign(this, { version: network.version, path: nearestPath(network, this.#at(u, BEFORE), JOIN) })
    if (!this.path) return
    const place = this.#joint()
    const person = pool.people.find((p) => p.character.age !== 'child' && !others.some((q) => q.character.id === p.character.id) && !p.partner && !p.street && !p.waits && Math.hypot(p.x - place[0], p.z - place[1]) < PASSING)
    const order = room.visits.order
    const way = person && this.find([u, BEHIND], order.at)
    if (!way) return
    pool.people = pool.people.filter((p) => p !== person)
    Object.assign(person, { isGuest: true, pause: 0 })
    Object.assign(this, { person, twin: this.wardrobe.take(person.character) })
    this.steps = [
      ...this.#go([[u, BEFORE], [u, BEHIND], ...way]),
      { wait: this.random.range(...ORDER), act: 'talk', heading: this.#heading(order.turn) },
      { run: () => this.#served() },
    ]
  }

  /** Where the way to the door leaves the path. */
  #joint() {
    const { edge: { line, along }, s } = this.path
    const i = Math.max(1, along.findIndex((v) => v >= s))
    const share = (s - along[i - 1]) / (along[i] - along[i - 1] || 1)
    return [0, 1].map((k) => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * share)
  }

  #served() {
    const { person: p, room: { visits: { order, seats, meal } }, random } = this
    p.act = 'drink'
    const seat = random() < TAKEAWAY ? null : random.pick(seats)
    const way = seat && this.find(order.at, seat.at)
    if (!way) return this.#leave(order.at)
    const [x, z] = this.#at(...seat.at)
    const heading = this.#heading(seat.turn)
    const up = this.#at(...way.at(-1))
    const { table = TOP } = seat
    const dines = seat.seat < BAR && Boolean(p.character.acts.dine)
    const act = dines ? 'dine' : 'sit'
    this.steps = [
      ...this.#go(way),
      { run: () => { Object.assign(p, { act, meal: dines ? mealOf(meal, this.floor + table) : null }) } },
      { slide: { x, z, y: sittingAt(p, this.floor, seat.seat, dines && table), heading }, time: SIT, act },
      { wait: random.range(...STAY), act, heading, isWarm: true },
      { until: () => this.#change(false), act, heading },
      { run: () => { p.meal = null } },
      { slide: { x: up[0], z: up[1], y: this.floor, heading }, time: SIT, act: 'idle' },
      { run: () => this.#leave(way.at(-1)) },
    ]
  }

  #leave(from) {
    const { u } = this.room.doors[0]
    this.steps = [...this.#go([...(this.find(from, [u, BEHIND]) ?? []), [u, BEHIND], [u, BEFORE]]), { run: () => this.steps.push({ to: this.#joint() }, { run: () => this.#release() }) }]
  }

  #release() {
    this.leave()
    const { person: p, path, pool } = this
    Object.assign(p, { isGuest: false, inside: false, light: null, slope: null, floor: p.y })
    pool.strollers.adopt(p, path.edge, path.s, path.side || (this.random() < 0.5 ? 1 : -1))
    pool.people.push(p)
    Object.assign(this, { person: null, steps: [], next: this.random.range(...NEXT) })
  }
}
