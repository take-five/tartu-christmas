import { linger } from '../people/linger.js'
import { advance, play } from '../people/playback.js'
import { gapTo } from '../people/crossings.js'
import { stepsOf, turn } from '../people/turn.js'
import { KERB } from '../people/network.js'
import { LENGTH } from '../dog/Dog.js'

/** People walk towards a point this far ahead on their line, which rounds the corners. In metres. */
const AHEAD = 0.9
/** The front of a group stops this far from the kerb. Long vehicles come over the kerb in a tight turn. In metres. */
const KERB_ROOM = 1.5
/** The kerb is at most this far before the crossing, in metres. */
const APPROACH = 7
/** Seconds between two looks at the lights and the vehicles, and until the group asks the cars to let it cross. */
const [LOOK, ASKS] = [0.25, 4]
/** On a path narrower than this, in metres, and beside cars, a group walks in pairs. On a still narrower one people walk one behind the other. */
const [WIDE, PAIR] = [2.3, 0.75]
/** Places of people who walk in pairs, and in a line. */
const [ROW, BESIDE, FILE] = [1.25, 0.36, 1.05]
/** Speed at which people change their place in the group, in m/s. */
const SHIFT = 0.35
/** Distance at which people notice others in front of them, and the room that two bodies need. */
const [NOTICE, BODY] = [2.4, 0.62]
/** A group at a rope steps aside for people this far ahead, in metres. */
const EARLY = 4.5
/** The farthest that somebody steps aside, and how fast, in metres and m/s. */
const [ASIDE, STEP_ASIDE] = [1.4, 1]
/** Seconds until people pass others with less room, and that room in metres. */
const [PATIENCE, SQUEEZED] = [4, 0.42]
/** After this time in front of another walking group a group makes room: it walks in close pairs on the right side of the way. In seconds, and metres between two people of a pair. */
const [MAKES_ROOM, CLOSE] = [1.5, 0.55]
/** People who turn their shoulders walk this much nearer to a wall, in metres. */
const SHOULDER = 0.14
/** A group walks one behind the other from this far before somebody in its way to this far behind them, in metres. */
const [BEFORE, BEYOND] = [3, 1.2]
/** The front waits for people who have fallen this far behind. Somebody who can not walk yet first needs the others to go past, up to the second distance. In metres. */
const [LATE, TOO_LATE] = [1.5, 6]
/** Seconds after which a blocked group does not get free by itself, for example when three groups meet at a narrow place. */
const STUCK = 45
/** Share of the height difference that a person climbs in one second. */
const CLIMB = 10
/** People who fall behind walk faster by at most this much, in m/s. */
const CATCH_UP = 0.3
/** The tree is this much wider than the arm that holds it, in metres. */
const LOAD = 0.3
/** Slower people stand. */
const STANDS = 0.15
/** A group reaches its pace and stops within some steps. In shares of the pace per second. */
const [STARTS, BRAKES] = [1.2, 3]
/** Seconds without a word between two people who talk. */
const SILENT = [0.5, 5]
/** People drift around their place in the group by this much, in metres. */
const DRIFT = 0.16

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const towards = (v, goal, most) => v + clamp(goal - v, -most, most)

/** Streets with less room between them than the group needs count as one, or the last people would stand on the first street. */
export function stopsOf(crossings, size) {
  const stops = []
  for (const { from, to, crossing } of crossings) {
    const last = stops.at(-1)
    if (last && from - last.to < size + KERB_ROOM * 2) Object.assign(last, { to, streets: [...last.streets, { from, to, crossing }] })
    else stops.push({ from, to, streets: [{ from, to, crossing }] })
  }
  return stops
}

/**
 * People who walk together along a route. The group has one place `s` on the route, and each person keeps a place in the group.
 * With `isStiff` they hold one long thing, and keep its length between them.
 * `members` come from createMembers(). `story` makes an object with update(dt, player) and `offers`, as for a StandingGroup, and it can
 * set `isHeld` to stop the group. Then each person looks along `facing`. `road` tells when a street is free, and `covered(x, z)` returns the vehicle at a place.
 */
