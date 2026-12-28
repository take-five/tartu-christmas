import { rng } from '../../../random.js'
import { Performance } from '../../../scenes/music/Performance.js'
import { addViolin } from '../../../scenes/wear/violin.js'
import { FIDDLER } from '../../festive/streets.js'
import { FIDDLE } from '../../sound/pieces.js'
import { Snowballs } from '../Snowballs.js'
import { Wearer } from '../../../scenes/wear/Wearer.js'
import { act, face } from '../figures.js'
import { burst, mound } from './snow.js'

const { at: [fx, fz], out: [ox, oz], along: [ax, az], eaves } = FIDDLER
const from = (out, along) => [fx + ox * out + ax * along, fz + oz * out + az * along]
/** Two listeners on the side of the street. */
export const LISTENERS = [from(2.7, -1.2), from(2.9, 0.9)]
/** Seconds: to play, to stand still below the snow, to play on in the heap, and to shake it off. The snow hangs over the edge for the last part of the first one. */
const [PLAYS, STUNNED, BURIED, SHAKES] = [8, 1.8, 4.5, 1.6]
const HANGS = 3.6
/** The size of the snow on the edge and of the heap around the fiddler, in metres. */
const [LUMP, WIDE, HIGH] = [0.85, 1.35, 1.12]
const FALLS = 9.8
/** From the joint of the head to the top of the cap of the otter, in metres. */
const ON_HEAD = 0.42

const STAGES = {
  plays({ state, clock }) {
    state.lump = Math.max(0, (clock - PLAYS + HANGS) / HANGS)
    return clock > PLAYS && 'falls'
  },
  falls({ state, clock, floor, land }) {
    state.drop = (FALLS * clock * clock) / 2
    if (eaves - state.drop > floor + 1.7) return false
    land()
    return 'stunned'
  },
  stunned: ({ clock }) => clock > STUNNED && 'buried',
  buried: ({ clock }) => clock > BURIED && 'shakes',
  shakes({ state, clock }) {
    state.heap = Math.max(0, 1 - clock / SHAKES)
    return clock > SHAKES && 'plays'
  },
}

/** A fiddler plays below the eaves until the snow of the roof falls down. Only the head comes out of the heap, and the fiddler plays on. */
export const fiddler = {
  at: from(1.5, 0),
  sight: 80,
  cast: [
    { ids: ['w5'], at: from(0, 0), to: from(5, 0) },
    { ids: ['c3'], child: true, at: LISTENERS[0], to: from(0, 0) },
    { ids: ['m9'], at: LISTENERS[1], to: from(0, 0) },
  ],
  dress(outfit) {
    addViolin(outfit, outfit.wearers[0])
  },
  prepare({ scene, materials, terrain: { ground } }) {
    const floor = ground(fx, fz)
    const [lump, heap, cap] = [mound(1, 0.7), mound(1, 1), mound(0.3, 0.2)].map((builder) => builder.mesh(materials.snow))
    const balls = new Snowballs(materials.paint, { large: 3 })
    scene.add(lump, heap, cap, balls.mesh)
    const music = Object.assign(new Performance(FIDDLE, { near: 5, reach: 45, loudness: 0.5 }, { random: rng(29), first: [0.1, 0.1], pause: [2, 3] }), { x: fx, y: floor + 1.4, z: fz })
    const concerts = []
    const state = {}
    const start = () => Object.assign(state, { stage: 'plays', clock: 0, lump: 0, drop: 0, heap: 0 })
    start()
    const rest = () => {
      concerts.length = 0
      for (const mesh of [lump, heap, cap]) mesh.visible = false
      if (balls.flights.length) balls.rest()
      start()
    }
    return { lump, heap, cap, balls, music, concerts, state, floor, ground, rest }
  },
  play({ figures: [player, ...others], isAwake, dt, wake, lump, heap, cap, balls, music, concerts, state, floor, ground }) {
    if (!isAwake) return act(player, 'pose-violinRest', 1e-4)
    state.clock += dt
    const tell = (name, { x, z }, gain) => wake.tell('sound', { name, x, y: floor + 1, z, gain })
    const land = () => {
      Object.assign(state, { heap: 1, lump: 0, drop: 0 })
      burst(balls, { x: fx, y: floor + 1.5, z: fz }, ground, 12, 2.3)
      tell('puff', player, 1)
    }
    const { stage } = state
    const next = STAGES[stage]({ state, clock: state.clock, floor, land })
    if (stage === 'plays' && state.clock - dt < PLAYS - HANGS && state.clock >= PLAYS - HANGS) tell('timber', player, 0.5)
    if (next) {
      Object.assign(state, { stage: next, clock: 0 })
      if (next === 'buried') tell('giggle', others[0], 0.9)
    }
    const isPlaying = state.stage !== 'stunned' && state.stage !== 'shakes'
    if (!isPlaying) concerts.length = 0
    else if (!concerts.length) concerts.push(Object.assign(music, { at: null, left: 0.1 }))
    music.update(dt)
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    player.lift = state.stage === 'shakes' && !isCalm ? 0.2 * Math.abs(Math.sin(state.clock * 8)) : 0
    act(player, isPlaying ? 'pose-violin' : 'pose-violinRest', dt)
    others.forEach((p, k) => {
      face(p, Math.atan2(fx - p.x, fz - p.z), dt)
      const laughs = state.stage === 'buried' || state.stage === 'shakes'
      const dances = state.stage === 'plays' && k === 0
      p.lift = isCalm || !(laughs || dances) ? 0 : (laughs ? 0.15 : 0.08) * Math.abs(Math.sin(state.clock * (laughs ? 5.5 : 3.4) + k))
      act(p, laughs ? 'talk' : 'idle', dt)
    })
    balls.update(dt)
    this.lay(player, { lump, heap, cap, state, floor })
  },
  lay(player, { lump, heap, cap, state, floor }) {
    lump.visible = state.lump > 0
    lump.position.set(fx, eaves - LUMP * 0.5 - state.drop, fz)
    lump.scale.set(LUMP * 1.6, LUMP, LUMP).multiplyScalar(Math.max(0.05, state.lump))
    heap.visible = state.heap > 0
    heap.position.set(fx, floor, fz)
    heap.scale.set(WIDE * (0.8 + 0.2 * state.heap), HIGH * state.heap, WIDE * (0.8 + 0.2 * state.heap))
    // The heap is around the fiddler, and a part of the snow lies on the head until the fiddler shakes.
    cap.visible = state.stage === 'stunned' || state.stage === 'buried'
    if (!cap.visible) return
    player.wearer ??= new Wearer(player)
    player.wearer.follow()
    cap.position.copy(player.wearer.joint('Head').applyMatrix4(player.wearer.place)).y += ON_HEAD
  },
}
