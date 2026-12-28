import * as THREE from 'three'
import { GINGER } from '../../festive/streets.js'
import { Shine } from '../../places/Shine.js'
import { act, face } from '../figures.js'
import { GingerMan } from '../toys/GingerMan.js'

const { firs: FIRS } = GINGER
/** Metres between the two firs. */
const LONG = Math.hypot(FIRS[1][0] - FIRS[0][0], FIRS[1][1] - FIRS[0][1])
/** The gingerbread man is as high as a child, or nobody would see him from the bridge. */
const SIZE = 1.5
/** Metres before a fir where the baker looks for him, and where he stands behind the back of the baker then. */
const [SEEKS, BEHIND] = [1.9, 3.7]
/** Seconds when the baker starts to run, metres in a second, and seconds when the baker looks around. */
const [STARTS, PACE, TURNS] = [0.45, 2.4, 12.9]

const line = (...points) => new THREE.CatmullRomCurve3(points.map(([q, p]) => new THREE.Vector3(q, 0, p)))
const still = (q, p) => line([q, p], [q + 1e-3, p])
/** Metres from his run to his stand. He slides on his heels. */
const [BRAKE, SLIDE] = [BEHIND + 6.3, 1.76]
/** What he does, one thing after another. A line goes from the first fir at 0 to the second one, with metres to the side. */
const LEGS = [
  { does: 'runs', long: 0.7, on: line([BEHIND, 0], [BEHIND + 2.94, 0]) },
  { does: 'looks', long: 0.8, on: line([BEHIND + 2.94, 0], [BRAKE, 0]) },
  { does: 'stops', long: 1.1, on: line([BRAKE, 0], [BRAKE + SLIDE, 0]), ease: (t) => 1 - (1 - t) ** 2.6 },
  { does: 'waves', long: 1.35, on: still(BRAKE + SLIDE, 0), looks: 'baker' },
  { does: 'runs', long: 1.6, on: line([BRAKE + SLIDE, 0], [LONG - 2.4, 0.5], [LONG - 0.4, 1.2], [LONG + 0.8, 0.8], [LONG + 1.05, 0.1]) },
  { does: 'stands', long: 1.5, on: still(LONG + 1.05, 0.1), looks: 'baker' },
  { does: 'runs', long: 0.45, on: line([LONG + 1.05, 0.1], [LONG + 0.55, -1.05]) },
  { does: 'stands', long: 1, on: still(LONG + 0.55, -1.05), looks: 'player' },
  { does: 'runs', long: 2.4, on: line([LONG + 0.55, -1.05], [LONG - 0.6, -1.95], [LONG - 2.2, -2.1], [LONG - 3.4, -1.2], [LONG - BEHIND, 0]) },
  { does: 'waves', long: 2.4, on: still(LONG - BEHIND, 0), looks: 'player' },
]
const ROUND = LEGS.reduce((sum, { long }) => sum + long, 0)
/** The town is frozen while he waves and the baker comes. */
const FROZEN = 3.1

/** One moment without a state: both with their places [x, z]. They run from one fir to the other one and back. */
export function roundAt(seconds) {
  const isBack = Math.floor(seconds / ROUND) % 2 === 1
  const t = seconds % ROUND
  const [a, b] = isBack ? [FIRS[1], FIRS[0]] : FIRS
  const [dx, dz] = [(b[0] - a[0]) / LONG, (b[1] - a[1]) / LONG]
  const on = (q, p) => [a[0] + dx * q + dz * p, a[1] + dz * q - dx * p]
  let clock = t
  const leg = LEGS.find(({ long }) => clock < long || ((clock -= long), false)) ?? LEGS.at(-1)
  const share = Math.min(1, clock / leg.long)
  const { x, z } = leg.on.getPointAt(leg.ease ? leg.ease(share) : share)
  const { x: ax, z: az } = leg.on.getTangentAt(leg.ease ? 0 : share)
  const ahead = Math.atan2(dx, dz)
  const q = Math.min(LONG - SEEKS, SEEKS + PACE * Math.max(0, t - STARTS))
  const isRunning = t > STARTS && q < LONG - SEEKS
  // The baker looks to both sides of the fir, and turns around too late.
  const seeks = isRunning || t < STARTS ? 0 : t > TURNS ? Math.PI : 0.75 * Math.sin((t - STARTS) * 1.5)
  return {
    isBack, t,
    ginger: { at: on(x, z), does: leg.does, looks: leg.looks, heading: Math.atan2(dx * ax + dz * az, dz * ax - dx * az) },
    baker: { at: on(q, 0), isRunning, heading: ahead + seeks },
  }
}

