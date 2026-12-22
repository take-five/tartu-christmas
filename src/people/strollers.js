import { connect, pointOn, roomAt, sideFor } from './network.js'
import { advance, createMotion, play } from './playback.js'
import { turn } from './turn.js'

// People walk towards a point this far ahead on their path. This rounds the corners.
const AHEAD = 0.9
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

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/**
 * Moves people along walkable pieces of paths. They keep to the free room beside
 * the path, step around each other, and stop sometimes to talk or to look around.
 * `walk(x, z, fromY)` gives the floor for a person at height `fromY`.
 */
export class Strollers {
  constructor({ paths, walk, random }) {
    Object.assign(this, { walk, random, network: connect(paths) })
  }

  /** `who` is { character, acts, scale, width, look }. */
  create(who, edge, s) {
    const { random } = this
    const { speed, duration } = who.character.clips[who.acts.walk]
    const person = {
      ...who, motion: createMotion(who.acts.walk, random() * duration), edge, s, dir: random() < 0.5 ? 1 : -1, lane: random(), dodge: 0,
      pace: speed * who.scale * random.range(0.88, 1.1), speed: 0, blocked: 0, pause: 0, nextLook: random.range(5, 70), nextTalk: random.range(0, 20), partner: null,
    }
    const { x, z, heading } = this.#aim(person)
    // The height at the start of the piece tells whether the path goes over a bridge or under it.
    let floor = edge.y
    for (let d = 0; d < s; d += 0.5) {
      const p = pointOn(edge, d)
      floor = this.walk(p.x, p.z, floor)
    }
    floor = this.walk(x, z, floor)
    return Object.assign(person, { x, z, floor, y: floor, heading })
  }

  step(p, dt, player, near) {
    const from = { x: p.x, z: p.z }
    p.nextLook -= dt
    p.nextTalk -= dt
    if (p.pause > 0) this.#wait(p, dt)
    else this.#stroll(p, dt, player, near)
    this.#keepApart(p, player, near)
    this.#keepToPath(p)
    // Several people can push at once. A person gives way at a run at most.
    const share = Math.min(1, (QUICKEST * dt) / Math.hypot(p.x - from.x, p.z - from.z) || 0)
    p.x = from.x + (p.x - from.x) * share
    p.z = from.z + (p.z - from.z) * share
    p.floor = this.walk(p.x, p.z, p.floor)
    p.y += (p.floor - p.y) * Math.min(1, CLIMB * dt)

    const moved = Math.hypot(p.x - from.x, p.z - from.z)
    p.speed = dt > 0 ? moved / dt : 0
    play(p.motion, p.acts[p.speed > 0.15 ? 'walk' : p.partner ? 'talk' : 'idle'])
    advance(p.motion, p.character.clips, dt, moved / p.scale)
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
    if (p.partner) turn(p, Math.atan2(p.partner.x - p.x, p.partner.z - p.z), dt)
    if (p.pause > 0) return
    p.partner = null
    p.nextLook = this.random.range(20, 80)
    p.nextTalk = this.random.range(25, 60)
  }

  #stroll(p, dt, player, near) {
    if (p.nextLook < 0) {
      p.pause = this.random.range(3, 9)
      return
    }
    let aim = this.#aim(p)
    for (let i = 0; i < 6; i++) {
      const gap = AHEAD - Math.hypot(aim.x - p.x, aim.z - p.z)
      if (gap <= 0) break
      this.#carryOn(p, Math.max(0.05, gap))
      aim = this.#aim(p)
    }
    const error = turn(p, Math.atan2(aim.x - p.x, aim.z - p.z), dt)
    const { free, aside } = this.#lookAhead(p, dt, player, near)
    if (p.pause > 0) return
    p.blocked = free < 0.2 ? p.blocked + dt : 0
    if (p.blocked > PATIENCE) Object.assign(p, { dir: -p.dir, blocked: 0, dodge: 0 })
    const step = p.pace * free * Math.max(0, Math.cos(error)) * dt
    p.x += Math.sin(p.heading) * step
    p.z += Math.cos(p.heading) * step
    // Two people who stand face to face would wait for each other without this step to the side.
    const sidestep = aside * SIDESTEP * (1 - free) * dt
    p.x -= Math.cos(p.heading) * sidestep
    p.z += Math.sin(p.heading) * sidestep
  }

  #carryOn(p, distance) {
    p.s += p.dir * distance
    if (p.s >= 0 && p.s <= p.edge.length) return
    const { a, b, length } = p.edge
    if (a === b) {
      p.s = (p.s + length) % length
      return
    }
    const ways = this.network.exits(p.s < 0 ? a : b)
    const others = ways.filter((w) => w.edge !== p.edge)
    const { edge, dir } = others.length ? this.#choose(others) : ways[0]
    Object.assign(p, { edge, dir: others.length ? dir : -p.dir, s: 0 })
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
    for (const q of near) if (q !== p) consider(q, BODY + 0.05)
    consider(player, PLAYER_BODY + 0.05)
    p.dodge = aside ? clamp(p.dodge + aside * 1.6 * dt, -1.6, 1.6) : Math.sign(p.dodge) * Math.max(0, Math.abs(p.dodge) - 0.5 * dt)
    return { free, aside }
  }

  #startTalk(p, q) {
    if (!(p.nextTalk < 0 && q.nextTalk < 0) || q.pause > 0) return false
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
    for (const q of near) if (q !== p) push(q, BODY)
    push(player, PLAYER_BODY)
  }

  /** Other people can push a person sideways, but not off the free room of the path. */
  #keepToPath(p) {
    const behind = Math.max(0, Math.min(p.edge.length, p.s - p.dir * AHEAD))
    const at = pointOn(p.edge, behind)
    const side = (p.z - at.z) * at.dx - (p.x - at.x) * at.dz
    const along = (p.x - at.x) * at.dx + (p.z - at.z) * at.dz
    const [left, right] = roomAt(p.edge, behind, 1)
    const excess = side - clamp(side, -left - 0.1, right + 0.1)
    // Next to a corner the person may still be on the piece before this one.
    if (!excess || Math.abs(along) > 0.6 || Math.abs(excess) > 0.5) return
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
