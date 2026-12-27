import { wayOver } from './Road.js'
import { gapTo } from './crossings.js'
import { connect, pointOn, roomAt, sideFor } from './network.js'
import { linger } from './linger.js'
import { advance, createMotion, play } from './playback.js'
import { stepsOf, turn } from './turn.js'

// People walk towards a point this far ahead on their path. This rounds the corners.
const AHEAD = 0.9
/** Metres along the path to look for the point beside a person. */
const NEAR_AIM = [0, -0.4, 0.4, -0.8, 0.8]
const BODY = 0.55
const PLAYER_BODY = 0.7
const NOTICE = 1.9
const CELL = 3
const TALK_WIDTH = 1.6
const PATIENCE = 4
/** Share of the height difference that a person climbs in one second. It smooths the steps of stairs. */
const CLIMB = 10
const QUICKEST = 3
const SIDESTEP = 0.6
/** Distance from a vehicle at which a person stops, in metres. */
const STOP_BEFORE = 1
/** People wait this far from the kerb. Somebody whom others pushed over the kerb by less than the second number still waits, in metres. */
const [KERB_ROOM, PUSHED] = [0.7, 0.6]
/** Who has only this much of the street in front of them leaves it, in metres. */
const LAST_STEP = 1
/** Seconds between two looks at the lights and the vehicles, and until the cars let a person cross away from the lights. */
const [LOOK, ASKS] = [0.25, 4]
/** A person on the street looks this far ahead for vehicles that can not stop, in metres. */
const NEXT_STEPS = 2
/** A slower vehicle stands, and people walk around it with the second speed, in m/s. */
const [STANDS, AROUND] = [0.3, 0.9]
/** People keep beside it for this long, in seconds. */
const BESIDE = 1
/** After this time in a crowd on the street people squeeze past each other, in seconds. */
const SQUEEZE = 2

/** Who comes off the street walks on, and those who wait make room. In a crowd on the street everybody goes on. */
const isPassed = (p, q) => p.street && (q.waits || p.jam > SQUEEZE)
/** People reach their pace and stop within some steps. In shares of the pace per second. */
const [STARTS, BRAKES] = [3, 6]
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/**
 * Moves people along walkable pieces of paths. They keep to the free room beside
 * the path, step around each other, and stop sometimes to talk or to look around.
 * `walk(x, z, fromY)` gives the floor for a person at height `fromY`.
 */
export class Strollers {
  /** Returns the vehicle that covers a place. People wait in front of it, and on the street they walk around it when it stands. */
  covered = () => null
  /** The streets with their lights and vehicles. Without it people cross everywhere. */
  road = null

  constructor({ paths, network = connect(paths), walk, random }) {
    Object.assign(this, { walk, random, network })
  }

  /** The place on the line of a path: { x, y, z }. */
  placeOn(edge, s) {
    // The height at the start of the piece tells whether the path goes over a bridge or under it.
    let y = edge.y
    for (let d = 0; d < s; d += 0.5) {
      const p = pointOn(edge, d)
      y = this.walk(p.x, p.z, y)
    }
    const { x, z } = pointOn(edge, s)
    return { x, y: this.walk(x, z, y), z }
  }

  /** `who` is { character, acts, scale, width, look }. */
  create(who, edge, s) {
    const { random } = this
    const person = this.adopt({ ...who, motion: createMotion(who.acts.walk, random() * who.character.clips[who.acts.walk].duration) }, edge, s, random() < 0.5 ? 1 : -1)
    const { x, z, heading } = this.#aim(person)
    const floor = this.walk(x, z, this.placeOn(edge, s).y)
    return Object.assign(person, { x, z, floor, y: floor, heading })
  }

  /** Sends a person along a path. Somebody who has a place already walks to the path from there. */
  adopt(person, edge, s, dir) {
    const { random } = this
    return Object.assign(person, {
      edge, s, dir, from: null, lane: random(), dodge: 0, pace: person.character.clips[person.acts.walk].speed * (person.character.haste ?? 1) * person.scale * random.range(0.88, 1.1),
      speed: 0, going: 1, blocked: 0, street: null, crossingWay: null, around: 0, isAside: false, jam: 0, waits: false, waited: 0, asks: null, nextGlance: 0, pause: 0, nextLook: random.range(5, 70), nextTalk: random.range(0, 20), partner: null,
    })
  }

