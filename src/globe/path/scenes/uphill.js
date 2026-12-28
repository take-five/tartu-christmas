import * as THREE from 'three'
import { slopeAt } from '../../../kassitoome/slope.js'
import { Wearer } from '../../../scenes/wear/Wearer.js'
import { UPHILL } from '../../festive/streets.js'
import { sender } from '../../felt/heroes/sender.js'
import { Sledges } from '../../felt/things/Sledges.js'
import { BALE } from '../../felt/things/rest.js'
import { Shine } from '../../places/Shine.js'
import { act, face } from '../figures.js'

const { low: [lx, lz], up: [ux, uz], aside: [ax, az] } = UPHILL
const UP = Math.atan2(ux, uz)
/** Metres of the way where the bear starts and where it stops to look back. */
const STOPS = [5.6, 8.9, 12, 14.8, 17.2]
/** Metres in a second from one stop to the next one. More children are heavier. */
const PACES = [0.95, 0.85, 0.7, 0.5]
/** Seconds: to look back, to pull without a step, to go to the sledge and sit down, to slide, and to leave the sledge. */
const [LOOKS, HEAVES, SITS, SLIDES, LEAVES] = [2.6, 3.4, 3.4, 4.6, 6.5]
const LEGS = PACES.map((pace, k) => (STOPS[k + 1] - STOPS[k]) / pace)
/** In this part of a leg a child runs to the sledge and jumps on it. */
const JOINS = [0.4, 0.75]
const TOP = STOPS.at(-1)
/** The metres of boards behind the bale, from the bear to the middle of the bale, and the seats of the children on the sledge, along it. */
const [MORE, GAP] = [2.35, 2.35]
const SEATS = [-2.85, -0.9, -1.39, -1.88, -2.37]
/** They sit a little to the left and to the right, so that the player can count them from behind. */
const ASIDE = [0.1, -0.2, 0.2, -0.2, -0.24]
/** The boards above the snow, and the height of the seat in the recorded pose of a child and of the bear, in metres. */
const [DECK, CHILD_SEAT, BEAR_SEAT] = [0.23, 0.27, 0.523]
/** A child waits beside the way, on the side of the houses, so far from its middle. */
const WAITS = 1.75
const share = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)))
const smooth = (t) => t * t * (3 - 2 * t)

const STAGES = [...LEGS.flatMap((long, k) => [['pulls', long, k], ['looks', LOOKS, k]]), ['heaves', HEAVES], ['sits', SITS], ['slides', SLIDES], ['leaves', LEAVES]]
const ROUND = STAGES.reduce((sum, [, long]) => sum + long, 0)
const FROZEN = STAGES.slice(0, 5).reduce((sum, [, long]) => sum + long, 0) + 1.3

/** One moment without a state: `s` is the bear on the way in metres, `riders` counts the children on the sledge, and `joins` is the way of the next child to it from 0 to 1. */
export function roundAt(seconds) {
  let clock = seconds % ROUND
  const [stage, long, leg = 3] = STAGES.find(([, time]) => clock < time || ((clock -= time), false)) ?? STAGES.at(-1)
  const t = share(clock, 0, long)
  const joins = stage === 'pulls' ? share(t, ...JOINS) : 1
  const s = { pulls: () => STOPS[leg] + (STOPS[leg + 1] - STOPS[leg]) * t, looks: () => STOPS[leg + 1], heaves: () => TOP, sits: () => TOP, slides: () => TOP + (STOPS[0] - TOP) * t * t * (3 - 2 * t), leaves: () => STOPS[0] }[stage]()
  return { stage, t, clock, leg, s, joins, riders: 1 + leg + (joins === 1 ? 1 : 0) }
}

const on = (s, side = 0) => [lx + ux * s + ax * side, lz + uz * s + az * side]
/** The first child sits on the sledge from the start. The others wait along the way, where the sledge comes past. */
const waitOf = (k) => (k ? on(STOPS[k - 1] + (STOPS[k] - STOPS[k - 1]) * JOINS[1] - GAP - 0.8, WAITS) : on(STOPS[0] - GAP + SEATS[0]))
const FIRST = roundAt(FROZEN)

