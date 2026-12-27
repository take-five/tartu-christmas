import { Performance } from '../music/Performance.js'

/** The bell of the church does not ring in the first seconds of a song. */
const QUIET = 25
const SOUND = { near: 9, reach: 85, loudness: 0.42 }
const SINGS = ['pose-sing', 'pose-sing', 'pose-singUp']
/** The choir gets ready this many seconds before a song. After it the conductor looks at the people on the square. */
const READY = 3
/** Mouths open and close within about this many seconds. */
const LIPS = 0.09

/** A choir sings a carol, rests, and sings again. The first member conducts. `mouth` of a singer is for wear/folder.js, from 0 to 1. */
export class ChoirStory {
  offers = []
  #isReady = false

  constructor(group, { quiet = () => Infinity } = {}) {
    const [conductor, ...singers] = group.members
    Object.assign(this, { group, conductor, singers })
    const { random } = group
    this.mayStart = () => group.s < group.length && quiet() > QUIET
    this.concert = Object.assign(new Performance(group.piece, SOUND, { random, first: [6, 12], pause: [40, 70], mayStart: this.mayStart }), { x: 0, y: 0, z: 0 })
    for (const axis of ['x', 'y', 'z']) this.concert[axis] = singers.reduce((sum, p) => sum + p[axis], 0) / singers.length + (axis === 'y' ? 1.6 : 0)
    this.toChoir = conductor.facing
    for (const p of singers) Object.assign(p, { mouth: 0, voice: random.range(0.7, 1) })
    this.#rest()
  }

  /** The scene stays until the end of the song. */
  get isBusy() {
    return this.concert.at !== null
  }

  update(dt) {
    const { concert, conductor, singers } = this
    concert.update(dt)
    const isReady = this.isBusy || (concert.left < READY && this.mayStart())
    if (isReady !== this.#isReady) {
      this.#isReady = isReady
      if (isReady) this.#prepare()
      else this.#rest()
    }
    for (const p of singers) {
      if (p.waits !== null && (p.waits -= dt) < 0) Object.assign(p, { waits: null, poses: SINGS, pose: this.group.random.pick(SINGS) })
      p.mouth = this.isBusy ? p.mouth + (Math.min(1, concert.loud * p.voice * 1.3) - p.mouth) * Math.min(1, dt / LIPS) : 0
    }
    if (!this.isBusy) return
    conductor.pose = 'pose-conduct'
    const { note } = concert
    const { motion, character: { clips } } = conductor
    if (motion.clip === 'pose-conduct') motion.time = (note && note.share < 1 ? note.share : 0) * clips['pose-conduct'].duration
  }

  /** The conductor turns round, and each singer opens the folder at a moment of their own. So they also move at different times later. */
  #prepare() {
    this.conductor.facing = this.toChoir
    for (const p of this.singers) p.waits = this.group.random.range(0, READY - 0.6)
  }

  #rest() {
    Object.assign(this.conductor, { pose: 'idle_a', facing: this.group.spot.heading })
    for (const p of this.singers) Object.assign(p, { waits: null, poses: null, pose: 'pose-singRest' })
  }

  end() {
    this.concert.at = null
  }
}
