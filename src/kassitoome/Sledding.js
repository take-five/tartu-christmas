import { advance, play } from '../people/playback.js'
import { turn } from '../people/turn.js'
import { DOWNHILL, LANES, WATCHERS, locate, place } from './site.js'
import { KINDS } from './sleds.js'
import { slopeAt } from './slope.js'

const { sin, cos, hypot, atan2, max, min, abs, sqrt, floor } = Math
const G = 9.8
/** Air and soft snow slow a sled down by this share of the square of its speed, in 1/m. */
const DRAG = 0.028
/** Children brake with their feet: gently before the end of the ride, and hard for a person in the lane, in m/s². */
const [BRAKE, STOP] = [2.1, 6]
/** Half the width of a lane that must be free, and the free way behind a person, in metres. */
const [LANE, KEEP] = [1.7, 1.6]
/** Seconds to sit down and to get up. */
const [MOUNT, RISE] = [1.3, 0.9]
/** The rope from the hand to the middle of the sled, in metres. */
const ROPE = 1.35
/** People stop when somebody is this near in front of them. */
const NOTICE = 1.5
/** The distance from the player in metres, and the speed of a step aside in m/s. */
const [BODY, ASIDE] = [0.75, 2.2]
const PER_LANE = 4

/**
 * Children who ride down the slope, walk up beside it with the sled, and wait for their turn, and parents who watch.
 * It needs no characters. Whoever draws the people gives them one.
 */
export class Sledding {
  constructor({ ground, random }) {
    Object.assign(this, { ground, random })
    this.children = LANES.flatMap((lane, l) => Array.from({ length: PER_LANE }, (_, k) => {
      const kind = (l * PER_LANE + k + l) % KINDS.length
      const [s, o] = lane.queue[min(k, lane.queue.length - 1)]
      const child = { act: 'wait', lane, order: l * PER_LANE + k, kind, colour: floor(random() * 6), stage: 'climb', way: [[s, o]], pace: random.range(0.85, 1.12), v: 0, time: 0, lift: 0, pitch: 0, roll: 0, heading: DOWNHILL }
      // Everybody starts on the way up, at a different height.
      const start = k ? [6 + k * 9, l ? 9 + (l === 1 ? 2.6 : 0) : -9] : [s, o]
      const [x, z] = place(...start)
      if (k) child.way = lane.up(start[0]).filter(([to]) => to < start[0])
      Object.assign(child, { x, z, y: ground(x, z), sled: { x, z: z + ROPE, heading: DOWNHILL + Math.PI } })
      return child
    }))
    this.parents = WATCHERS.map(({ at, to, act }) => {
      const [[x, z], [tx, tz]] = [place(...at), place(...to)]
      const facing = atan2(tx - x, tz - z)
      return { stage: 'watch', act, x, z, y: ground(x, z), heading: facing, facing, turns: act === 'talk' ? 0.15 : 0.5, time: random() * 30 }
    })
    this.people = [...this.children, ...this.parents]
  }

  update(dt, player) {
    for (const p of this.parents) {
      p.time += dt
      p.heading = p.facing + p.turns * sin(p.time * 0.23)
      this.#move(p, p.act, dt, 0)
    }
    for (const c of this.children) {
      c.time += dt
      this[c.stage](c, dt, player)
      if (c.stage === 'climb' || c.stage === 'approach' || c.stage === 'rise') this.#giveWay(c, player, dt)
      this.#dragSled(c)
    }
  }