export class WalkingGroup {
  #time = 0
  #nextLook = 0
  #waited = 0
  #entered = null
  #blocked = 0
  #makesRoom = false
  #going = 1
  /** Seconds until the next person talks. */
  #silent = 1
  /** Who talks now. The others look at them, see people/attention.js. */
  speaker = null
  /** The person who stands in the way while the group passes them one by one: { who, x, z, s, across, side, order }. */
  #passes = null
  isHeld = false

  constructor({ pace, isTied = false, isStiff = false, members, story }, route, { walk, random, s = 0, world }) {
    Object.assign(this, { pace, isTied, isStiff, members, route, walk, random })
    this.size = Math.max(...members.map(({ back }) => back))
    this.half = Math.max(...members.map(({ side }) => Math.abs(side)))
    /** The order for a narrow path, from the front to the back. */
    const line = members.toSorted((a, b) => a.back - b.back)
    // In a pair nobody changes to the other side.
    const order = Array.from({ length: Math.ceil(line.length / 2) }, (_, i) => line.slice(i * 2, i * 2 + 2).sort((a, b) => a.side - b.side)).flat()
    for (const [i, p] of order.entries()) Object.assign(p, { order: i, phase: random() * 6.3, rhythm: random.range(0.25, 0.45), dodge: 0, aside: 0, pace, street: null, group: this })
    // The last people need a place on the route as well.
    this.s = Math.max(s, this.size + 1)
    this.goOn()
    this.place()
    this.story = story?.(this, world)
  }

  get offers() {
    return this.story?.offers ?? []
  }

  /** From the kerb to the other side of a street. */
  get isOnStreet() {
    return this.#entered !== null
  }

  /** Puts everybody at their place at once. */
  place() {
    for (const p of this.members) {
      this.#findPlace(p, Infinity)
      p.s = this.s - p.lag
      const { x, y, z, dx, dz } = this.#point(p, p.s)
      Object.assign(p, { x, z, floor: this.walk(x, z, y + 0.3), heading: Math.atan2(dx, dz), speed: 0 })
      p.y = p.floor
      p.course = { heading: p.heading }
      p.animal?.jump()
      this.#lead(p, 0)
    }
  }

  get isDone() {
    return this.s >= this.line.length - AHEAD
  }

  get isStuck() {
    return this.#blocked > STUCK
  }