  step(p, dt, player, near) {
    const from = { x: p.x, z: p.z }
    p.nextLook -= dt
    p.nextTalk -= dt
    if (p.pause > 0) this.#wait(p, dt)
    else this.#stroll(p, dt, player, near)
    this.#keepApart(p, player, near)
    if (p.around) p.isAside = true
    else this.#keepToPath(p, dt)
    // Those behind can not push a person who waits onto the street.
    if (p.waits && (p.x - from.x) * Math.sin(p.heading) + (p.z - from.z) * Math.cos(p.heading) > 0) Object.assign(p, from)
    // Several people can push at once. A person gives way at a run at most.
    const share = Math.min(1, (QUICKEST * dt) / Math.hypot(p.x - from.x, p.z - from.z) || 0)
    p.x = from.x + (p.x - from.x) * share
    p.z = from.z + (p.z - from.z) * share
    p.floor = this.walk(p.x, p.z, p.floor)
    p.y += (p.floor - p.y) * Math.min(1, CLIMB * dt)

    const moved = Math.hypot(p.x - from.x, p.z - from.z)
    p.speed = dt > 0 ? moved / dt : 0
    p.jam = !p.street ? 0 : p.speed < p.pace * 0.6 ? p.jam + dt : p.jam
    // Two limits, so that somebody in a slow crowd does not change between a step and a stand again and again.
    p.walks = p.speed > (p.walks ? 0.1 : 0.25)
    const stepped = p.walks ? 0 : stepsOf(p, dt)
    if (p.walks || stepped) play(p.motion, p.acts.walk)
    else linger(p, p.partner ? 'talk' : 'idle', dt)
    advance(p.motion, p.character.clips, dt, moved / p.scale + stepped)
  }

  /** Sends a person back from a place that nobody enters. They were at `x`, `z` before the step. */
  turnRound(p, x, z) {
    Object.assign(p, { x, z, dir: -p.dir, s: clamp(p.s - p.dir * 2 * AHEAD, 0, p.edge.length), dodge: 0 })
  }

