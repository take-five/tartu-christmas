import { HAND, RELEASE } from '../../../people/moves/snowballs.js'
import { OWL } from '../../wake/districts.js'
import { DESK_HIGH } from '../../festive/stands.js'
import { Snowballs } from '../Snowballs.js'
import { act, face, goTo } from '../figures.js'

/** The way out of the main building begins here, [x, z]. The two teams stand on the pavement and on the street. */
const DOOR = [-122.4, -104]
const TEAMS = [[[-121.6, -98.2], [-119.4, -97.3], [-117.6, -98.4]], [[-121.4, -105.6], [-119.2, -106.4], [-117, -105.2]]]
const [RUN, TALL] = [3.1, 1.45]
const headingTo = (p, q) => Math.atan2(q.x - p.x, q.z - p.z)

/** One pupil: runs to the place, and then takes snow, throws, ducks and laughs in turns. */
function fight(child, others, { seconds, dt, walk, balls }) {
  child.state ??= { act: 'runs', left: 0, holds: false, turn: child.slot }
  const { state, character: { clips } } = child
  if (seconds < child.late) return act(child, 'idle', dt)
  if (state.act === 'runs') {
    if (!goTo(child, child.spot, RUN, dt, walk)) return
    // The first ball flies soon after the wave.
    Object.assign(state, { act: 'scoop', left: clips.scoop.duration * 0.9 })
  }
  const target = others[state.turn % others.length]
  face(child, headingTo(child, target), dt)
  Object.assign(child, { speed: 0 })
  state.left -= dt
  act(child, state.act, dt)
  if (state.act === 'throw' && state.holds && child.motion.clip === 'throw' && child.motion.time / clips.throw.duration > RELEASE) {
    state.holds = false
    const [right, up, ahead] = HAND.map((v) => (v * child.scale * child.character.height) / TALL)
    const [sin, cos] = [Math.sin(child.heading), Math.cos(child.heading)]
    const from = { x: child.x + ahead * sin - right * cos, y: child.y + up, z: child.z + ahead * cos + right * sin }
    const aside = 0.5 * Math.sin(state.turn * 2.1)
    const to = { x: target.x + cos * aside, y: target.y + 0.75, z: target.z - sin * aside }
    balls.throw(from, to, (x, z) => walk(x, z, child.y + 0.5), (p) => Math.hypot(p.x - target.x, p.z - target.z) < 0.26 && p.y < target.y + 1.2)
  }
  if (state.left > 0) return
  state.turn++
  const next = { scoop: 'throw', throw: state.turn % 3 ? 'duck' : 'talk', duck: 'scoop', talk: 'scoop' }[state.act]
  Object.assign(state, { act: next, left: (clips[next]?.duration ?? 1.6) - 0.2, holds: next === 'throw' })
}

const pupils = TEAMS.flatMap((spots, team) => spots.map((spot, k) => ({
  ids: [['c1', 'c2', 'c7'], ['c6', 'c4', 'c3']][team].slice(k, k + 1), child: true, team, spot, slot: k, late: 0.5 + 0.35 * (2 - k) + 0.2 * team,
  // The team that runs to the far side stands in front, and the first of each row runs first, so that nobody has to pass another one.
  at: [DOOR[0] - 0.2 + 0.75 * (k % 2), DOOR[1] - 2.4 + ((1 - team) * 3 + k) * 0.85], to: OWL,
})))
/** Grown students who watch and cheer at both ends of the pavement. */
const watchers = [['m10', [-122.6, -100.6]], ['w11', [-115.7, -103.2]], ['m4', [-116.1, -101.6]]].map(([id, at]) => ({ ids: [id], at, to: [-119.4, -102], does: 'talk' }))

/** The owl professor gives a lecture in front of the university, and the pupils run out and throw snowballs. */
export const students = {
  at: OWL,
  sight: 75,
  cast: [{ ids: ['m2'], at: OWL, high: DESK_HIGH, to: [-117, -87], does: 'talk' }, ...watchers, ...pupils],
  prepare: ({ scene, materials }) => {
    const balls = new Snowballs(materials.paint)
    scene.add(balls.mesh)
    return { balls, rest: () => balls.flights.length && balls.rest() }
  },
  play({ figures: [owl, ...others], isAwake, balls, wake, ...now }) {
    if (!isAwake) return
    // It looks at the player who comes near, and at its pupils at other times.
    const { player, dt } = now
    const isNear = Math.hypot(player.x - owl.x, player.z - owl.z) < 9 && now.seconds % 14 < 9
    face(owl, isNear ? headingTo(owl, player) : headingTo(owl, { x: -119.4, z: -101 }), dt)
    act(owl, 'talk', dt)
    const fighters = others.filter(({ spot }) => spot)
    for (const figure of others) figure.spot ? fight(figure, fighters.filter(({ team }) => team !== figure.team), { ...now, balls }) : act(figure, figure.does, dt)
    for (const at of balls.update(dt)) wake.tell('sound', { name: 'puff', ...at, gain: 0.5 })
  },
}