const START = roundAt(FROZEN)

/** A gingerbread man runs away from a baker. He waves until the baker is near, hides behind a fir, and waves again behind the back of the baker. */
export const gingerMan = {
  at: [0, 1].map((k) => (FIRS[0][k] + FIRS[1][k]) / 2),
  sight: 100,
  cast: [{ ids: ['w9'], at: START.baker.at, to: START.ginger.at, look: { coat: '#a83a34', hat: '#f6f1e6', scarf: '#f6f1e6', trousers: '#4a4f63', shoes: '#4a3022', hair: '#5a4232', bag: '#1f2126', apron: true } }],
  prepare(world) {
    const man = new GingerMan(world, { size: SIZE })
    const lamp = new Shine([1, 0.62, 0.28], 1.7)
    world.scene.add(lamp.mesh)
    const rest = () => { man.hide(); lamp.mesh.visible = false }
    rest()
    return { ready: man.ready, man, lamp, state: { heading: START.ginger.heading, x: null, does: null }, rest }
  },
  play({ figures: [baker], seconds, isAwake, dt, player, walk, wake, man, lamp, state }) {
    const now = roundAt(FROZEN + seconds)
    const { ginger, t } = now
    const step = isAwake ? dt : 1e-4
    const turn = isAwake ? dt : 1
    const tell = (name, [x, z], gain, rate) => wake.tell('sound', { name, x, y: walk(x, z, 50) + 1, z, gain, rate })
    if (isAwake && ginger.does !== state.does) {
      if (ginger.does === 'waves') tell('giggle', ginger.at, 0.8, 1.5)
      if (ginger.does === 'stops') tell('swish', ginger.at, 0.5, 1.2)
    }
    if (isAwake && t > TURNS && t - dt <= TURNS) tell('yawn', now.baker.at, 0.5, 1.7)
    state.does = ginger.does

    const [bx, bz] = now.baker.at
    const far = Math.min(0.3, Math.hypot(bx - baker.x, bz - baker.z))
    Object.assign(baker, { x: bx, z: bz, y: walk(bx, bz, 50), speed: 0, pitch: now.baker.isRunning ? 0.16 : 0 })
    face(baker, now.baker.heading, turn)
    act(baker, now.baker.isRunning ? 'walk' : t > STARTS && t < TURNS ? 'talk' : 'idle', step, now.baker.isRunning ? far : 0)

    const [x, z] = ginger.at
    const y = walk(x, z, 50)
    const goal = ginger.looks ? Math.atan2(...(ginger.looks === 'player' ? [player.x - x, player.z - z] : [bx - x, bz - z])) : ginger.heading
    const d = Math.atan2(Math.sin(goal - state.heading), Math.cos(goal - state.heading))
    state.heading += d * Math.min(1, turn * 9)
    const moved = state.x === null ? 0 : Math.min(0.3, Math.hypot(x - state.x, z - state.z))
    Object.assign(state, { x, z })
    man.group.visible = true
    man.update(step, { does: ginger.does, x, y, z, heading: state.heading, moved, side: now.isBack ? -1 : 1, far: Math.hypot(player.x - x, player.z - z) })
    lamp.put({ x, y: y + 0.6, z }, y, isAwake ? 0.4 : 0)
  },
}
