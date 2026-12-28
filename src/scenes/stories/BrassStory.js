import { momentOf } from '../../people/brassGestures.js'
import { Performance } from '../music/Performance.js'

/** The bell of the church does not ring in the first seconds of a song. */
const QUIET = 25
/** Brass has more high tones than voices. The loudest second beside the steps is as loud as the choir was that stood here before. */
const SOUND = { near: 9, reach: 85, loudness: 0.3 }
/** The players get ready this many seconds before a song. */
const READY = 2.2
/** Before a note the instrument comes up this early, and the slide moves this early, in seconds. */
const [EARLY, SLIDES] = [0.4, 0.12]
/** Quieter than this nobody plays. */
const SILENT = 0.06
/** How fast instruments go up and down, how fast slides move, and how fast the force of a note changes, for each second. */
const [LIFT, SHIFT, FORCE] = [7, 16, 5]
/** A slide moves only at the lips, and an instrument goes down only with a closed slide. */
const [CLOSED, UP] = [0.04, 0.97]
/** The slide of a trombone needs room before its player, in metres. */
const [ROOM, WIDE] = [0.75, 0.25]

const near = (now, goal, rate, dt) => now + (goal - now) * (1 - Math.exp(-rate * dt))

/**
 * Four people play a carol, rest, and play again. Members have `plays`: 'trumpet' or 'trombone'. `raised` and `force` of a person are for wear/brass.js, and `slide` is the place of
 * the slide from 0 to 1. The slides follow the notes of the recording, see tools/sound/pieces.py.
 */
export class BrassStory {
  offers = []
  #isReady = false

  constructor(group, { quiet = () => Infinity } = {}) {
    const { members, random } = group
    Object.assign(this, { group, players: members })
    this.mayStart = () => group.s < group.length && quiet() > QUIET
    this.concert = Object.assign(new Performance(group.piece, SOUND, { random, first: [6, 12], pause: [40, 70], mayStart: this.mayStart }), { x: 0, y: 0, z: 0 })
    for (const axis of ['x', 'y', 'z']) this.concert[axis] = members.reduce((sum, p) => sum + p[axis], 0) / members.length + (axis === 'y' ? 1.6 : 0)
    const trombones = members.filter(({ plays }) => plays === 'trombone')
    for (const p of members) Object.assign(p, { raised: 0, force: 0, slide: 0, waits: null, row: trombones.indexOf(p) })
    this.things = trombones.map(({ x, y, z, facing }) => ({ x: x + Math.sin(facing) * ROOM, z: z + Math.cos(facing) * ROOM, r: WIDE, y0: y - 1, y1: y + 2 }))
    for (const p of members) p.pose = `pose-${p.plays}Rest`
  }

  /** The scene stays until the end of the song. */
  get isBusy() {
    return this.concert.at !== null
  }

  /** True when a note sounds now or in a moment. */
  get #sounds() {
    const { at, digits, step } = this.concert
    if (at === null) return false
    const [from, to] = [at, at + EARLY].map((t) => Math.floor(t / step))
    return [...digits.slice(from, to + 1)].some((digit) => digit / 9 > SILENT)
  }

  /** The slide of a trombone for the note that comes next, from 0 to 1. */
  #slideOf(row) {
    const { at, notes, slides } = this.concert
    const index = notes.findLastIndex((t) => t <= at + SLIDES)
    return (Number(slides[row][Math.max(0, index)]) - 1) / 6
  }

  update(dt) {
    const { concert, players } = this
    concert.update(dt)
    const isReady = this.isBusy || (concert.left < READY && this.mayStart())
    if (isReady !== this.#isReady) {
      this.#isReady = isReady
      // Each player moves at a moment of their own.
      for (const p of players) p.waits = this.group.random.range(0, READY - 1.2)
    }
    const sounds = this.#sounds
    for (const p of players) this.#play(p, sounds, dt)
  }

  #play(p, sounds, dt) {
    const { concert } = this
    if (p.waits !== null && (p.waits -= dt) < 0) Object.assign(p, { waits: null, pose: this.#isReady ? `pose-${p.plays}` : `pose-${p.plays}Rest` })
    const isTrombone = p.row >= 0
    if (isTrombone) p.slide = near(p.slide, sounds && p.raised > UP ? this.#slideOf(p.row) : 0, SHIFT, dt)
    if (sounds || p.slide < CLOSED) p.raised = near(p.raised, sounds ? 1 : 0, LIFT, dt)
    p.force = near(p.force, isTrombone || !sounds ? 0 : concert.loud * p.raised, FORCE, dt)
    const { motion, character: { clips } } = p
    const clip = `pose-${p.plays}`
    const time = momentOf(p.plays, p.raised > UP ? 1 : p.raised, isTrombone ? p.slide : p.force) * (clips[clip]?.duration ?? 0)
    if (motion.clip === clip) motion.time = time
    if (motion.from === clip) motion.fromTime = time
  }

  end() {
    this.concert.at = null
  }
}
