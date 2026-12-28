import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { KINDS, Sleds } from '../../../kassitoome/sleds.js'
import { slopeAt } from '../../../kassitoome/slope.js'
import { Shine } from '../../places/Shine.js'
import { Line } from '../Line.js'
import { act, face, goTo } from '../figures.js'

/** The ways down Toome hill to the gate of the race, [x, z]. The last one is for the bear. They pull their sledges up on the same ways. */
export const LANES = [
  [[-138.8, 78], [-137.4, 66], [-135.2, 58.7], [-135.6, 44], [-135.3, 26.4]],
  [[-137, 78], [-135.6, 66], [-133.6, 58], [-134, 44], [-133.8, 25.6]],
  [[-135.3, 78], [-133.9, 66], [-132, 58], [-132.4, 44], [-132.2, 26.6]],
  [[-133.6, 78], [-132.2, 66], [-130.2, 58], [-130.6, 44], [-130.3, 25.8]],
]
const lines = LANES.map((points) => new Line(points))
/** Where the first three wait for the bear, each beside the own sledge, [x, z]. */
export const CHEERS = [[-136.6, 27.7], [-134.6, 27.1], [-133, 27.1]]
/** Two grown figures at the gate. */
export const WATCHERS = [[-139.3, 28.4], [-139.5, 26.8]]
/** Metres in a second: the most of the three, the most of the bear, and the walk up. */
const [FAST, BEAR, CLIMBS] = [[6.8, 6.2, 6.5], 2.7, 1.9]
/** Seconds before the start, after the bear arrives, and between a stop and the first step. */
const [READY, PARTY, SITS] = [2.2, 6, 0.8]
/** The rope between the hand and the sledge, and that of the bear, in metres. */
const [ROPE, LONG_ROPE] = [1.35, 1.9]
/** Where they take the rope again: this far up from the sledge, a child and the bear. */
export const [UP, BEAR_UP] = [0.9, 1.5]
/** The seat of the bear above the snow, for a figure that sits on a box of a carriage. */
const [SEAT, RECORDED] = [0.6, 0.523]

const racer = (id, lane, s, kind, colour) => ({ ids: [id], child: true, lane, from: s, kind, colour, at: lines[lane].at(s) })

/** A long sledge with a bale of straw, because the bear is too heavy for the others. */
function largeSledge() {
  const builder = new MeshBuilder()
  const [WOOD, PALE, STRAW, RED, STEEL] = ['#8a5a30', '#c79457', '#d8a94e', '#b8323c', '#8f98a2'].map(rgb)
  const box = (w, h, d, x, y, z, colour) => builder.add(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeTranslation(x, y, z), colour)
  for (const k of [-0.32, 0.32]) {
    const runner = new THREE.CatmullRomCurve3([[k, 0.03, -0.75], [k, 0.03, 0.5], [k, 0.12, 0.78], [k, 0.36, 0.86], [k, 0.44, 0.74]].map((p) => new THREE.Vector3(...p)))
    builder.add(new THREE.TubeGeometry(runner, 14, 0.03, 5), new THREE.Matrix4(), STEEL)
    for (const z of [-0.5, 0, 0.42]) box(0.05, 0.16, 0.06, k, 0.12, z, WOOD)
  }
  for (let k = 0; k < 9; k++) box(0.78, 0.035, 0.14, 0, 0.21, -0.68 + k * 0.16, k % 2 ? PALE : WOOD)
  box(0.74, 0.36, 0.56, 0, SEAT - 0.19, -0.22, STRAW)
  for (const z of [-0.38, -0.06]) box(0.76, 0.38, 0.05, 0, SEAT - 0.19, z, RED)
  return builder
}