/** A bear pulls a sledge up the street. Behind its back one more child after the other jumps on it, until the bear cannot go on and all slide down together. */
export const uphill = {
  at: on(12),
  sight: 110,
  cast: [
    { ids: ['m12'], at: on(FIRST.s), to: on(FIRST.s + 5) },
    ...['c3', 'c1', 'c8', 'c5', 'c2'].map((id, k) => ({ ids: [id], child: true, at: waitOf(k), to: on(30) })),
  ],
  prepare({ terrain: { ground }, ...world }) {
    const sledges = new Sledges(world, sender(world), { large: true, more: MORE })
    const lamps = [new Shine([1, 0.6, 0.24], 1.1), new Shine([1, 0.6, 0.24], 0.9)]
    world.scene.add(...lamps.map(({ mesh }) => mesh))
    return { ready: sledges.ready, ground, sledges, lamps, state: { stage: null, riders: 0 }, rest: () => { for (const { mesh } of lamps) mesh.visible = false; sledges.rest() } }
  },
  play({ figures: [bear, ...children], seconds, isAwake, dt, wake, ground, sledges, lamps, state }) {
    const now = roundAt(FROZEN + seconds)
    const { stage, clock, s, riders } = now
    const step = isAwake ? dt : 1e-4
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const tell = (name, { x, y, z }, gain, rate) => wake.tell('sound', { name, x, y: y + 1, z, gain, rate })
    if (isAwake && riders > state.riders && stage === 'pulls') tell('giggle', children[riders - 1], 0.6, 1.15)
    if (isAwake && stage !== state.stage && stage === 'heaves') tell('timber', bear, 0.5, 0.8)
    if (isAwake && stage !== state.stage && stage === 'slides') { tell('swish', bear, 1, 0.8); tell('giggle', bear, 1) }
    Object.assign(state, { stage, riders })

    const [mx, mz] = on(s - GAP)
    const slope = slopeAt(ground, mx, mz, UP, 1.6, 0.32)
    const large = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(slope.pitch, UP, slope.roll, 'YXZ')).setPosition(mx, slope.y, mz)
    const seat = (along, y, side = 0) => new THREE.Vector3(side, y, along).applyMatrix4(large)

    this.pulls(bear, now, { seat, slope, ground, step, isCalm, isAwake })
    children.forEach((child, k) => {
      const [x, z] = waitOf(k)
      const place = seat(SEATS[k], DECK, ASIDE[k])
      const joins = !k ? 1 : stage === 'leaves' ? 1 - share(clock, 0.6 + k * 0.25, LEAVES - 0.4) : k < riders ? 1 : k === riders && stage === 'pulls' ? now.joins : 0
      const [gx, gz] = [x + (place.x - x) * smooth(joins), z + (place.z - z) * smooth(joins)]
      const moved = Math.min(0.3, Math.hypot(gx - child.x, gz - child.z))
      const isOn = joins > 0.86
      const jump = isCalm ? 0 : 0.3 * Math.sin(Math.PI * share(joins, 0.6, 1))
      const way = Math.atan2(gx - child.x, gz - child.z)
      Object.assign(child, { x: gx, z: gz, y: isOn ? place.y : ground(gx, gz), pitch: isOn ? slope.pitch : 0, roll: 0, lift: isOn ? -CHILD_SEAT + jump * 0.5 : jump, speed: 0 })
      if (isOn) {
        child.heading = UP
        // They sit still while the bear looks, and laugh when it turns away.
        if (!isCalm && isAwake && (stage === 'slides' || (stage === 'heaves' && clock > 1))) child.lift += 0.05 * Math.abs(Math.sin(clock * 9 + k * 1.3))
        return act(child, 'rideHigh', step)
      }
      const isRunning = joins > 0.01 && moved > 1e-3
      // Who waits looks at the sledge below, or at the sky when the bear looks.
      face(child, isRunning ? way : stage === 'looks' ? UP + Math.PI / 2 : Math.atan2(mx - gx, mz - gz), isAwake ? dt : 1)
      act(child, isRunning ? 'walk' : 'idle', step, moved)
    })

    let pull = null
    if (stage === 'pulls' || stage === 'looks' || stage === 'heaves') {
      bear.wearer ??= new Wearer(bear)
      bear.wearer.follow()
      pull = { from: seat(0.82, 0.4), to: bear.wearer.grip('L').add(bear.wearer.grip('R')).multiplyScalar(0.5), thick: 2 }
    }
    sledges.update({ large, pull })
    for (const [k, along] of [0.75, -2.6].entries()) {
      const at = seat(along, 0.75)
      lamps[k].put(at, ground(at.x, at.z), isAwake ? 0.3 : 0)
    }
  },
  pulls(bear, { stage, clock, s, riders, t }, { seat, slope, ground, step, isCalm, isAwake }) {
    const place = seat(-0.22, BALE)
    const onBale = stage === 'slides' ? 1 : stage === 'sits' ? smooth(share(t, 0.15, 0.75)) : stage === 'leaves' ? 1 - smooth(share(t, 0.1, 0.45)) : 0
    const [hx, hz] = on(s)
    const [x, z] = [hx + (place.x - hx) * onBale, hz + (place.z - hz) * onBale]
    const moved = Math.min(0.3, Math.hypot(x - bear.x, z - bear.z))
    const isSeated = onBale > 0.9
    Object.assign(bear, { x, z, y: isSeated ? place.y : ground(x, z), pitch: isSeated ? slope.pitch : 0, roll: 0, lift: isSeated ? -BEAR_SEAT * bear.scale : 0, speed: 0 })
    if (isSeated) {
      bear.heading = UP
      return act(bear, 'reins', step)
    }
    const looksBack = (stage === 'looks' && clock > 0.25 && clock < LOOKS - 0.45) || (stage === 'heaves' && clock > 2)
    face(bear, looksBack || (stage === 'sits' && t < 0.6) ? UP + Math.PI * 0.86 : UP, isAwake ? step : 1)
    if (stage === 'pulls' || (stage === 'heaves' && !looksBack)) {
      // It leans more with each child.
      bear.pitch = 0.05 + 0.055 * riders + (stage === 'heaves' && !isCalm ? 0.05 * Math.sin(clock * 9) : 0)
      const slips = stage === 'heaves' ? 0.02 : 0
      return act(bear, 'walk', step, moved + (isAwake ? slips : 0))
    }
    act(bear, looksBack ? 'talk' : moved > 1e-3 ? 'walk' : 'idle', step, moved)
  },
}
