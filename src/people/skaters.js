import { FOUNTAIN, RINK, place } from '../square/layout.js'
import { BLADE } from './gear/skates.js'
import { advance, play } from './playback.js'
import { isIn } from './share.js'
import { turn } from './turn.js'

const { sin, cos, PI, hypot, min, max, abs, sign } = Math
/** Ice between the body of a skater and the fountain, and between the body and the boards, in metres. */
const [INNER, OUTER] = [1, 1.05]
/** Two skaters keep this distance from side to side, and a slower one in front has at least the second distance. */
const [BESIDE, BEHIND] = [1.8, 1.7]
/** The player gets less room, or everybody would have to stop at the narrow side of the ice. */
const PLAYER_ROOM = 1.6
/** Seconds that a skater looks ahead, and the shortest way, in metres. */
const [FORESEES, NEAREST_LOOK] = [2.4, 3]
/** Skaters nearer than this, in metres of the way, change the speed by this share. */
const [SPREADS, PRESSURE] = [12, 0.22]
/** The quickest move to the side and the quickest change of it, in m/s and m/s². */
const [SIDEWAYS, EASE] = [1, 2.6]
const [SPEEDS_UP, BRAKES] = [0.9, 2.8]
/** Slower than this a person stands. */
const STANDS = 0.22
/** The body moves this far to each side, in metres, because each stroke goes a little outwards. */
const SWAY = 0.085
const FALL = 9.8
/** Seconds. */
const PATIENCE = 2.5

const clamp = (v, lo, hi) => max(lo, min(hi, v))
const wrap = (a) => Math.atan2(sin(a), cos(a))

/** The radius of the ice at an angle from the middle, for lanes from 0 beside the fountain to 1 beside the boards. */
function lanesAt(a) {
  const edge = 1 / hypot(cos(a) / RINK.ru, sin(a) / RINK.rv)
  return [FOUNTAIN.radius + INNER, edge - OUTER]
}

/** The place on the ice for an angle and a lane, in metres from the middle of the rink. */
export function onIce(a, lane) {
  const [inner, outer] = lanesAt(a)
  const r = inner + (outer - inner) * lane
  return [r * cos(a), r * sin(a)]
}

// Those who stand on the ice: the angle, the lane and what they do. Lane 1.05 is at the boards.
const STANDING = [
  { a: 2.05, lane: 0.97, act: 'talk', to: [2.19, 0.95] },
  { a: 2.19, lane: 0.95, act: 'talk', to: [2.05, 0.97] },
  { a: 4.3, lane: 1.07, act: 'cling' },
  { a: 5.45, lane: 1.07, act: 'cling', child: true },
  { a: 0.62, lane: 0.98, act: 'idle', to: [0.62, 0] },
]
/** Most skate the same way round. One slow skater near the fountain goes the other way. */
const MOVING = [2.9, 2.2, 1.7, 2.5, 3.3, 1.5, 2.0, 2.7, 1.3, 2.3, 1.8, 1.4]
const CHILDREN = new Set([3, 7, 10])
const AGAINST = 11

/** The people on the ice. `spawn(extra, who)` makes a person. */
export class Skaters {
  /** Others on the ice who move by themselves: { u, v, vu, vv }, as for the people here. */
  guests = []