  /** The point on the path that a person walks towards. */
  #aim({ edge, s, dir, lane, dodge }) {
    const p = pointOn(edge, s)
    const [dx, dz] = [p.dx * dir, p.dz * dir]
    const [left, right] = roomAt(edge, s, dir)
    const side = clamp(sideFor(edge, lane, right) + dodge, -left, right)
    return { x: p.x - dz * side, z: p.z + dx * side, heading: Math.atan2(dx, dz) }
  }

  #wait(p, dt) {
    p.pause -= dt
    this.#go(p, 0, dt)
    if (p.partner) turn(p, Math.atan2(p.partner.x - p.x, p.partner.z - p.z), dt)
    if (p.pause > 0) return
    p.partner = null
    p.nextLook = this.random.range(20, 80)
    p.nextTalk = this.random.range(25, 60)
  }

  #stroll(p, dt, player, near) {
    if (p.nextLook < 0 && !p.street && !p.waits) {
      p.pause = this.random.range(3, 9)
      return
    }
    let aim = this.#aim(p)
    for (let i = 0; i < 6; i++) {
      // On a street people don't go back to a point beside them that they missed on the way around others.
      const gap = AHEAD - (p.street ? (aim.x - p.x) * Math.sin(aim.heading) + (aim.z - p.z) * Math.cos(aim.heading) : Math.hypot(aim.x - p.x, aim.z - p.z))
      if (gap <= 0) break
      this.#carryOn(p, Math.max(0.05, gap))
      aim = this.#aim(p)
    }
    // The aim can be inside a vehicle that people walk around, so they keep the direction of the path beside it.
    p.around = Math.max(0, p.around - dt)
    const error = turn(p, p.around ? aim.heading : Math.atan2(aim.x - p.x, aim.z - p.z), dt)
    p.waits = this.#waitsAtKerb(p, aim, dt)
    if (p.waits) {
      p.blocked = p.going = 0
      return
    }
    const { free: open, aside } = this.#lookAhead(p, dt, player, near)
    if (p.pause > 0) return
    const isStopped = this.#isStopped(p, dt)
    const free = isStopped ? 0 : open
    if (isStopped) p.going = 0
    // Who stands behind people at a red light waits with them, and nobody turns round on the street.
    p.waits = free < 0.2 && !p.street && near.some((q) => q !== p && q.waits && this.#isBefore(p, q))
    p.blocked = free < 0.2 && !p.street && !p.waits ? p.blocked + dt : 0
    // The aim moves to the other side of the person.
    if (p.blocked > PATIENCE) {
      this.turnRound(p, p.x, p.z)
      p.blocked = 0
    }
    this.#go(p, free * Math.max(0, Math.cos(error)), dt)
    // Two people who stand face to face would wait for each other without this step to the side.
    const sidestep = aside * SIDESTEP * (1 - free) * dt
    p.x -= Math.cos(p.heading) * sidestep
    p.z += Math.sin(p.heading) * sidestep
  }

  /** A step ahead. The speed comes softly to a `share` of the pace. */
  #go(p, share, dt) {
    p.going += clamp(share - p.going, -BRAKES * dt, STARTS * dt)
    const step = p.pace * p.going * dt
    p.x += Math.sin(p.heading) * step
    p.z += Math.cos(p.heading) * step
  }

  /** True in front of a vehicle, and on a street also in front of one that can not stop any more. */
  #isStopped(p, dt) {
    const [dx, dz] = [Math.sin(p.heading), Math.cos(p.heading)]
    const vehicle = this.covered(p.x + dx * STOP_BEFORE, p.z + dz * STOP_BEFORE)
    if (p.street && vehicle?.v < STANDS) {
      const { place } = vehicle
      p.around = BESIDE
      const side = Math.sign((p.x - place.x) * place.dx + (p.z - place.z) * place.dz) || 1
      p.x += place.dx * side * AROUND * dt
      p.z += place.dz * side * AROUND * dt
    }
    if (vehicle) return true
    return Boolean(p.street && this.road && !this.road.isFree(p, { to: [p.x + dx * NEXT_STEPS, p.z + dz * NEXT_STEPS], length: NEXT_STEPS }, true))
  }

  #isBefore(p, q) {
    const [dx, dz] = [q.x - p.x, q.z - p.z]
    return Math.cos(q.heading - p.heading) > 0.5 && Math.hypot(dx, dz) < NOTICE && dx * Math.sin(p.heading) + dz * Math.cos(p.heading) > 0
  }

  /** Follows a person over the streets. The result is true while they must stand at the kerb. */
  #waitsAtKerb(p, aim, dt) {
    p.asks = null
    if (!this.road) return false
    // The aim is ahead of the person, who may still be on the piece before this one.
    const walked = (p.dir > 0 ? p.s : p.edge.length - p.s) - Math.hypot(aim.x - p.x, aim.z - p.z)
    let next = null
    for (const crossing of this.road.along(p.edge)) {
      const [entry, exit] = p.dir > 0 ? [crossing.from, crossing.to] : [p.edge.length - crossing.to, p.edge.length - crossing.from]
      if (walked < exit && (!next || entry < next.entry)) next = { crossing, entry, exit }
    }
    // At the end of a piece the street can go on.
    if (p.street && walked > 0 && next?.crossing !== p.street && gapTo(p.street, p.x, p.z) > 0) p.street = null
    if (!next) return false
    const { crossing, entry, exit } = next
    const gap = gapTo(crossing, p.x, p.z)
    if (p.street) {
      // The street can go on behind the end of a piece.
      if (p.street === crossing || (entry < 0.1 && gap < KERB_ROOM)) {
        p.street = crossing
        p.crossingWay = wayOver(p, crossing)
        return false
      }
    }
    if (gap > KERB_ROOM || entry - walked > KERB_ROOM * 3) {
      p.waited = 0
      return false
    }
    const way = wayOver(p, crossing)
    const enter = () => {
      Object.assign(p, { street: crossing, crossingWay: way, waited: 0 })
      return false
    }
    // Who is on the street already, or nearly on its other side, goes on.
    const isLeaving = exit < p.edge.length - 0.1 && exit - walked < Math.max(walked - entry, LAST_STEP)
    if (gap < -PUSHED || isLeaving) return enter()
    p.street = null
    p.waited += dt
    const asked = crossing.isMarked && !crossing.gate && p.waited > ASKS
    if (asked) p.asks = way
    if ((p.nextGlance -= dt) > 0) return true
    p.nextGlance = LOOK
    return this.road.isOpen(p, crossing, way, asked) ? enter() : true
  }

  #carryOn(p, distance) {
    p.s += p.dir * distance
    if (p.s >= 0 && p.s <= p.edge.length) return
    const { a, b, length } = p.edge
    if (a === b) {
      Object.assign(p, { s: (p.s + length) % length, from: null })
      return
    }
    const ways = this.network.exits(p.s < 0 ? a : b)
    const others = ways.filter((w) => w.edge !== p.edge)
    // Where a path ends at the kerb people turn round, and wait for the next chance to cross.
    if (!others.length) p.street = null
    const { edge, dir } = others.length ? this.#choose(others) : ways[0]
    Object.assign(p, { from: { edge: p.edge, dir: p.dir }, edge, dir: others.length ? dir : -p.dir, s: 0 })
    if (p.dir < 0) p.s = edge.length
  }

  /** Busy paths attract more people, or the crowd would spread evenly after some minutes. */
  #choose(ways) {
    let left = this.random() * ways.reduce((sum, { edge }) => sum + edge.crowd, 0)
    return ways.find(({ edge }) => (left -= edge.crowd) <= 0) ?? ways[0]
  }

  /** Slows down for people in front and steps aside. Returns the possible share of the pace, and the side: 1 is right, -1 is left. */
  #lookAhead(p, dt, player, near) {
    const [fx, fz] = [Math.sin(p.heading), Math.cos(p.heading)]
    let free = 1
    let aside = 0
    const consider = (q, body) => {
      const [dx, dz] = [q.x - p.x, q.z - p.z]
      const front = dx * fx + dz * fz
      const right = dz * fx - dx * fz
      if (front <= 0 || front > NOTICE) return
      if (Math.abs(right) < TALK_WIDTH && Math.cos(q.heading - p.heading) < -0.5 && this.#startTalk(p, q)) return
      if (Math.abs(right) > body) return
      free = Math.min(free, clamp((Math.hypot(dx, dz) - body - 0.15) / 0.8, 0, 1))
      aside = right < -0.1 ? 1 : right > 0.1 ? -1 : 1
    }
    for (const q of near) if (q !== p && !isPassed(p, q)) consider(q, BODY + 0.05)
    consider(player, PLAYER_BODY + 0.05)
    p.dodge = aside ? clamp(p.dodge + aside * 1.6 * dt, -1.6, 1.6) : Math.sign(p.dodge) * Math.max(0, Math.abs(p.dodge) - 0.5 * dt)
    return { free, aside }
  }

  #startTalk(p, q) {
    if (!(p.nextTalk < 0 && q.nextTalk < 0) || q.pause > 0 || p.street || q.street || q.waits) return false
    // Most people pass each other without a word.
    p.nextTalk = q.nextTalk = 20
    if (this.random() > 0.35) return false
    p.pause = q.pause = this.random.range(8, 22)
    p.partner = q
    q.partner = p
    return true
  }

  #keepApart(p, player, near) {
    const push = (q, body) => {
      const [dx, dz] = [p.x - q.x, p.z - q.z]
      if (Math.abs(dx) > body || Math.abs(dz) > body) return
      const d = Math.hypot(dx, dz) || 1e-3
      if (d >= body) return
      p.x += (dx / d) * (body - d)
      p.z += (dz / d) * (body - d)
    }
    for (const q of near) if (q !== p && !isPassed(p, q)) push(q, BODY)
    push(player, PLAYER_BODY)
  }

  /** Other people can push a person sideways, but not off the free room of the path. Who has walked around a vehicle comes back at a walk. */
  #keepToPath(p, dt) {
    const way = (p.dir > 0 ? p.s : p.edge.length - p.s) - AHEAD
    // The person walks behind the aim, and may still be on the piece before this one.
    const { edge, dir } = way < 0 && p.from ? p.from : p
    const walked = way < 0 && p.from ? edge.length + way : way
    const near = dir > 0 ? walked : edge.length - walked
    // At a bend a person who steps around others is beside a point of the path that comes sooner or later than that.
    const [behind, at] = NEAR_AIM.map((d) => clamp(near + d, 0, edge.length)).map((v) => [v, pointOn(edge, v)])
      .reduce((a, b) => (Math.hypot(p.x - b[1].x, p.z - b[1].z) < Math.hypot(p.x - a[1].x, p.z - a[1].z) - 0.01 ? b : a))
    const side = (p.z - at.z) * at.dx - (p.x - at.x) * at.dz
    const along = (p.x - at.x) * at.dx + (p.z - at.z) * at.dz
    const [left, right] = roomAt(edge, behind, 1)
    const off = side - clamp(side, -left - 0.1, right + 0.1)
    if (!off) p.isAside = false
    const excess = p.isAside ? clamp(off, -AROUND * dt, AROUND * dt) : off
    if (!off || Math.abs(along) > 0.6 || Math.abs(off) > 0.5) return
    p.x += at.dz * excess
    p.z -= at.dx * excess
  }
}

/** Sorts people into square cells. The result lists everyone in the cells around a person. */
export function neighbours(people) {
  const cells = new Map()
  const cell = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)
  for (const p of people) {
    const id = cell(p.x, p.z)
    if (cells.has(id)) cells.get(id).push(p)
    else cells.set(id, [p])
  }
  return ({ x, z }) => [-CELL, 0, CELL].flatMap((dx) => [-CELL, 0, CELL].flatMap((dz) => cells.get(cell(x + dx, z + dz)) ?? []))
}
