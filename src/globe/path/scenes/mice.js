import { rng } from '../../../random.js'
import { Performance } from '../../../scenes/music/Performance.js'
import { MICE } from '../../festive/streets.js'
import { Shine } from '../../places/Shine.js'
import { POLKA } from '../../sound/pieces.js'
import { act, face } from '../figures.js'
import { Mice } from '../toys/Mice.js'

const { wall: [wx, wz], out: [ox, oz], shelf } = MICE
/** With this size each mouse is 0.7 m high, and the shelf is as wide as the pair of windows. */
const SIZE = 1.3
const from = (out, along) => [wx + ox * out + oz * along, wz + oz * out - ox * along]
const [X, Z] = from(0.22 * SIZE, 0)
/** Seconds of quiet between two pieces, when the mice bow and the listeners cheer. */
const PAUSE = 5
/** Closer than this, in metres, the mice look at the player. */
const NEAR = 9
/** The front row has the children, and nobody stands in the line from the way to the middle of the shelf. */
const LISTENERS = [
  { ids: ['c2'], child: true, at: from(2.3, 0.75) }, { ids: ['c6'], child: true, at: from(2.5, -0.7) },
  { ids: ['w2'], at: from(3, -2.15) }, { ids: ['m11'], at: from(2.7, 2.3) },
]

/** How deep the mice bow, from 0 to 1, some seconds after the end of the piece, or null while they play. */
export const bowAt = (quiet) => (quiet === null ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, (quiet - 0.7) / 2.4))) ** 0.7)

/** Four mice give a concert on a shelf below a window of the museum, and the people before them dance. */
export const mice = {
  at: from(1, 0),
  sight: 75,
  cast: LISTENERS.map((one) => ({ ...one, to: [X, Z] })),
  prepare(world) {
    const group = new Mice(world, { size: SIZE })
    const lamp = new Shine([1, 0.6, 0.26], 2.6)
    world.scene.add(lamp.mesh)
    const music = Object.assign(new Performance(POLKA, { near: 6, reach: 45, loudness: 0.5 }, { random: rng(43), first: [0.1, 0.1], pause: [PAUSE, PAUSE] }), { x: X, y: shelf + 0.4, z: Z })
    const concerts = []
    const state = { quiet: null }
    const rest = () => {
      concerts.length = 0
      state.quiet = null
      group.hide()
      lamp.mesh.visible = false
    }
    rest()
    return { ready: group.ready, group, lamp, music, concerts, state, floor: world.terrain.ground(...from(1.5, 0)), rest }
  },
  play({ figures, seconds, isAwake, dt, player, wake, group, lamp, music, concerts, state, floor }) {
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = isAwake ? dt : 1e-4
    if (isAwake && !concerts.length) concerts.push(Object.assign(music, { at: null, left: 0.1 }))
    if (!isAwake) concerts.length = 0
    else {
      const wasPlaying = music.at !== null
      music.update(dt)
      const isQuiet = music.at === null
      if (isQuiet && wasPlaying) {
        state.quiet = 0
        const [x, z] = LISTENERS[0].at
        wake.tell('sound', { name: 'giggle', x, y: floor + 1, z, gain: 0.8, rate: 1.1 })
      } else if (isQuiet && state.quiet !== null) state.quiet += dt
      else if (!isQuiet) state.quiet = null
    }
    const beats = music.at === null || !isAwake ? null : music.at / POLKA.beat
    const far = Math.hypot(player.x - X, player.z - Z)
    group.update(step, { x: X, y: shelf, z: Z, heading: Math.atan2(ox, oz), beats, bow: bowAt(state.quiet), to: far < NEAR ? player : null, far })
    lamp.put({ x: X, y: shelf + 0.45, z: Z }, floor, isAwake ? 0.5 : 0)

    figures.forEach((p, k) => {
      const cheers = state.quiet !== null && state.quiet > 0.3 && state.quiet < 3.6
      face(p, Math.atan2(X - p.x, Z - p.z), isAwake ? dt : 1)
      // The children jump on each beat, and the grown ones move from side to side.
      const isChild = k < 2
      const jumps = cheers ? (isChild ? 0.2 : 0.07) * Math.abs(Math.sin(state.quiet * 7 + k)) : beats !== null && isChild ? 0.11 * Math.abs(Math.sin((beats + k * 0.5) * Math.PI)) : 0
      p.lift = isCalm ? 0 : jumps
      p.roll = isCalm || beats === null ? 0 : (isChild ? 0.05 : 0.08) * Math.sin((beats * Math.PI) / 2 + k)
      act(p, cheers ? 'pose-wave' : 'idle', step)
    })
  },
}
