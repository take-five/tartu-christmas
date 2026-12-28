import * as THREE from 'three'
import { FeltPuppet } from '../../felt/heroes/FeltPuppet.js'
import { REST, poseSnowman } from '../../felt/heroes/Snowman.js'
import { sender } from '../../felt/heroes/sender.js'
import { BUS_STOP } from '../../festive/streets.js'
import { act, face } from '../figures.js'

const { at: [bx, bz], ahead: [hx, hz], street: [sx, sz] } = BUS_STOP
const AHEAD = Math.atan2(hx, hz)
const STREET = Math.atan2(sx, sz)
/** Who stands in the queue at first, from the sign to its end. */
const WHO = [['w10'], ['m2'], 'snowman', ['c7'], ['w5'], ['m9']]
const COUNT = WHO.length
const SNOWMAN = WHO.indexOf('snowman')
/** Metres from one place to the next one, from the sign to the first one, to the side of the street, and to the way back to the end. */
const [STEP, FIRST, SIDE, BACK] = [1.42, 1, -0.7, -2.1]
/** Seconds of one round. The first one gives up, walks to the end, and the others move up. */
const ROUND = 14.5
const LEAVES = [4, 13]
const MOVES = 1
/** The snowman does not move while the one behind looks at it. */
const [STARES, HOPS] = [[5.6, 8], [8.4, 9.6]]

const on = (s, d) => [bx + hx * s + sx * d, bz + hz * s + sz * d]
const share = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)))
const mod = (v) => ((v % COUNT) + COUNT) % COUNT

/** The queue in one round, without a state. Each one has its place before and after, `go` from 0 to 1 between them, and where it looks. */
export function roundAt(round, part) {
  const t = part * ROUND
  const places = WHO.map((_, k) => mod(k - round))
  const snow = places[SNOWMAN]
  return places.map((from, k) => {
    const isSnow = k === SNOWMAN
    const isLast = from === 0
    const start = from > snow && snow > 0 ? HOPS[1] + 0.2 + 0.25 * (from - snow) : LEAVES[0] + 0.9 + 0.3 * from
    const go = isLast ? share(t, ...LEAVES) : isSnow ? share(t, ...HOPS) : share(t, start, start + MOVES)
    const isBehind = !isSnow && snow > 0 && from === snow + 1
    const looks = isBehind && t > STARES[0] ? (t > STARES[1] && t < HOPS[1] ? 'away' : 'snowman') : isLast ? 'street' : 'ahead'
    return { from, to: mod(from - 1), place: go === 1 ? mod(from - 1) : from, go, isMoving: go > 0 && go < 1, isSnow, isBehind, looks, t }
  })
}

/** The way back leads around the others on the side away from the street. */
function spotOf({ from, to, go }) {
  const s = (place) => FIRST - place * STEP
  if (from) return on(s(from) + (s(to) - s(from)) * go, SIDE)
  const legs = [[s(0), SIDE], [s(0) - 0.4, BACK], [s(COUNT - 1) + 0.2, BACK], [s(COUNT - 1), SIDE]]
  const long = legs.slice(1).map(([a, b], i) => Math.hypot(a - legs[i][0], b - legs[i][1]))
  let left = go * long.reduce((a, b) => a + b)
  let i = 0
  while (i < 2 && left > long[i]) left -= long[i++]
  const part = Math.min(1, left / long[i])
  return on(...[0, 1].map((k) => legs[i][k] + (legs[i + 1][k] - legs[i][k]) * part))
}

/** Before the round of the first press, the snowman hops, and the one behind looks away. */
const FROZEN = 9