  constructor({ spawn, random, ice, share = 1 }) {
    Object.assign(this, { random, ice })
    const pair = () => Math.floor(random() * 5)
    this.standing = STANDING.map(({ a, lane, act, to, child }) => {
      const at = onIce(a, lane)
      const [u, v] = to ? onIce(...to) : [at[0] * 2, at[1] * 2]
      const [x, z] = place(RINK.u + at[0], RINK.v + at[1])
      const [tx, tz] = place(RINK.u + u, RINK.v + v)
      return spawn({ kind: 'rest', skates: pair(), lift: BLADE, act, u: at[0], v: at[1], vu: 0, vv: 0, x, z, y: ice, facing: Math.atan2(tx - x, tz - z) }, { child, adult: !child, carries: false })
    })
    this.moving = MOVING.flatMap((pace, k) => {
      if (!isIn(k, share)) return []
      const [a, lane] = [(k / MOVING.length) * PI * 2, k === AGAINST ? 0.1 : ((k * 5) % 11) / 10]
      const child = CHILDREN.has(k)
      const [x, z] = place(...onIce(a, lane).map((n, i) => n + [RINK.u, RINK.v][i]))
      return spawn({ kind: 'skate', skates: pair(), lift: BLADE, x, z, y: ice, a, lane, home: lane, way: k === AGAINST ? -1 : 1, pace, tempo: random.range(0.88, 1.1), speed: pace * 0.7, aside: 0, glides: false, change: random.range(2, 9), wander: random.range(3, 12) }, { child, adult: !child, carries: false })
    })
    for (const p of this.moving) {
      // Everybody starts inside another stroke.
      Object.assign(p.motion, { clip: p.acts.skate, from: p.acts.skate, time: random() * p.character.clips[p.acts.skate].duration })
      this.#settle(p, 0)
    }
    this.people = [...this.standing, ...this.moving]
  }

  /** Somebody who does not skate now. */
  rest(p, dt) {
    p.heading = p.facing
    play(p.motion, p.acts[p.act])
    advance(p.motion, p.character.clips, dt, 0)
  }

  /** `player` is { x, z }. Skaters go around the player too. */
  skate(p, dt, player) {
    p.wander -= dt
    if (p.wander < 0) Object.assign(p, { wander: this.random.range(5, 14), home: p.way < 0 ? this.random.range(0, 0.2) : this.random.range(0, 1) })
    const { speed, aside } = this.#plan(p, player)
    // Who goes against the others and finds no way through turns round.
    p.stuck = p.way < 0 && p.speed < STANDS ? (p.stuck ?? 0) + dt : 0
    if (p.stuck > PATIENCE) p.way = 1
    p.speed += clamp(speed - p.speed, -BRAKES * dt, SPEEDS_UP * dt)
    p.aside += clamp(aside - p.aside, -EASE * dt, EASE * dt)
    const [inner, outer] = lanesAt(p.a)
    const width = outer - inner
    const from = onIce(p.a, p.lane)
    const ahead = onIce(p.a + 0.01 * p.way, p.lane)
    p.a = wrap(p.a + (p.way * 0.01 * p.speed * dt) / hypot(ahead[0] - from[0], ahead[1] - from[1]))
    p.lane = clamp(p.lane + (p.aside * dt) / width, 0, 1)
    this.#settle(p, dt)
  }

