import { KINDS } from '../../../kassitoome/sleds.js'
import { slopeAt } from '../../../kassitoome/slope.js'
import { SLIDES } from '../../festive/streets.js'
import { sender } from '../../felt/heroes/sender.js'
import { Sledges } from '../../felt/things/Sledges.js'
import { Snowballs } from '../Snowballs.js'
import { Shine } from '../../places/Shine.js'
import { act, face } from '../figures.js'
import { burst, mound } from './snow.js'

const { top, foot, z: LANES } = SLIDES
const LONG = foot - top
/** The direction down the bank, and the one back. */
const [DOWN, UP] = [Math.PI / 2, -Math.PI / 2]
/** Seconds: to sit at the top, to be in the heap, and to laugh beside it. */
const [SITS, HIDDEN, LAUGHS] = [1.3, 1.3, 2]
/** Metres in a second, and metres before the end where the heap begins. */
const [FAST, CLIMBS, ENDS] = [6.2, 1.7, 0.5]
/** The radius and the height of a heap, and metres from a child that climbs to its sledge. */
const [WIDE, HIGH, ROPE] = [1.2, 0.95, 1.3]

/** What each child does when the bank wakes, so that somebody slides at most times. */
const FIRST = [{ stage: 'slides', s: 3 }, { stage: 'climbs', s: 6.4 }, { stage: 'climbs', s: 2.6 }]

/** The next moment of one child: { stage, clock, s, v }. `s` is in metres from the top. */
export function step(one, dt) {
  one.clock += dt
  const go = (stage) => Object.assign(one, { stage, clock: 0 })
  if (one.stage === 'sits') return one.clock > SITS ? go('slides') : one
  if (one.stage === 'slides') {
    one.v = Math.min(FAST, one.v + 3.4 * dt)
    one.s = Math.min(LONG, one.s + one.v * dt)
    return one.s >= LONG ? go('hidden') : one
  }
  if (one.stage === 'hidden') return one.clock > HIDDEN ? go('laughs') : one
  if (one.stage === 'laughs') return one.clock > LAUGHS ? go('climbs') : one
  one.v = 0
  one.s = Math.max(0, one.s - CLIMBS * dt)
  return one.s === 0 ? go('sits') : one
}

/** Three children slide down the bank of the river, and each ends in a heap of snow. Only the hat comes out of it. */
export const slide = {
  at: [152.5, LANES[1]],
  sight: 110,
  cast: [['c5', 1, 0], ['c6', 3, 1], ['c7', 2, 3]].map(([id, kind, colour], k) => ({ ids: [id], child: true, kind, colour, at: [top + FIRST[k].s, LANES[k]], to: [foot, LANES[k]], first: FIRST[k] })),
  prepare({ terrain: { ground }, ...world }) {
    const { scene, materials } = world
    const sledges = new Sledges(world, sender(world), { small: LANES.length })
    const heaps = LANES.map((z) => {
      const mesh = mound(WIDE, HIGH).mesh(materials.snow)
      mesh.position.set(foot, ground(foot, z), z)
      return mesh
    })
    const balls = new Snowballs(materials.paint, { large: 2 })
    // A lamp on each sledge shows from the bridge who is where.
    const lamps = LANES.map(() => new Shine([1, 0.55, 0.2], 0.8))
    scene.add(...heaps, balls.mesh, ...lamps.map(({ mesh }) => mesh))
    const rest = () => {
      for (const mesh of [...heaps, ...lamps.map((lamp) => lamp.mesh)]) mesh.visible = false
      sledges.rest()
      if (balls.flights.length) balls.rest()
    }
    return { ready: sledges.ready, sledges, heaps, balls, lamps, ground, rest }
  },
  play({ figures, isAwake, dt, player, wake, sledges, heaps, balls, lamps, ground }) {
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    figures.forEach((child, k) => {
      if (!isAwake || !child.way) child.way = { clock: 0, v: 2, ...child.first }
      const { stage } = isAwake ? step(child.way, dt) : child.way
      const isNew = isAwake && child.way.clock === 0
      this[stage](child, LANES[k], { ground, dt: isAwake ? dt : 1e-4, isCalm })
      if (isNew && stage === 'hidden') {
        burst(balls, { x: foot, y: ground(foot, LANES[k]) + 0.7, z: LANES[k] }, ground, 8, 1.4)
        wake.tell('sound', { name: 'puff', x: foot, y: child.y, z: LANES[k], gain: 0.8 })
      }
      if (isNew && (stage === 'laughs' || stage === 'slides')) wake.tell('sound', { name: stage === 'laughs' ? 'giggle' : 'swish', x: child.x, y: child.y + 1, z: child.z, gain: 0.7 })
      const { sled: { x, heading } } = child
      const lampX = x + Math.sin(heading) * 0.5
      lamps[k].put({ x: lampX, y: ground(lampX, LANES[k]) + 0.45, z: LANES[k] }, ground(lampX, LANES[k]), isAwake ? 0.3 : 0)
      heaps[k].visible = true
      // The heap is lower for a moment after a child has gone into it.
      heaps[k].scale.y = stage === 'hidden' ? 1.1 : stage === 'laughs' ? 0.72 : 0.9
    })
    if (isAwake) balls.update(dt)
    sledges.update({ children: figures, ground, eye: player })
  },
  sits(child, z, now) {
    this.rides(child, z, now, 0)
  },
  slides(child, z, now) {
    this.rides(child, z, now, child.way.v)
  },
  rides(child, z, { ground, dt }, speed) {
    const x = top + child.way.s
    const { y, pitch, roll } = slopeAt(ground, x, z, DOWN)
    child.heading = DOWN
    Object.assign(child, { x, z, y, pitch, roll, lift: KINDS[child.kind].lift, speed, sled: { x, z, heading: DOWN } })
    act(child, KINDS[child.kind].act, dt)
  },
  /** The child sits in the middle of the heap, and the sledge comes out on the other side. */
  hidden(child, z, { ground, dt }) {
    Object.assign(child, { x: foot, z, y: ground(foot, z), pitch: 0, roll: 0, lift: 0.3, speed: 0, sled: { x: foot - ENDS * 2.4, z, heading: DOWN } })
    act(child, 'rideLow', dt)
  },
  laughs(child, z, { ground, dt, isCalm }) {
    child.lift = isCalm ? 0 : 0.2 * Math.abs(Math.sin(child.way.clock * 5.5))
    child.y = ground(foot, z)
    act(child, 'talk', dt)
  },
  climbs(child, z, { ground, dt }) {
    child.sled ??= { x: foot, z, heading: UP }
    const x = top + child.way.s
    const moved = Math.abs(child.x - x)
    Object.assign(child, { x, z, y: ground(x, z), pitch: 0, roll: 0, lift: 0, speed: CLIMBS })
    face(child, UP, dt)
    act(child, 'pull', dt, moved)
    const { sled } = child
    // The rope is loose until the child has passed the sledge.
    sled.x = Math.min(Math.max(sled.x, x + 0.7), x + ROPE)
    face(sled, UP, dt)
  },
}