/** Figures wait for a bus that does not come. The first one gives up and goes to the end of the queue, and all move up. A snowman moves up too, when nobody looks. */
export const busQueue = {
  at: on(-2, 0),
  sight: 100,
  cast: WHO.flatMap((ids, k) => (ids === 'snowman' ? [] : [{ ids, ...(ids[0][0] === 'c' && { child: true }), at: spotOf(roundAt(0, FROZEN / ROUND)[k]), to: on(20, SIDE) }])),
  prepare(world) {
    const puppet = new FeltPuppet(world.field, REST, { snowman: Object.keys(REST) }, { ball: [1.1, 1.6], prepare: sender(world) })
    puppet.shade.setMatrixAt(0, new THREE.Matrix4().makeScale(1.5, 1, 1.5).setPosition(0, 0.075, 0))
    puppet.group.visible = false
    puppet.group.rotation.y = AHEAD
    world.scene.add(puppet.group)
    return { ready: puppet.ready, puppet, state: { hops: 0, turn: 0 }, rest: () => { puppet.group.visible = false } }
  },
  play({ figures, seconds, isAwake, dt, player, walk, wake, puppet, state }) {
    const clock = FROZEN + seconds
    const now = roundAt(Math.floor(clock / ROUND), (clock % ROUND) / ROUND)
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = isAwake ? dt : 1e-4
    const { group } = puppet
    const snow = now[SNOWMAN]
    const [mx, mz] = spotOf(snow)
    // Each hop is about 0.6 m long.
    const hops = snow.isMoving ? snow.go * (snow.from ? 2 : 15) : 0
    if (isAwake && Math.floor(hops) !== state.hops && hops) wake.tell('sound', { name: 'puff', x: mx, y: 1, z: mz, gain: 0.45, rate: 1.3 })
    state.hops = Math.floor(hops)
    const way = snow.isMoving && !snow.from ? Math.atan2(mx - group.position.x, mz - group.position.z) : AHEAD
    if (isAwake && Number.isFinite(way)) state.turn += Math.atan2(Math.sin(way - AHEAD - state.turn), Math.cos(way - AHEAD - state.turn)) * Math.min(1, dt * 7)
    group.position.set(mx, walk(mx, mz, 50) - 0.03 + (isCalm ? 0 : 0.26 * Math.abs(Math.sin(hops * Math.PI))), mz)
    group.rotation.y = AHEAD + state.turn
    puppet.show(Math.hypot(player.x - mx, player.z - mz))
    // It looks straight on while somebody watches it, and to the street after the hop.
    const { t } = snow
    poseSnowman(puppet, { clock: isAwake ? seconds : 0, turn: t < 3 ? 0.8 * Math.sin(t * 2.1) : 0, lift: snow.isMoving ? 0.12 : 0 })

    const others = now.filter(({ isSnow }) => !isSnow)
    figures.forEach((p, k) => {
      const one = others[k]
      const [x, z] = spotOf(one)
      const moved = Math.min(0.3, Math.hypot(x - p.x, z - p.z))
      const goes = one.isMoving && moved > 1e-3
      const goal = goes ? Math.atan2(x - p.x, z - p.z)
        : one.looks === 'snowman' ? Math.atan2(mx - x, mz - z)
          : one.looks === 'away' ? STREET + 0.5
            : !snow.from && snow.isMoving ? Math.atan2(mx - x, mz - z)
              : one.looks === 'street' ? (t < 2.4 ? STREET - 0.5 : STREET + 0.4) : AHEAD
      // The one behind the snowman jumps when it sees the empty place.
      const jumps = one.isBehind && t > HOPS[1] && t < HOPS[1] + 0.45 && !isCalm ? 0.24 * Math.sin(((t - HOPS[1]) / 0.45) * Math.PI) : 0
      Object.assign(p, { x, z, y: walk(x, z, 50), lift: jumps, speed: 0 })
      face(p, goal, isAwake ? dt : 1)
      act(p, goes ? 'walk' : one.looks === 'street' && t > 2.4 && one.from === 0 ? 'talk' : one.looks === 'snowman' ? 'talk' : (k + one.from) % 2 ? 'fidget' : 'idle', step, moved)
    })
  },
}
