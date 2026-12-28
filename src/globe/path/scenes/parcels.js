import * as THREE from 'three'
import { Wearer } from '../../../scenes/wear/Wearer.js'
import { PARCELS } from '../../festive/streets.js'
import { Shine } from '../../places/Shine.js'
import { act, face } from '../figures.js'
import { Ribbon } from './Ribbon.js'
import { Tower } from './tower.js'

const { from: [fx, fz], way: [wx, wz], out: [ox, oz], long: LONG, firs: FIRS } = PARCELS
const THERE = Math.atan2(wx, wz)
/** Metres in a second, metres from the ends of the way where both turn, and metres before a fir where the child pulls. */
const [PACE, END, BEFORE] = [1.2, 2.2, 1.65]
/** Seconds of a stop before a fir and of a turn at the end. */
const [STOPS, TURNS] = [3.2, 3.6]
/** Metres from the hedgehog to the child, and metres to the street around a fir. */
const [REIN, ROUND_FIR] = [1.75, 1.4]
const smooth = (t) => t * t * (3 - 2 * t)
const clamp = (t) => Math.min(1, Math.max(0, t))

/** The stages on the way in one direction, { stage, from, to, long }. The firs are at the same places from both ends. */
const LEGS = (() => {
  const legs = []
  let at = END
  for (const fir of FIRS) {
    legs.push({ stage: 'walks', from: at, to: fir - BEFORE }, { stage: 'stops', from: fir - BEFORE, to: fir - BEFORE, long: STOPS })
    at = fir - BEFORE
  }
  legs.push({ stage: 'walks', from: at, to: LONG - END }, { stage: 'turns', from: LONG - END, to: LONG - END, long: TURNS })
  return legs.map((leg) => ({ long: (leg.to - leg.from) / PACE, ...leg }))
})()
const ROUND = LEGS.reduce((sum, { long }) => sum + long, 0)

/** One moment without a state: `s` in metres from the start of the way, `lean` of the tower in radians, and the way back when `isBack`. */
export function roundAt(seconds) {
  const isBack = Math.floor(seconds / ROUND) % 2 === 1
  let clock = seconds % ROUND
  const leg = LEGS.find(({ long }) => clock < long || ((clock -= long), false)) ?? LEGS.at(-1)
  const { stage, from, to, long } = leg
  const t = clamp(clock / long)
  const s = from + (to - from) * t
  const lean = stage === 'stops' ? 0.62 * Math.exp(-1.1 * clock) * Math.sin(clock * 3.6) : 0.07 * Math.sin(seconds * 2.6) * Math.min(1, clock)
  return { stage, clock, t, isBack, s: isBack ? LONG - s : s, lean }
}

/** The town is frozen when the tower leans most. */
const FROZEN = LEGS[0].long + 0.42

/** A place on the way, which leads around the firs on the side of the street. */
function placeAt(s) {
  const near = Math.min(...FIRS.map((fir) => Math.abs(fir - s)))
  const aside = ROUND_FIR * smooth(clamp((2 - near) / 1.3))
  return [fx + wx * s + ox * aside, fz + wz * s + oz * aside]
}

/** Where both are, and the direction of the hedgehog. */
function placesAt({ stage, s, t, isBack }) {
  const ahead = isBack ? -1 : 1
  const [x, z] = placeAt(s)
  const [hx, hz] = placeAt(s + ahead * 0.5)
  if (stage !== 'turns') return { hedgehog: [x, z], heading: Math.atan2(hx - x, hz - z), child: placeAt(s - ahead * REIN) }
  // The child walks around the hedgehog on the side of the street, and turns it like that.
  const a = Math.PI * smooth(t)
  const [back, side] = [-Math.cos(a) * REIN * ahead, Math.sin(a) * REIN]
  return { hedgehog: [x, z], heading: THERE + (isBack ? Math.PI : 0) - ahead * a, child: [x + wx * back + ox * side, z + wz * back + oz * side] }
}