function rope() {
  const builder = new MeshBuilder()
  builder.add(new THREE.CylinderGeometry(0.014, 0.014, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.Matrix4(), rgb('#d8c9a4'))
  return builder
}

/** Sits on the sledge at its place on the slope. */
function sit(figure, ground, dt) {
  const { s, line, kind } = figure
  const [[x, z], [ax, az]] = [line.at(s), line.at(Math.min(line.length, s + 1.2))]
  if (Math.hypot(ax - x, az - z) > 0.2) figure.heading = Math.atan2(ax - x, az - z)
  const slope = slopeAt(ground, x, z, figure.heading)
  const lift = figure.isBear ? SEAT - RECORDED * figure.scale : KINDS[kind].lift
  Object.assign(figure, { x, z, y: slope.y, pitch: slope.pitch, roll: slope.roll, lift, speed: figure.v, sled: { x, z, heading: figure.heading } })
  act(figure, figure.isBear ? 'reins' : KINDS[kind].act, dt)
}

/** Slides on until the end of the way. The brake is the flat snow behind the gate. */
function slide(figure, most, ground, dt) {
  const left = figure.line.length - figure.s
  figure.v = Math.min(most, figure.v + (figure.isBear ? 0.7 : 2.4) * dt, 0.3 + left * 0.75)
  if (left > 0.25) figure.s += figure.v * dt
  else figure.v = 0
  sit(figure, ground, dt)
  return left <= 0.25
}

/** Stands on the snow, and hops for joy. */
function stand(figure, now, name, hops = 0) {
  figure.hop = (figure.hop ?? figure.slot * 0.4) + now.dt
  const lift = hops && !now.isCalm ? hops * Math.abs(Math.sin(figure.hop * 5.2)) : 0
  Object.assign(figure, { y: now.ground(figure.x, figure.z), pitch: 0, roll: 0, lift, speed: 0 })
  act(figure, name, now.dt)
}

const ropeOf = ({ isBear }) => (isBear ? LONG_ROPE : ROPE)
const startOf = ({ line, isBear }) => line.length - (isBear ? BEAR_UP : UP)

/** Pulls the sledge up beside the others. Returns true at the top. */
function climb(figure, { ground, dt }) {
  figure.s = Math.max(0, figure.s - CLIMBS * dt)
  const [x, z] = figure.line.at(figure.s)
  const [dx, dz] = [x - figure.x, z - figure.z]
  const moved = Math.min(Math.hypot(dx, dz), CLIMBS * dt)
  Object.assign(figure, { x, z, y: ground(x, z), pitch: 0, roll: 0, lift: 0, speed: CLIMBS })
  if (moved > 1e-4) face(figure, Math.atan2(dx, dz), dt)
  act(figure, figure.isBear ? 'walk' : 'pull', dt, moved)
  const { sled } = figure
  const [bx, bz] = [x - sled.x, z - sled.z]
  const far = Math.hypot(bx, bz) || 1
  const long = ropeOf(figure)
  if (far > long) {
    Object.assign(sled, { x: x - (bx / far) * long, z: z - (bz / far) * long })
    face(sled, Math.atan2(bx, bz), dt)
  }
  return figure.s === 0
}

const STAGES = {
  /** All sit at the top, and the bear is last to look ahead. */
  ready({ racers, ground, dt, clock }) {
    for (const figure of racers) sit(figure, ground, dt)
    return clock > READY && 'race'
  },
  race(now) {
    const { racers, ground, dt, walk, tell, clock } = now
    const [bear, ...others] = racers
    const isThere = slide(bear, BEAR, ground, dt)
    others.forEach((figure, k) => {
      if (!figure.isOff) {
        if (!slide(figure, FAST[k], ground, dt)) figure.rests = 0
        else if ((figure.rests += dt) > SITS) { figure.isOff = true; tell('puff', figure, 0.5) }
      } else if (goTo(Object.assign(figure, { pitch: 0, roll: 0, lift: 0 }), figure.cheers, 1.7, dt, walk)) {
        face(figure, Math.atan2(bear.x - figure.x, bear.z - figure.z), dt)
        // They wait with some patience, and then they call.
        stand(figure, now, (clock + figure.slot * 1.3) % 6 < 3.4 ? 'reach' : 'talk', (clock + figure.slot * 1.3) % 6 < 3.4 ? 0.13 : 0)
      }
    })
    return isThere && others.every(({ isOff }) => isOff) && 'party'
  },
  party(now) {
    const { racers: [bear, ...others], dt, clock, ground, tell } = now
    if (clock === dt) { tell('giggle', bear, 1); tell('puff', bear, 0.8) }
    sit(bear, ground, dt)
    for (const figure of others) {
      face(figure, Math.atan2(bear.x - figure.x, bear.z - figure.z), dt)
      stand(figure, now, 'reach', 0.24)
    }
    return clock > PARTY && 'home'
  },
  /** Everybody goes back to the own sledge and takes the rope. */
  home({ racers, dt, walk }) {
    const there = racers.map((figure) => {
      const isThere = figure.isBack ||= goTo(Object.assign(figure, { pitch: 0, roll: 0, lift: 0 }), figure.line.at(startOf(figure)), 1.5, dt, walk)
      if (isThere) act(figure, 'idle', dt)
      return isThere
    })
    return there.every(Boolean) && 'climbs'
  },
  climbs(now) {
    return now.racers.map((figure) => climb(figure, now)).every(Boolean) && 'turns'
  },
  /** The sledges turn around where they are, and then everybody sits down. */
  turns({ racers, dt, walk, clock }) {
    const there = racers.map((figure) => {
      const { sled, line } = figure
      const [[x, z], [ax, az]] = [line.at(0), line.at(3)]
      const down = Math.atan2(ax - x, az - z)
      face(sled, down, dt)
      if (clock < 1) return act(figure, 'idle', dt)
      const isThere = figure.isBack ||= goTo(figure, [x + Math.sin(down) * (ropeOf(figure) - 0.75), z + Math.cos(down) * (ropeOf(figure) - 0.75)], 1.3, dt, walk)
      if (isThere) act(figure, 'idle', dt)
      return isThere
    })
    return there.every(Boolean) && 'ready'
  },
}

/** The sledges race down Toome hill. The bear is much slower, and the others wait for it at the gate and cheer. Three are frozen in the middle of their ride. */
export const race = {
  at: [-146, 24],
  sight: 150,
  cast: [
    { ids: ['m12'], lane: 3, from: 9, at: lines[3].at(9) },
    racer('c1', 0, 30, 0, 0), racer('c6', 1, 22, 1, 1), racer('c4', 2, 26, 3, 3),
    ...WATCHERS.map((at, k) => ({ ids: [['w1'], ['m11']][k], at, to: [-133, 40] })),
  ],
  prepare({ scene, field, materials, terrain: { ground } }) {
    const [sledge, cord] = [largeSledge().mesh(materials.paint), rope().mesh(materials.fabric)]
    for (const mesh of [sledge, cord]) Object.assign(mesh, { visible: false })
    // A lamp on each sledge shows from the way who is where.
    const lamps = Array.from({ length: LANES.length }, () => new Shine([1, 0.55, 0.2], 0.7))
    scene.add(sledge, cord, ...lamps.map(({ mesh }) => mesh))
    const state = { stage: null, clock: 0 }
    const sleds = new Sleds(scene, field, 12)
    return { ground, sleds, sledge, cord, lamps, state, rest: () => { for (const mesh of [sledge, cord, ...lamps.map((lamp) => lamp.mesh)]) mesh.visible = false; state.stage = null; sleds.update([]) } }
  },
  play({ figures, isAwake, dt, player, walk, wake, ground, sleds, sledge, cord, lamps, state }) {
    const [bear, ...rest] = figures
    const others = rest.slice(0, 3)
    const racers = [bear, ...others]
    if (!state.stage) {
      Object.assign(state, { stage: 'race', clock: 0 })
      racers.forEach((figure, slot) => {
        const line = lines[figure.lane]
        Object.assign(figure, { slot, line, s: figure.from, v: 3, isBear: !slot, isOff: false, isBack: false, rests: 0, cheers: CHEERS[slot - 1] })
        // One step of no time puts them on their sledges.
        sit(figure, ground, 1e-4)
      })
    }
    if (isAwake) {
      state.clock += dt
      const tell = (name, { x, y, z }, gain) => wake.tell('sound', { name, x, y: y + 1, z, gain })
      const next = STAGES[state.stage]({ racers, ground, dt, walk, tell, clock: state.clock, isCalm: matchMedia('(prefers-reduced-motion: reduce)').matches })
      if (next) {
        Object.assign(state, { stage: next, clock: 0 })
        for (const figure of racers) Object.assign(figure, { isOff: false, isBack: false, rests: 0, v: 0, ...(next === 'climbs' && { s: startOf(figure) }), ...(next === 'ready' && { s: ropeOf(figure) }) })
        if (next === 'race') tell('swish', others[1], 0.9)
      }
      for (const figure of rest.slice(3)) {
        face(figure, Math.atan2(bear.x - figure.x, bear.z - figure.z), dt)
        act(figure, state.stage === 'party' || state.clock % 7 < 3 ? 'pose-wave' : 'talk', dt)
      }
    }
    sleds.update(others, ground, player)
    racers.forEach(({ sled: { x, z, heading } }, k) => {
      const [ax, az] = [x + Math.sin(heading) * 0.6, z + Math.cos(heading) * 0.6]
      lamps[k].put({ x: ax, y: ground(ax, az) + 0.45, z: az }, ground(ax, az), isAwake ? 0.22 : 0)
    })
    drawSledge(bear, state.stage === 'climbs', { ground, sledge, cord })
  },
}

function drawSledge(bear, isPulled, { ground, sledge, cord }) {
  const { sled: { x, z, heading } } = bear
  const lean = slopeAt(ground, x, z, heading, 0.6, 0.32)
  sledge.position.set(x, lean.y, z)
  sledge.rotation.set(lean.pitch, heading, lean.roll, 'YXZ')
  sledge.visible = true
  cord.visible = isPulled
  if (!isPulled) return
  sledge.updateMatrixWorld()
  const from = new THREE.Vector3(0, 0.4, 0.8).applyMatrix4(sledge.matrixWorld)
  const [sin, cos] = [Math.sin(bear.heading), Math.cos(bear.heading)]
  const hand = new THREE.Vector3(bear.x - cos * 0.42, bear.y + 0.85, bear.z + sin * 0.42)
  cord.position.copy(from)
  cord.lookAt(hand)
  cord.scale.set(1, 1, from.distanceTo(hand))
}
