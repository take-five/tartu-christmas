import { KINDS, Sleds } from '../../../kassitoome/sleds.js'
import { slopeAt } from '../../../kassitoome/slope.js'
import { Line } from '../Line.js'
import { act, face } from '../figures.js'

/** Two ways down the slope of Toome hill to the street, and the way up beside each of them, [x, z]. */
const DOWN = [[[-141, 83], [-143.5, 66], [-144, 50], [-145.5, 32], [-145, 24.5]], [[-134.5, 84], [-133, 66], [-133, 50], [-136.5, 33], [-137.5, 25]]].map((points) => new Line(points))
const UP = [[[-147.5, 32], [-147, 50], [-141, 61], [-138.4, 74], [-138.6, 84]], [[-131, 33], [-130, 50], [-130, 66], [-131.5, 84]]].map((points) => new Line(points))
/** Metres per second on the slope and back up, and seconds that a child waits at the top and at the bottom. */
const [FAST, WALKS, WAITS, RESTS] = [7.5, 1.5, 1.2, 1]
/** The rope between the hand and the sledge, in metres. */
const ROPE = 1.35

const child = (id, lane, stage, s, kind, colour) => ({ ids: [id], child: true, lane, first: { stage, s }, kind, colour, at: (stage === 'climbs' ? UP : DOWN)[lane].at(s) })

function start(figure) {
  Object.assign(figure, { state: { ...figure.home.first, v: figure.home.first.stage === 'rides' ? 3 : 0, time: 0 }, sled: { x: figure.x, z: figure.z, heading: figure.heading } })
}

/** Sits on the sledge at its place on the slope. */
function sit(figure, ground, dt) {
  const { state, lane, kind } = figure
  const line = DOWN[lane]
  const [[x, z], [ax, az]] = [line.at(state.s), line.at(Math.min(line.length, state.s + 1.2))]
  if (Math.hypot(ax - x, az - z) > 0.2) figure.heading = Math.atan2(ax - x, az - z)
  const slope = slopeAt(ground, x, z, figure.heading)
  Object.assign(figure, { x, z, y: slope.y, pitch: slope.pitch, roll: slope.roll, lift: KINDS[kind].lift, speed: state.v, sled: { x, z, heading: figure.heading } })
  act(figure, KINDS[kind].act, dt)
}

const STEPS = {
  waits(figure, now) {
    sit(figure, now.ground, now.dt)
    if (figure.state.time > WAITS) Object.assign(figure.state, { stage: 'rides', v: 1 })
  },
  rides(figure, { ground, dt }) {
    const { state, lane } = figure
    const left = DOWN[lane].length - state.s
    state.v = Math.min(FAST, state.v + 2.2 * dt, 0.4 + left * 0.75)
    state.s += state.v * dt
    sit(figure, ground, dt)
    if (left < 0.3) Object.assign(state, { stage: 'rests', time: 0 })
  },
  rests(figure, now) {
    figure.state.v = 0
    sit(figure, now.ground, now.dt)
    if (figure.state.time > RESTS) Object.assign(figure.state, { stage: 'climbs', s: 0, from: [figure.x, figure.z] })
  },
  climbs(figure, { ground, dt }) {
    const { state, lane } = figure
    const line = UP[lane]
    state.s += WALKS * dt
    let [x, z] = line.at(state.s)
    // From the end of the ride to the beginning of the way up.
    const k = state.from ? Math.max(0, 1 - state.s / 4) : 0
    if (k) [x, z] = [x + (state.from[0] - x) * k, z + (state.from[1] - z) * k]
    const [dx, dz] = [x - figure.x, z - figure.z]
    Object.assign(figure, { x, z, y: ground(x, z), pitch: 0, roll: 0, lift: 0, speed: WALKS })
    if (Math.hypot(dx, dz) > 1e-4) face(figure, Math.atan2(dx, dz), dt)
    act(figure, 'pull', dt, WALKS * dt)
    const { sled } = figure
    const [bx, bz] = [x - sled.x, z - sled.z]
    const far = Math.hypot(bx, bz) || 1
    if (far > ROPE) Object.assign(sled, { x: x - (bx / far) * ROPE, z: z - (bz / far) * ROPE, heading: Math.atan2(bx, bz) })
    if (state.s >= line.length) Object.assign(state, { stage: 'waits', s: 0, time: 0 })
  },
}

/** Pupils ride down Toome hill on sledges and pull them up again. Two of them are frozen in the middle of their ride. */
export const sledges = {
  at: [-150, 22],
  sight: 150,
  cast: [child('c1', 0, 'rides', 32, 0, 0), child('c4', 1, 'rides', 37, 1, 2), child('c2', 0, 'waits', 0, 2, 4), child('c6', 1, 'climbs', 24, 0, 1), child('c7', 0, 'climbs', 36, 1, 5), child('c8', 1, 'waits', 0, 3, 3)],
  prepare({ scene, field, terrain: { ground } }) {
    return { sleds: new Sleds(scene, field, 24), ground }
  },
  play({ figures, isAwake, dt, player, sleds, ground }) {
    for (const figure of figures) {
      if (!figure.state) {
        start(figure)
        // One step of no time puts them on their sledges.
        STEPS[figure.state.stage](figure, { ground, dt: 1e-4 })
      }
      if (!isAwake) continue
      figure.state.time += dt
      STEPS[figure.state.stage](figure, { ground, dt })
    }
    sleds.update(figures, ground, player)
  },
}
