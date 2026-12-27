import { Channel, playOne } from './Channel.js'
import { strikesBetween } from './bellTimes.js'
import { hear } from './ear.js'

/** The bell of Jaani kirik, in the tower above the west door. */
const TOWER = { x: -163, z: -284.8, y: 28, near: 45, reach: 900 }
const LOUDNESS = 0.5
/** Strikes that are older than this are over, for example when somebody turns the sound on again. In seconds. */
const OLD = 1

export class Bell {
  /** The seconds since the start of the visit at the last update. */
  time = null

  constructor({ context, sounds, world }) {
    Object.assign(this, { context, sound: sounds.get('bell') })
    this.channel = new Channel(context, world)
  }

  update({ ear, time, isStill }) {
    const { gain, pan, cutoff } = hear(ear, TOWER)
    this.channel.set({ gain: gain * LOUDNESS, pan, cutoff: Math.max(900, cutoff) }, 0.3)
    const strikes = strikesBetween(Math.max(this.time ?? time, time - OLD), time)
    this.time = time
    if (gain && !isStill?.(TOWER.x, TOWER.z)) for (const _ of strikes) playOne(this.context, this.sound, 0, this.channel.input)
  }
}