  /** The speed and the move to the side (positive to the boards) that keep a skater clear of all others. */
  #plan(p, player) {
    const [inner, outer] = lanesAt(p.a)
    const r = inner + (outer - inner) * p.lane
    let aside = clamp((p.home - p.lane) * (outer - inner) * 0.5, -0.45, 0.45)
    let speed = Infinity
    let [push, crowd] = [0, 0]
    const consider = (q, room) => {
      const qr = hypot(q.u, q.v)
      const front = p.way * wrap(Math.atan2(q.v, q.u) - p.a) * r
      const out = qr - r
      // The speed of the other one along the way of this skater.
      const along = p.way * (q.vv * cos(p.a) - q.vu * sin(p.a))
      crowd += sign(front) * max(0, 1 - abs(front) / SPREADS)
      const reach = NEAREST_LOOK + max(0, p.speed - along) * FORESEES
      if (front < -1.2 || front > reach || abs(out) > room + 0.6) return
      const near = 1 - clamp(max(0, front - 1) / reach, 0, 1)
      if (abs(out) < room) {
        // Away from the other one, or to the side with more ice. A gap that is too narrow is no way.
        const wanted = abs(out) > 0.35 ? -sign(out) : outer - qr > qr - inner ? 1 : -1
        const fits = front < 0.8 || (wanted > 0 ? outer - qr : qr - inner) > room * 0.75
        push += (fits ? wanted : -wanted) * (room - abs(out)) * near * 2.8
      }
      if (front > 0.2 && abs(out) < room * 0.62) speed = min(speed, max(0, max(0, along) + (front - BEHIND * (room / BESIDE)) * 0.9))
    }
    for (const q of [...this.people, ...this.guests]) if (q !== p) consider(q, BESIDE)
    const own = this.#fromMiddle(player)
    if (hypot(...own) < RINK.ru) consider({ u: own[0], v: own[1], vu: 0, vv: 0 }, PLAYER_ROOM)
    // People ahead and behind press like a spring, or the quick ones would gather behind the slow ones.
    speed = min(speed, p.pace * (p.glides ? 0.72 : 1) * clamp(1 - PRESSURE * crowd, 0.55, 1.3))
    if (push) aside = clamp(aside * 0.3 + push, -SIDEWAYS, SIDEWAYS)
    // Nobody moves quickly to the side without moving ahead.
    aside = clamp(aside, -0.35 - p.speed * 0.5, 0.35 + p.speed * 0.5)
    return { speed, aside }
  }

  #fromMiddle({ x, z }) {
    const [ox, oz] = place(RINK.u, RINK.v)
    const [ux, uz] = place(RINK.u + 1, RINK.v)
    const [dx, dz, cx, cz] = [x - ox, z - oz, ux - ox, uz - oz]
    return [dx * cx + dz * cz, -dx * cz + dz * cx]
  }

  /** Puts a skater at the place and into the pose of this moment. */
  #settle(p, dt) {
    const [u, v] = onIce(p.a, p.lane)
    const next = onIce(p.a + 0.02 * p.way, p.lane)
    const far = hypot(next[0] - u, next[1] - v)
    const [du, dv] = [(next[0] - u) / far, (next[1] - v) / far]
    const [ou, ov] = [cos(p.a), sin(p.a)]
    const [vu, vv] = [du * p.speed + ou * p.aside, dv * p.speed + ov * p.aside]
    Object.assign(p, { u, v, vu, vv })

    p.change -= dt
    if (p.change < 0) Object.assign(p, { glides: !p.glides, change: p.glides ? this.random.range(5, 13) : this.random.range(1.6, 3.6) })
    const stands = p.speed < STANDS
    // Who has to slow down does not push.
    const act = stands ? 'idle' : p.glides || p.speed < p.pace * 0.45 ? 'glide' : 'skate'
    play(p.motion, p.acts[act])
    const { clips } = p.character
    // Slow skaters make the same strokes, only a little less often.
    advance(p.motion, clips, dt * (act === 'skate' ? p.tempo * (0.75 + 0.1 * p.speed) : 1), 0)

    const strokes = p.motion.clip === p.acts.skate ? p.motion.fade : p.motion.from === p.acts.skate ? 1 - p.motion.fade : 0
    const time = p.motion.clip === p.acts.skate ? p.motion.time : p.motion.fromTime
    const phase = ((time ?? 0) / clips[p.acts.skate].duration) * PI * 2
    // The left foot carries the body in the first half of a stroke, and the way goes to the left then.
    const [shift, veer] = [-SWAY * strokes * cos(phase), 0.1 * strokes * sin(phase)]
    const [x, z] = place(RINK.u + u + dv * shift, RINK.v + v - du * shift)
    const [ax, az] = place(RINK.u + u + dv * shift + vu, RINK.v + v - du * shift + vv)
    Object.assign(p, { x, z })
    if (!stands || !dt) {
      const heading = Math.atan2(ax - x, az - z) + veer
      if (dt) turn(p, heading, dt)
      else p.heading = heading
    }
    // People lean into the curve.
    const curve = (p.speed ** 2 / hypot(u, v) / FALL) * 0.8
    p.roll = p.way * curve
  }
}
