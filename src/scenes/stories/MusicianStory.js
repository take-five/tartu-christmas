import { Performance } from '../music/Performance.js'

/** The open case, metres to the right and forward of the musician. */
export const CASE = [-0.1, 1.05]
/** The player gets the offer inside this distance of the case, in metres. */
const REACH = 3
/** Seconds that a coin falls, that the musician waits before the nod, and that the nod and the rest after it take. */
const [FALLS, WAITS, NODS, RESTS] = [0.7, 0.2, 0.75, 1.6]
/** The hand of the player is this far below the eyes, and a coin flies up a little before it falls. In metres. */
const [HAND, ARC] = [0.45, 0.35]
/** The bow moves this many metres in a second of a long note, as a share of the whole stroke. Short notes need a little more. */
const [SPEED, LEAST] = [0.85, 0.1]
const SOUND = { near: 5, reach: 70, loudness: 0.4 }

/** The place of the bow, from 0 at the hand to 1 at the tip. Each note goes the other way, around the middle of the bow. */
const bowAt = ({ index, share, gap }) => {
  const length = Math.min(1, LEAST + gap * SPEED)
  return 0.5 + (index % 2 ? 1 : -1) * (share - 0.5) * length
}

/** A violinist plays in the street, and nods when the player drops a coin into the case. `coin` and `coins` of the person are for wear/violin.js. */
export class MusicianStory {
  /** 'plays', 'falls', 'waits', 'nods' or 'rests'. */
  #state = 'plays'
  #left = 0
  #from = null
  #bow = 0.5

  constructor(group, { walker } = {}) {
    Object.assign(this, { group, walker, musician: group.members[0] })
    const { musician, case: open } = this
    const mayStart = () => group.s < group.length
    this.concert = Object.assign(new Performance(group.piece, SOUND, { random: group.random, first: [2, 5], pause: [12, 25], mayStart }), { x: musician.x, y: musician.y + 1.5, z: musician.z })
    Object.assign(musician, { coin: null, coins: 0, case: { ...open, heading: group.spot.heading } })
  }

  get case() {
    const { x, z } = this.group.place(CASE)
    return { x, y: this.group.walk(x, z, 1e3), z }
  }

  /** The scene stays until the end of the piece. */
  get isBusy() {
    return this.concert.at !== null
  }

  /** The player walks around the case. */
  get things() {
    const { x, y, z } = this.musician.case
    return [{ x, z, r: 0.3, y0: y - 1, y1: y + 2 }]
  }

  get offers() {
    const { walker, musician } = this
    if (this.#state !== 'plays' || !walker) return []
    const ahead = (walker.x - musician.x) * Math.sin(musician.facing) + (walker.z - musician.z) * Math.cos(musician.facing)
    if (ahead < 0.3) return []
    return [{ x: musician.case.x, z: musician.case.z, reach: REACH, text: 'drop a coin into the violin case', act: () => this.#drop() }]
  }

  #drop() {
    if (this.#state !== 'plays') return
    const { x, y, z } = this.walker
    this.#from = { x, y: y - HAND, z }
    this.musician.coin = { ...this.#from, turn: 0 }
    this.#enter('falls', FALLS)
  }

  #enter(state, seconds = 0) {
    this.#state = state
    this.#left = seconds
  }

  update(dt) {
    this.concert.update(dt)
    this.#left -= dt
    if (this.#state === 'falls') this.#fall()
    else if (this.#left < 0) {
      if (this.#state === 'waits') this.#enter('nods', NODS)
      else if (this.#state === 'nods') this.#enter('rests', RESTS)
      else if (this.#state === 'rests') this.#enter('plays')
    }
    this.#pose()
  }

  #fall() {
    const { musician } = this
    if (this.#left <= 0) {
      Object.assign(musician, { coin: null, coins: musician.coins + 1 })
      this.#enter('waits', WAITS)
      return
    }
    const t = 1 - this.#left / FALLS
    const [from, to] = [this.#from, musician.case]
    const at = (key) => from[key] + (to[key] - from[key]) * t
    // The coin leaves the hand upwards and falls faster and faster.
    musician.coin = { x: at('x'), y: from.y + (to.y + 0.06 - from.y) * t * t + ARC * t * (1 - t), z: at('z'), turn: t * 14 }
  }

  #pose() {
    const { musician, concert } = this
    const isNod = this.#state === 'nods'
    if (concert.at === null) {
      musician.pose = isNod ? 'pose-violinRestNod' : 'pose-violinRest'
      return
    }
    musician.pose = isNod ? 'pose-violinNod' : 'pose-violin'
    const { note } = concert
    if (note) this.#bow = bowAt(note)
    const { motion, character: { clips } } = musician
    const time = (this.#bow / 2) * clips['pose-violin'].duration
    if (/violin(Nod)?$/.test(motion.clip)) motion.time = time
    if (/violin(Nod)?$/.test(motion.from)) motion.fromTime = time
  }

  end() {
    this.concert.at = null
    this.musician.coin = null
  }
}
