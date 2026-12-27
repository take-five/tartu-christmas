import { windOf } from '../../sound/Air.js'
import { Channel, startLoop } from '../../sound/Channel.js'

/** The loudness of the air for a walk where the town sleeps, and everywhere else. The wind of a flight is loud already. */
const LOUD = { asleep: 1.5, awake: 0.6 }

/** The air in the ball: a soft wind that the glass keeps inside. There is no city around it, so nobody hears roads or water. */
export class GlobeAir {
  constructor({ context, sounds, world }) {
    this.sides = [0, 0.43].map((share) => {
      const channel = new Channel(context, world)
      startLoop(context, sounds.get('coldAir'), channel.input, share)
      return channel
    })
  }

  update({ t, ear, walker, isStill }) {
    const height = walker.free ? ear.y - walker.floor : 0
    const speed = walker.free ? Math.hypot(walker.speed.x, walker.speed.z) : 0
    const loud = !walker.free && isStill?.(ear.x, ear.z) ? LOUD.asleep : LOUD.awake
    this.sides.forEach((side, i) => {
      const { gain, cutoff } = windOf(t * 0.7 + i * 1.7, height, speed)
      side.set({ gain: gain * loud, cutoff: cutoff * 2.4, pan: i ? 0.7 : -0.7 }, 0.5)
    })
  }
}
