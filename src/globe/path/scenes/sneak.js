import { RELEASE } from '../../../people/moves/snowballs.js'
import { SNEAK } from '../../festive/streets.js'
import { Snowballs, throwAt } from '../Snowballs.js'
import { act, face, goTo } from '../figures.js'

/** The three ways of the pupils behind the back of the owl, as metres to the side. They begin this far from the owl, and end so near that nobody can miss. */
export const [LANES, FAR, NEAR] = [[-1.55, 0, 1.55], 14, 3.4]
/** Metres in a second: on tiptoe and in flight. */
const [TIPTOE, FLEES] = [1.25, 3.2]
/** Seconds: the owl looks at the street, then at the pupils, and is angry at the end. */
const [DREAMS, LOOKS, SCOLDS] = [3.4, 2.5, 3.6]
/** The owl looks along the street, away from the pupils. */
const [AWAY, BACK] = [0, Math.PI]
const placeOf = (lane, far) => [SNEAK[0] + LANES[lane], SNEAK[1] - far]

const STAGES = {
  /** The pupils go on while the owl does not look. */
  dreams({ owl, pupils, dt, walk, clock }) {
    face(owl, AWAY, dt)
    act(owl, 'idle', dt)
    // They wait until it has turned around.
    const isLate = clock > DREAMS
    for (const child of pupils) {
      if (clock < 0.7 || !goTo(child, placeOf(child.lane, NEAR), TIPTOE, isLate ? 0 : dt, walk)) continue
      face(child, AWAY, dt)
      act(child, 'idle', dt)
    }
    if (pupils.every(({ z }) => SNEAK[1] - z < NEAR + 0.06)) return 'throws'
    return isLate && 'looks'
  },
  /** Nobody moves. One of them ducks, and the others stay as they are in the middle of a step. */
  looks({ owl, pupils, dt, clock, tell }) {
    if (clock === dt) tell('hoot', owl, 0.35)
    face(owl, BACK, dt)
    act(owl, clock > 0.8 ? 'talk' : 'idle', dt)
    act(pupils[1], 'duck', dt)
    return clock > LOOKS && 'dreams'
  },
  throws({ owl, pupils, dt, clock, balls, walk, seconds }) {
    act(owl, 'idle', dt)
    const { clips } = pupils[0].character
    for (const child of pupils) {
      const isBending = clock < clips.scoop.duration * 0.9 + child.lane * 0.18
      act(child, isBending ? 'scoop' : 'throw', dt)
      const { motion } = child
      if (isBending || child.hasThrown || motion.clip !== 'throw' || motion.time / clips.throw.duration < RELEASE) continue
      child.hasThrown = true
      throwAt(child, owl, balls, walk, 0.12 * Math.sin(seconds + child.lane * 2))
    }
    return pupils.every(({ hasThrown }) => hasThrown) && 'scolds'
  },
  /** The owl jumps, and the pupils run away to begin again. */
  scolds(now) {
    const { owl, pupils, dt, clock, walk, tell, isCalm } = now
    if (clock === dt) for (const child of pupils) child.hasThrown = false
    if (clock > 0.5) face(owl, BACK, dt)
    if (clock - dt < 0.6 && clock >= 0.6) { tell('hoot', owl, 0.9); tell('giggle', pupils[1], 0.8) }
    owl.lift = isCalm || clock < 0.4 || clock > 1.6 ? 0 : 0.22 * Math.abs(Math.sin((clock - 0.4) * 5.2))
    act(owl, clock > 0.7 ? 'pose-wave' : 'idle', dt)
    const areBack = pupils.map((child) => clock > 0.7 + child.lane * 0.15 && goTo(child, placeOf(child.lane, FAR), FLEES, dt, walk)).every(Boolean)
    for (const child of pupils) if (SNEAK[1] - child.z > FAR - 0.06) { face(child, AWAY, dt); act(child, 'idle', dt) }
    if (!areBack || clock < SCOLDS) return false
    owl.lift = 0
    return 'dreams'
  },
}

/** Pupils creep up behind an owl to throw snowballs at it. Each time it looks around, they stand still like statues. */
export const sneak = {
  at: [SNEAK[0], SNEAK[1] - 5],
  sight: 90,
  cast: [
    { ids: ['w4'], at: SNEAK, to: [SNEAK[0], 0] },
    ...['c5', 'c2', 'c7'].map((id, lane) => ({ ids: [id], child: true, lane, at: placeOf(lane, FAR - 6 + lane), to: SNEAK })),
  ],
  prepare({ scene, materials }) {
    const balls = new Snowballs(materials.paint)
    scene.add(balls.mesh)
    const state = { stage: 'dreams', clock: 0 }
    return { balls, state, rest: () => { if (balls.flights.length) balls.rest(); Object.assign(state, { stage: 'dreams', clock: 0 }) } }
  },
  play({ figures: [owl, ...pupils], isAwake, dt, seconds, walk, wake, balls, state }) {
    if (!isAwake) return
    state.clock += dt
    const tell = (name, { x, y, z }, gain) => wake.tell('sound', { name, x, y: y + 1, z, gain })
    const next = STAGES[state.stage]({ owl, pupils, dt, seconds, walk, balls, tell, clock: state.clock, isCalm: matchMedia('(prefers-reduced-motion: reduce)').matches })
    if (next) Object.assign(state, { stage: next, clock: 0 })
    for (const at of balls.update(dt)) tell('puff', { ...at, y: at.y - 1 }, 0.6)
  },
}
