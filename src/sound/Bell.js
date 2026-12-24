import { Channel, playOne } from './Channel.js'
import { hear } from './ear.js'

/** The bell of Jaani kirik, in the tower above the west door. */
const TOWER = { x: -163, z: -284.8, y: 28, near: 45, reach: 900 }
/** Seconds until the first strike, and from one ringing to the next. */
const [FIRST, EVERY] = [35, 240]
/** Strikes of one ringing, and the seconds between them. */
const [STRIKES, APART] = [7, 3.4]
const LOUDNESS = 0.5

/** The numbers of strikes that begin after `from` and not after `to`, in seconds since the start. */
export function strikesBetween(from, to) {
  const found = []
  for (let ringing = Math.max(0, Math.floor((from - FIRST) / EVERY)); FIRST + ringing * EVERY <= to; ringing++) {
    for (let k = 0; k < STRIKES; k++) {
      const at = FIRST + ringing * EVERY + k * APART
      if (at > from && at <= to) found.push(at)
    }
  }
  return found
}

/** Seconds from a moment to the next ringing, or 0 while the bell rings. */
export function quietFor(time) {
  const since = (((time - FIRST) % EVERY) + EVERY) % EVERY
  if (time >= FIRST && since < STRIKES * APART) return 0
  return time < FIRST ? FIRST - time : EVERY - since
}

export class Bell {
  time = 0

  constructor({ context, sounds, world }) {
    Object.assign(this, { context, sound: sounds.get('bell') })
    this.channel = new Channel(context, world)
  }

  update({ ear, dt }) {
    const { gain, pan, cutoff } = hear(ear, TOWER)
    this.channel.set({ gain: gain * LOUDNESS, pan, cutoff: Math.max(900, cutoff) }, 0.3)
    const strikes = strikesBetween(this.time, this.time + dt)
    this.time += dt
    if (gain) for (const _ of strikes) playOne(this.context, this.sound, 0, this.channel.input)
  }
}