  /** Call after the route has become longer. */
  goOn() {
    this.line = this.route.forGroup(this.half, this.isStiff ? LOAD : 0)
    this.stops = stopsOf(this.line.crossings, this.size).map((stop) => ({ ...stop, wait: this.#kerbOf(stop) }))
  }

  /** Where the front waits. A path can come to its crossing at a small angle, and is near the cars for some metres before it. */
  #kerbOf({ from, streets: [{ crossing }] }) {
    let s = from
    const gap = ({ x, z, dx, dz }) => Math.min(...[-this.half, 0, this.half].map((side) => gapTo(crossing, x - dz * side, z + dx * side)))
    while (s > from - APPROACH && gap(this.line.at(s)) < KERB_ROOM) s -= 0.25
    return s
  }

  /** What other people have to walk around: the group, and the rope or the tree between its people. */
  get bodies() {
    if (!this.isTied) return this.members
    const line = this.members.toSorted((a, b) => a.back - b.back)
    return [...line, ...line.slice(1).map((p, i) => ({ x: (p.x + line[i].x) / 2, z: (p.z + line[i].z) / 2, heading: p.heading, group: this }))]
  }

  /** `near(p)` lists the other people around a person. */
  update(dt, { player, near = () => [], road, covered = () => null }) {
    this.story?.update(dt, player)
    if (this.isHeld) {
      for (const p of this.members) this.#stand(p, dt)
      return
    }
    this.#time += dt
    const waits = this.#waitsAtKerb(dt, road)
    if (this.isTied) this.#dodgeTogether(dt, player, near)
    let free = 1
    for (const p of this.members) {
      p.free = this.#lookAhead(p, dt, player, near, covered)
      free = Math.min(free, p.free)
    }
    this.#blocked = free < 0.2 && !waits ? this.#blocked + dt : Math.max(0, this.#blocked - dt * 0.5)
    // Only another group does the same. Around somebody who stands on the right side, people have to step aside.
    if (!this.#blocked) this.#makesRoom = false
    else if (this.#blocked > MAKES_ROOM && this.members.some(({ meets }) => meets)) this.#makesRoom = true
    this.#findStander()
    // One by one, the people behind may still stand in front of the person while the first ones walk on.
    if (this.#passes && !this.isTied) free = this.members.some((p) => this.s - p.lag - p.s > (p.free ? LATE : TOO_LATE)) ? 0 : this.#passes.order[0].free
    this.#talk(dt)
    // The group waits for the person who can not walk on.
    const goes = waits ? 0 : free
    this.#going = goes ? Math.min(goes, this.#going + STARTS * dt) : Math.max(0, this.#going - BRAKES * dt)
    const before = this.s
    if (!waits) this.s = Math.min(this.line.length, this.s + this.pace * this.#going * dt)
    for (const p of this.members) this.#step(p, dt, (this.s - before) / dt || 0, near)
  }

  /** After some time in front of somebody who stands in a narrow place, the group passes on the side with more room. */
  #findStander() {
    const { who, s } = this.#passes ?? {}
    if (who && (this.s - this.size - this.members.length * FILE > s + BEYOND || Math.hypot(who.x - this.#passes.x, who.z - this.#passes.z) > BODY)) this.#passes = null
    if (this.#passes || this.#blocked < PATIENCE) return
    const p = this.members.find(({ stander }) => stander)
    if (!p) return
    const { x, z } = p.stander
    const at = this.line.at(p.s)
    const along = p.s + (x - at.x) * at.dx + (z - at.z) * at.dz
    const beside = this.line.at(along)
    const across = (z - beside.z) * beside.dx - (x - beside.x) * beside.dz
    const [left, right] = beside.room
    const side = right - across > left + across ? 1 : -1
    this.#passes = { who: p.stander, x, z, s: along, across, side }
    // Whoever is nearest to the free side goes first, because the others stand in the way of each other.
    const gap = this.#point(p, along)
    const away = (q) => Math.hypot(q.x - gap.x, q.z - gap.z)
    this.#passes.order = this.members.toSorted((a, b) => away(a) - away(b))
  }

  /** The place of a person in the group: metres behind its front, and metres to the right. It changes slowly with the room of the path. */
  #findPlace(p, dt) {
    const { room: [left, right], kind } = this.#ahead(p.s ?? this.s - p.back)
    const room = left + right
    let [lag, side] = [p.back, p.side]
    if (!this.isTied && room < PAIR) [lag, side] = [p.order * FILE, 0]
    else if (!this.isTied && (room < WIDE || KERB.has(kind))) [lag, side] = [Math.floor(p.order / 2) * ROW + (p.order % 2) * 0.2, p.order % 2 ? BESIDE : -BESIDE]
    if (this.#makesRoom && !this.isTied && room >= CLOSE) [lag, side] = [Math.floor(p.order / 2) * ROW + (p.order % 2) * 0.2, right - (p.order % 2 ? 0 : CLOSE)]
    if (this.#passes && !this.isTied) lag = this.#passes.order.indexOf(p) * FILE
    p.lag = towards(p.lag ?? lag, lag, SHIFT * dt)
    p.across = towards(p.across ?? side, side, SHIFT * dt)
  }

  /** The least room on the next metres, so that people change their places before the path becomes narrow. */
  #ahead(s) {
    const here = this.line.at(s)
    for (const more of [1.5, 3]) {
      const { room, kind } = this.line.at(s + more)
      if (room[0] + room[1] < here.room[0] + here.room[1]) here.room = room
      if (KERB.has(kind)) here.kind = kind
    }
    return here
  }

  /** The point of a person at a distance along the route, inside the free room. */
  #point(p, s) {
    const at = this.line.at(s)
    const [left, right] = at.room
    const drift = this.isTied ? 0 : Math.sin(this.#time * p.rhythm + p.phase) * clamp((left + right) / 2 - Math.abs(p.across), 0, DRIFT)
    const passes = this.#passes && s > this.#passes.s - BEFORE && s < this.#passes.s + BEYOND ? this.#passes : null
    const aside = passes
      ? passes.side * Math.min((passes.side > 0 ? right : left) + SHOULDER, passes.side * passes.across + BODY)
      : clamp(p.across + drift + p.dodge, -left, right)
    return { ...at, x: at.x - at.dz * aside, z: at.z + at.dx * aside }
  }

  #step(p, dt, speed, near) {
    this.#findPlace(p, dt)
    const drift = this.isTied ? 0 : Math.sin(this.#time * p.rhythm * 0.7 + p.phase * 2) * DRIFT
    const [front] = this.members
    // At a corner the way along the route is longer than the tree between two people.
    const behind = this.isStiff && p !== front ? Math.hypot(front.x - p.x, front.z - p.z) - p.back : this.s - p.lag + drift - p.s
    const pace = speed < STANDS && behind < 0.5 ? 0 : clamp(speed + (this.isStiff ? behind * 2.5 : clamp(behind * 0.8, -CATCH_UP, CATCH_UP)), 0, this.pace + CATCH_UP) * p.free
    const aim = this.#point(p, p.s + AHEAD)
    const course = p.animal ? p.course : p
    const error = pace ? turn(course, Math.atan2(aim.x - p.x, aim.z - p.z), dt) : 0
    const from = { x: p.x, z: p.z }
    const step = pace * Math.max(0, Math.cos(error)) * dt
    p.x += Math.sin(course.heading) * step
    p.z += Math.cos(course.heading) * step
    // The hind legs of an animal follow its fore legs, as a trailer follows a car.
    if (p.animal) p.heading += (step / LENGTH) * Math.sin(course.heading - p.heading)
    if (pace < STANDS && (this.#makesRoom || this.#passes)) this.#stepAside(p, dt, near)
    if (step && !this.isTied) this.#keepApart(p, dt)
    const moved = Math.hypot(p.x - from.x, p.z - from.z)
    const here = this.line.at(p.s)
    p.s += (p.x - here.x) * here.dx + (p.z - here.z) * here.dz
    p.floor = this.walk(p.x, p.z, p.floor)
    p.y += (p.floor - p.y) * Math.min(1, CLIMB * dt)
    p.speed = dt > 0 ? moved / dt : 0
    this.#noteStreet(p)
    if (p.animal) return this.#lead(p, dt)
    this.#move(p, dt, moved / p.scale)
  }

  #move(p, dt, moved) {
    const { motion, acts, character: { clips } } = p
    const stepped = p.speed > STANDS ? 0 : stepsOf(p, dt)
    if (p.speed > STANDS || stepped) {
      const talks = p === this.speaker && clips['walk-talk'] && acts.walk === 'walk_a'
      // Both clips have the same steps, so the feet go on.
      play(motion, talks ? 'walk-talk' : acts.walk, { time: /^walk(_a|-talk)$/.test(motion.clip) ? motion.time % clips[acts.walk].duration : 0 })
    } else linger(p, p === this.speaker ? 'talk' : 'idle', dt)
    advance(motion, clips, dt, moved + stepped)
  }

  /** The people of a group talk in turn, and each one for one round of the clip. */
  #talk(dt) {
    if (this.isTied || this.members.length < 2) return
    if ((this.#silent -= dt) > 0) return
    const next = this.speaker ? null : this.random.pick(this.members.filter(({ character, animal }) => character && !animal))
    this.#silent = next ? this.random.range(5, 9) : this.random.range(...SILENT)
    this.speaker = next ?? null
  }

  /** Somebody who can not walk on goes sideways to their place, but not nearer to a person who is close already. */
  #stepAside(p, dt, near) {
    const at = this.#point(p, p.s)
    const across = (at.z - p.z) * at.dx - (at.x - p.x) * at.dz
    const step = clamp(across, -STEP_ASIDE * 0.6 * dt, STEP_ASIDE * 0.6 * dt)
    const [x, z] = [p.x - at.dz * step, p.z + at.dx * step]
    const away = (q, x, z) => Math.hypot(q.x - x, q.z - z)
    if (this.#isPressed(p, x, z)) return
    // The people of one group may stand closer together.
    if ([...near(p), ...this.members].some((q) => q !== p && away(q, x, z) < (q.group === this ? SQUEEZED : BODY) && away(q, x, z) < away(q, p.x, p.z))) return
    Object.assign(p, { x, z })
  }

  #stand(p, dt) {
    p.speed = 0
    if (p.animal) return this.#lead(p, dt)
    turn(p, p.facing ?? p.heading, dt)
    this.#move(p, dt, 0)
  }

  /** Brings an animal to the place that its member of the group has now. */
  #lead({ animal, x, y, z, heading }, dt) {
    if (!animal) return
    Object.assign(animal, { x, z, heading, floor: y })
    const slope = Math.atan2(y - this.walk(x - Math.sin(heading) * LENGTH, z - Math.cos(heading) * LENGTH, y + 0.3), LENGTH)
    animal.slope += (Math.max(-0.5, Math.min(0.5, slope)) - animal.slope) * (dt ? Math.min(1, CLIMB * dt) : 1)
    animal.update(dt)
  }

  #keepApart(p, dt) {
    for (const q of this.members) {
      const [dx, dz] = [p.x - q.x, p.z - q.z]
      const away = Math.hypot(dx, dz)
      if (q === p || away >= BODY || !away) continue
      const push = Math.min(BODY - away, SHIFT * dt) / away
      const [x, z] = [p.x + dx * push, p.z + dz * push]
      if (this.#isPressed(p, x, z)) continue
      Object.assign(p, { x, z })
    }
  }

  /** True when a step to [x, z] would press somebody against the person whom the group passes. */
  #isPressed(p, x, z) {
    const { who } = this.#passes ?? {}
    const away = (x, z) => Math.hypot(who.x - x, who.z - z)
    return Boolean(who) && away(x, z) < SQUEEZED && away(x, z) < away(p.x, p.z)
  }

  /** The cars keep the crossing in front of a person free, see Road.claimsOf(). */
  #noteStreet(p) {
    const stop = this.#entered
    const isOn = stop && p.s > stop.from - KERB_ROOM && p.s < stop.to
    p.street = isOn ? stop.streets.find(({ to }) => p.s < to)?.crossing ?? null : null
    if (!isOn) return
    const { x, z } = this.#point(p, stop.to + 0.3)
    p.crossingWay = { to: [x, z], length: Math.hypot(x - p.x, z - p.z) }
  }

  #waitsAtKerb(dt, road) {
    const [front] = this.members
    front.asks = null
    front.waits = false
    if (this.#entered && this.s - this.size > this.#entered.to) this.#entered = null
    if (!road) return false
    const stop = this.stops.find(({ to }) => to > this.s)
    if (!stop || stop === this.#entered || stop.wait > this.s) return false
    // A group that starts on a street leaves it.
    if (this.s > stop.from + 0.5) return this.#enter(stop)
    front.waits = true
    this.#waited += dt
    const length = stop.to - this.s + this.size
    const { x, z } = this.line.at(this.s)
    const end = this.line.at(stop.to)
    const way = { to: [end.x, end.z], length }
    const isMarked = stop.streets.every(({ crossing }) => crossing.isMarked && !crossing.gate)
    const asked = isMarked && this.#waited > ASKS
    if (asked) front.asks = way
    if ((this.#nextLook -= dt) > 0) return true
    this.#nextLook = LOOK
    const isOpen = stop.streets.every(({ crossing }) => road.isOpen({ x, z, pace: this.pace }, { ...crossing, length }, way, asked))
    return isOpen ? this.#enter(stop) : true
  }

  #enter(stop) {
    this.#entered = stop
    this.#waited = 0
    this.members[0].waits = false
    this.members[0].asks = null
    return false
  }

  /** People at a rope or a tree step aside together, far enough for everybody. They come back when the last one has passed. */
  #dodgeTogether(dt, player, near) {
    const need = this.half + BODY + 0.2
    const met = new Set()
    for (const q of [player, ...this.members.flatMap(near)]) {
      if (q.group === this) continue
      const front = this.line.at(this.s)
      const along = (q.x - front.x) * front.dx + (q.z - front.z) * front.dz
      if (along < -this.size - 0.5 || along > EARLY) continue
      const { x, z, dx, dz } = this.line.at(this.s + along)
      const across = (q.z - z) * dx - (q.x - x) * dz
      if (Math.abs(across) < need) met.add(across)
    }
    const { dodge } = this.members[0]
    const goal = met.size ? this.#wayPast([...met], need, dodge) : 0
    for (const p of this.members) p.dodge = towards(dodge, goal, STEP_ASIDE * 0.6 * dt)
  }

  /** The smallest step aside that leaves room beside all others, or the one with the most room. */
  #wayPast(met, need, now) {
    const rooms = [0, 1.5, 3].map((more) => this.line.at(this.s + more).room)
    const [left, right] = [0, 1].map((side) => Math.max(0, Math.min(...rooms.map((room) => room[side])) - this.half))
    const room = (d) => Math.min(...met.map((across) => Math.abs(d - across)), need)
    const cost = (d) => Math.abs(d) + Math.abs(d - now) * 0.5 + (need - room(d)) * 20
    return [0, -left, right, ...met.flatMap((across) => [across - need, across + need])].filter((d) => d >= -left && d <= right).reduce((best, d) => (cost(d) < cost(best) ? d : best))
  }

  #dodged = (dodge, aside, dt) => (aside ? clamp(dodge + aside * STEP_ASIDE * dt, -ASIDE, ASIDE) : towards(dodge, 0, 0.4 * dt))

  /** The share of the pace that is possible. Without a rope each person also steps aside. */
  #lookAhead(p, dt, player, near, covered) {
    const [dx, dz] = [Math.sin(p.heading), Math.cos(p.heading)]
    if (covered(p.x + dx, p.z + dz)) return 0
    const { free, aside } = this.#inFront(p, player, near)
    if (!this.isTied) p.dodge = this.#dodged(p.dodge, this.#makesRoom ? 0 : aside, dt)
    return free
  }

  #inFront(p, player, near) {
    const [fx, fz] = [Math.sin(p.heading), Math.cos(p.heading)]
    // After some time people turn their shoulders and pass each other closely.
    const body = this.#passes || this.#blocked > PATIENCE ? SQUEEZED : BODY
    let free = 1
    let side = 0
    p.meets = false
    p.stander = null
    for (const q of [player, ...near(p)]) {
      if (q.group === this) continue
      const [dx, dz] = [q.x - p.x, q.z - p.z]
      const front = dx * fx + dz * fz
      const right = dz * fx - dx * fz
      if (front <= 0 || front > NOTICE || Math.abs(right) > BODY + 0.1) continue
      side = right > 0 ? -1 : 1
      if (Math.abs(right) >= body) continue
      free = Math.min(free, clamp((Math.hypot(dx, dz) - body - 0.1) / 0.7, 0, 1))
      if (q.group instanceof WalkingGroup) p.meets = true
      else p.stander = q
    }
    // Somebody who has begun to pass on one side does not change to the other one.
    p.aside = side ? p.aside || side : 0
    return { free, aside: p.aside }
  }
}