const START = placesAt(roundAt(FROZEN))

/** A hedgehog carries a tower of presents and sees nothing. A child holds the ends of its scarf like reins, and stops it before each fir. */
export const parcels = {
  at: placeAt(LONG / 2),
  sight: 95,
  cast: [
    { ids: ['m6'], at: START.hedgehog, to: placeAt(LONG) },
    { ids: ['c4'], child: true, at: START.child, to: START.hedgehog },
  ],
  prepare(world) {
    const { scene, materials } = world
    const tower = new Tower(world)
    const scarf = new Ribbon(materials.fabric, { count: 2 })
    const lamp = new Shine([1, 0.62, 0.28], 1.5)
    const all = [tower.group, scarf.mesh, lamp.mesh]
    scene.add(...all)
    const rest = () => { for (const one of all) one.visible = false }
    rest()
    return { ready: tower.ready, tower, scarf, lamp, state: { stage: null }, rest }
  },
  play({ figures: [hedgehog, child], seconds, isAwake, dt, walk, wake, tower, scarf, lamp, state }) {
    const now = roundAt(FROZEN + seconds)
    const { stage, clock, lean } = now
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = isAwake ? dt : 1e-4
    const tell = (name, { x, y, z }, gain, rate) => wake.tell('sound', { name, x, y: y + 1, z, gain, rate })
    if (isAwake && stage !== state.stage && stage === 'stops') { tell('yawn', child, 0.7, 1.9); tell('timber', hedgehog, 0.4, 1.6) }
    if (isAwake && stage !== state.stage && state.stage === 'stops') tell('giggle', child, 0.6, 1.1)
    state.stage = stage

    const places = placesAt(now)
    const go = (p, [x, z]) => {
      const moved = Math.min(0.3, Math.hypot(x - p.x, z - p.z))
      Object.assign(p, { x, z, y: walk(x, z, 50), speed: 0 })
      return moved
    }
    const far = go(hedgehog, places.hedgehog)
    face(hedgehog, places.heading, isAwake ? dt : 1)
    act(hedgehog, far > 1e-3 ? 'carryBall' : 'hold', step, far)
    const near = go(child, places.child)
    face(child, Math.atan2(hedgehog.x - child.x, hedgehog.z - child.z), isAwake ? dt : 1)
    // It leans back with its whole weight.
    const pulls = stage === 'stops' ? Math.exp(-clock * 0.9) : 0
    child.pitch = -0.42 * pulls
    child.lift = stage === 'stops' && clock > 1.9 && clock < 2.7 && !isCalm ? 0.2 * Math.abs(Math.sin((clock - 1.9) * Math.PI * 2.5)) : 0
    act(child, stage === 'stops' ? 'reach' : 'walk-rope-right', step, near)

    for (const p of [hedgehog, child]) { p.wearer ??= new Wearer(p); p.wearer.follow() }
    const { heading } = hedgehog
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    const foot = hedgehog.wearer.grip('L').add(hedgehog.wearer.grip('R')).multiplyScalar(0.5)
    foot.x += sin * 0.2
    foot.z += cos * 0.2
    foot.y -= 0.06
    tower.group.visible = true
    tower.put(foot, heading, isCalm ? lean * 0.4 : lean, heading, 1)
    const neck = hedgehog.wearer.joint('Head').applyMatrix4(hedgehog.wearer.place)
    for (const [k, side] of [1, -1].entries()) {
      const from = neck.clone().add(new THREE.Vector3(cos * side * 0.2 - sin * 0.16, -0.06, -sin * side * 0.2 - cos * 0.16))
      scarf.hang(k, from, child.wearer.grip(stage === 'stops' ? (k ? 'R' : 'L') : 'R'), pulls > 0.3 ? 0.02 : 0.16)
    }
    lamp.put({ x: foot.x, y: foot.y + 0.8, z: foot.z }, hedgehog.y, isAwake ? 0.3 : 0)
  },
}