  /** Plays a clip, when the person has a body already. */
  #move(p, act, dt, moved) {
    if (!p.character) return
    play(p.motion, p.acts[act])
    advance(p.motion, p.character.clips, dt, moved / p.scale)
  }

  /** Steps aside when the player comes too near. */
  #giveWay(c, player, dt) {
    const [dx, dz] = [c.x - player.x, c.z - player.z]
    const far = hypot(dx, dz) || 1e-3
    if (far > BODY) return
    const step = min(BODY - far, ASIDE * dt)
    c.x += (dx / far) * step
    c.z += (dz / far) * step
    c.y = this.ground(c.x, c.z)
  }

  /** Walks along the points of the way, and then waits at the free place that is nearest to the start. */
  climb(c, dt, player) {
    const { queue } = c.lane
    if (c.way.length < 1) {
      const next = (c.spot ?? queue.length) - 1
      const isTaken = (spot) => this.children.some((q) => q !== c && q.lane === c.lane && q.spot === spot)
      if (c.spot === 0 && this.#isClear(c, player)) {
        Object.assign(c, { stage: 'approach', spot: undefined, way: [[-0.9, c.lane.o], [0, c.lane.o]] })
      } else if (next >= 0 && !isTaken(next)) Object.assign(c, { spot: next, way: [queue[next]] })
      else {
        turn(c, DOWNHILL + 0.3 * sin(c.time * 0.4 + c.order), dt * 0.5)
        this.#move(c, 'idle', dt, 0)
        return
      }
    }
    this.#walk(c, dt, player)
  }

  approach(c, dt, player) {
    this.#walk(c, dt, player)
    if (c.way.length) return
    const [x, z] = place(0, c.lane.o)
    Object.assign(c, { stage: 'mount', time: 0, from: { ...c.sled, cx: c.x, cz: c.z }, at: { x, z } })
  }

  /** The child pulls the sled below and sits down. */
  mount(c, dt) {
    const t = min(1, c.time / MOUNT)
    const share = t * t * (3 - 2 * t)
    c.heading += atan2(sin(DOWNHILL - c.heading), cos(DOWNHILL - c.heading)) * min(1, dt * 5)
    c.x = c.from.cx + (c.at.x - c.from.cx) * share
    c.z = c.from.cz + (c.at.z - c.from.cz) * share
    const lean = slopeAt(this.ground, c.x, c.z, c.heading)
    Object.assign(c, { y: lean.y, pitch: lean.pitch * share, roll: lean.roll * share, lift: KINDS[c.kind].lift * share })
    c.sled = { x: c.from.x + (c.x - c.from.x) * share, z: c.from.z + (c.z - c.from.z) * share, heading: c.from.heading + atan2(sin(DOWNHILL - c.from.heading), cos(DOWNHILL - c.from.heading)) * share }
    this.#move(c, t > 0.6 ? KINDS[c.kind].act : 'idle', dt, 0)
    if (t === 1) Object.assign(c, { stage: 'ride', s: 0, v: 0.6, time: 0, end: this.random.range(...c.lane.ends), swing: this.random.range(0, 6), spin: c.heading - DOWNHILL })
  }

  ride(c, dt, player) {
    const kind = KINDS[c.kind]
    const [px, pz] = locate(player.x, player.z)
    const { pitch } = slopeAt(this.ground, c.x, c.z, DOWNHILL)
    c.v += (G * (sin(pitch) - kind.friction * cos(pitch)) - DRAG * c.v ** 2) * dt
    // A child pushes with the feet at the start.
    if (c.s < 2) c.v = max(c.v, 0.8)
    c.v = min(c.v, sqrt(max(0, 2 * BRAKE * (c.end - c.s))))
    const ahead = abs(pz - c.lane.o) < LANE && px > c.s - 0.5 ? px - c.s - KEEP : Infinity
    c.v = max(0, min(c.v, sqrt(max(0, 2 * STOP * ahead))))
    c.s += c.v * dt
    // Nobody rides in a straight line.
    const wave = (s) => 0.22 * (sin(s * 0.21 + c.swing) - sin(c.swing))
    const [x, z] = place(c.s, c.lane.o + wave(c.s))
    const [ax, az] = place(c.s + 0.5, c.lane.o + wave(c.s + 0.5))
    Object.assign(c, { x, z, heading: atan2(ax - x, az - z) + (kind.spins ?? 0) * sin(c.s * 0.13 + c.swing) * min(1, c.s / 8) })
    Object.assign(c, slopeAt(this.ground, x, z, c.heading), { sled: { x, z, heading: c.heading } })
    this.#move(c, kind.act, dt, 0)
    if (c.v < 0.12 && c.time > 2) Object.assign(c, { stage: 'rise', time: 0, v: 0 })
  }

  /** Gets up and steps off the sled. */
  rise(c, dt) {
    const t = min(1, c.time / RISE)
    const from = dt / max(dt, RISE - c.time + dt)
    c.pitch *= 1 - from
    c.roll *= 1 - from
    c.lift *= 1 - from
    this.#move(c, 'idle', dt, 0)
    if (t === 1) Object.assign(c, { stage: 'climb', spot: undefined, pitch: 0, roll: 0, lift: 0, way: c.lane.up(c.s) })
  }

  #walk(c, dt, player) {
    const [[s, o]] = c.way
    const [tx, tz] = place(s, o)
    const error = turn(c, atan2(tx - c.x, tz - c.z), dt)
    const far = hypot(tx - c.x, tz - c.z)
    const up = max(0, this.ground(c.x + sin(c.heading), c.z + cos(c.heading)) - this.ground(c.x, c.z))
    const step = this.#isBlocked(c, player) ? 0 : min(far, c.pace * (1 - 0.7 * min(0.5, up)) * max(0, cos(error)) * dt)
    c.x += sin(c.heading) * step
    c.z += cos(c.heading) * step
    c.y = this.ground(c.x, c.z)
    this.#move(c, step > 0.12 * dt ? 'pull' : 'idle', dt, step)
    if (hypot(tx - c.x, tz - c.z) < 0.25) c.way.shift()
  }

  #isBlocked(c, player) {
    const [fx, fz] = [sin(c.heading), cos(c.heading)]
    const isAhead = (p, q, dx, dz) => {
      const [x, z] = [q.x - p.x, q.z - p.z]
      const far = hypot(x, z)
      return far < NOTICE && x * dx + z * dz > far * 0.6
    }
    if (isAhead(c, player, fx, fz)) return true
    return this.people.some((q) => q !== c && q.stage !== 'ride' && isAhead(c, q, fx, fz)
      // Of two children who meet, one goes first.
      && !(q.order > c.order && q.stage === 'climb' && isAhead(q, c, sin(q.heading), cos(q.heading))))
  }

  /** Whether the lane is free down to its end. */
  #isClear(c, player) {
    const { o, ends } = c.lane
    const isIn = (p) => {
      const [s, across] = locate(p.x, p.z)
      return abs(across - o) < LANE && s > -0.8 && s < ends[1] + 2
    }
    return !isIn(player) && !this.children.some((q) => q !== c && (isIn(q) || (q.lane === c.lane && q.stage === 'approach')))
  }

  /** A rope pulls the sled behind a child who walks. */
  #dragSled(c) {
    if (c.stage === 'mount' || c.stage === 'ride') return
    const { sled } = c
    const [dx, dz] = [c.x - sled.x, c.z - sled.z]
    const far = hypot(dx, dz)
    if (far <= ROPE) return
    c.sled = { x: c.x - (dx / far) * ROPE, z: c.z - (dz / far) * ROPE, heading: atan2(dx, dz) }
  }
}

