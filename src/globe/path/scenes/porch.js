import { PORCH } from '../../festive/streets.js'
import { act, face } from '../figures.js'
import { soft } from '../toys/blend.js'
import { FLIES, INSIDE, Porch, PULLERS, PullRope, puller, stuckBear } from '../toys/Porch.js'

const { door: [px, pz], out: [ox, oz] } = PORCH
const HEADING = Math.atan2(ox, oz)
const from = (out, along = 0) => [px + ox * out + oz * along, pz + oz * out - ox * along]
/** One round in seconds: two tries, and the bear comes out. All stand up and jump, and the bear goes a step back to look at the porch. */
const STAGES = [['held', 2], ['wriggle', 2.8], ['push', 2.1], ['wriggle', 1.5], ['push', 2.8], ['pop', 4.4], ['cheers', 2.6], ['returns', 2.4]]
const ROUND = STAGES.reduce((sum, [, long]) => sum + long, 0)
/** The town is frozen in the middle of the first push. Their clips are at this part then, where all use most force. */
const [FROZEN, STRAINED] = [STAGES[0][1] + STAGES[1][1] + 0.84, 0.587]
const { exp, abs, sin, max, min, PI } = Math

/** One moment without a state: the stage and its clock, `back` for the part of the way back into the porch, and `heap` for the new snow on the roof. */
export function roundAt(seconds) {
  let t = seconds % ROUND
  const [stage, long] = STAGES.find(([, time]) => t < time || ((t -= time), false)) ?? STAGES.at(-1)
  const back = stage === 'returns' ? soft(t / long) : 0
  const grown = { pop: t > 1 ? (t - 1) / 8.4 : null, cheers: (t + 3.4) / 8.4, returns: (t + 6) / 8.4 }[stage]
  return { stage, t, long, back, heap: grown === undefined ? 1 : grown }
}

/** How each helper falls: seconds until it falls and until it stands up, its turn on the snow, and metres back and to the side. */
const FALLS = [
  { waits: 0, lies: 1.5, turn: -0.45, back: 0.25, aside: 0.3 },
  { waits: 0.16, lies: 2.7, turn: 1.75, back: 0.3, aside: -0.35 },
  { waits: 0.36, lies: 2.05, turn: 0.55, back: 0.55, aside: 0.15 },
]
const [DROPS, GETS_UP] = [0.42, 0.8]
/** Helper `k` some seconds after the bear came out: `down` is 1 while it lies. */
export function fallOf(k, seconds) {
  const { waits, lies, turn, back, aside } = FALLS[k]
  const t = max(0, seconds - waits)
  const down = t < DROPS ? (t / DROPS) ** 1.7 : 1 - soft((t - lies) / GETS_UP)
  const jumps = t > DROPS ? 0.06 * exp(-(t - DROPS) * 6) * abs(sin((t - DROPS) * 14)) : 0
  // The feet leave the ground first and then the helper lies across the street.
  const moved = soft(t / DROPS) * (1 - soft((t - lies) / GETS_UP))
  return { down, up: 0.24 * down + jumps, pitch: -0.1 * (1 - soft(t / DROPS)) - 1.42 * down, turn: turn * moved, back: back * moved, aside: aside * moved }
}

/** A bear is stuck in the porch of a house in Rüütli street. Three helpers pull at a rope until it comes out, and all of them fall. */
export const porch = {
  at: from(3),
  sight: 85,
  cast: [
    { ids: ['m3'], at: from(INSIDE), to: from(9) },
    ...PULLERS.map((far) => ({ ids: ['c8'], child: true, at: from(INSIDE + far), to: from(0) })),
  ],
  prepare(world) {
    const { terrain: { ground } } = world
    const house = new Porch(world)
    const rope = new PullRope(world)
    rope.mesh.visible = false
    const place = { x: px, z: pz, heading: HEADING, ground }
    const y = ground(px, pz)
    return {
      ready: Promise.all([house.ready, rope.ready]), house, rope, place, y, state: { stage: null },
      colliders: house.colliders({ x: px, y, z: pz, heading: HEADING }),
      rest: () => { house.hide(); rope.mesh.visible = false },
    }
  },
  play({ figures: [bear, ...helpers], seconds, isAwake, dt, player, wake, house, rope, place, y, state }) {
    const { stage, t, back, heap } = roundAt(FROZEN + seconds)
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = isAwake ? dt : 1e-4
    const isNew = isAwake && stage !== state.stage
    const tell = (name, gain, rate) => wake.tell('sound', { name, x: bear.x, y: y + 1, z: bear.z, gain, rate })
    if (isNew) {
      if (stage === 'push') { tell('timber', 0.9, 0.8); tell('yawn', 0.6, 1.3) }
      if (stage === 'pop') { tell('puff', 1, 0.7); tell('knock', 0.9, 0.6); house.drop() }
      if (stage === 'cheers') tell('giggle', 0.9, 1)
      if (stage === 'held') tell('knock', 0.7, 0.8)
    }
    state.stage = stage
    if (heap !== null) house.grow(min(1, heap))
    // Both stay in the place of most force while the town is frozen.
    if (!isAwake) for (const p of [bear, ...helpers]) p.motion.time = STRAINED

    let push = 0
    if (stage === 'cheers' || stage === 'returns') {
      const far = INSIDE + FLIES * (1 - back)
      const moved = abs(far - (state.far ?? far))
      state.far = far
      const [x, z] = from(far)
      const jumps = stage === 'cheers' && !isCalm ? 0.1 * abs(sin(t * 5)) : 0
      Object.assign(bear, { x, z, y: place.ground(x, z), heading: HEADING, pitch: 0, roll: 0, width: 1 - 0.1 * soft((back - 0.5) * 2), lift: jumps + 0.1 * soft((back - 0.4) * 3) })
      act(bear, stage === 'cheers' ? 'pose-wave' : 'walk', step, moved)
    } else {
      push = stuckBear(bear, stage, t, step, place).push
      state.far = undefined
    }
    helpers.forEach((p, k) => {
      if (stage !== 'pop' && stage !== 'cheers' && stage !== 'returns') {
        p.roll = 0
        return puller(p, k, stage, t, step, bear.motion.time, place)
      }
      const fall = stage === 'pop' ? fallOf(k, t) : { down: 0, up: 0, pitch: 0, turn: 0, back: 0, aside: 0 }
      const [x, z] = from(INSIDE + PULLERS[k] + fall.back, fall.aside)
      const jumps = stage === 'cheers' && !isCalm ? 0.2 * abs(sin(t * 5.5 + k * 0.9)) * min(1, (2.6 - t) * 2) : 0
      Object.assign(p, { x, z, y: place.ground(x, z), speed: 0, pitch: fall.pitch, lift: fall.up + jumps })
      if (stage === 'pop') p.heading = HEADING + PI + fall.turn
      else face(p, HEADING + PI, step)
      act(p, stage === 'pop' && t < 2.4 ? 'play-heave' : stage === 'cheers' ? 'pose-wave' : 'idle', step)
    })
    rope.mesh.visible = true
    rope.update(bear, helpers, place, stage === 'push' ? 0 : stage === 'held' || stage === 'wriggle' ? 0.05 : 0.2)
    house.group.visible = true
    house.update(step, { x: px, y, z: pz, heading: HEADING, push, far: Math.hypot(player.x - px, player.z - pz) })
  },
}
