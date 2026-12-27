import { Channel, approach, startLoop } from '../../sound/Channel.js'
import { hear } from '../../sound/ear.js'

/** The size of the toy and how far it is heard, in metres. */
const [NEAR, REACH] = [1.6, 14]
const LOUD = 0.11
/** The usual speed of the tractor in m/s, see src/tractor/Round.js. */
const PACE = 1.25

/** How the toy sounds for the player: { gain, pan, cutoff, rate }. Without a tractor and while it waits it is silent, and its spring runs slower at the start and before a stop. */
export function toyHeard(ear, tractor) {
  const share = Math.min(1, (tractor?.speed ?? 0) / PACE)
  if (share < 0.02) return { gain: 0, rate: 0.6 }
  const { gain, pan, cutoff } = hear(ear, { ...tractor, near: NEAR, reach: REACH })
  return { gain: gain * LOUD * share ** 0.7, pan, cutoff, rate: 0.6 + 0.4 * share }
}

/** The tractor of the globe is a wind-up toy, so it ticks and rattles where the city has an engine. */
export class ToyTractor {
  constructor({ context, sounds, world }) {
    this.context = context
    this.channel = new Channel(context, world)
    this.spring = startLoop(context, sounds.get('clockwork'), this.channel.input)
  }

  update({ ear, vehicles, isStill }) {
    // The tractor keeps its last speed when the town around the player freezes.
    const tractor = vehicles.find(({ kind, x, z }) => kind === 'tractor' && !isStill?.(x, z) && !isStill?.(ear.x, ear.z))
    const { rate, ...way } = toyHeard(ear, tractor)
    approach(this.context, this.spring.playbackRate, rate, 0.2)
    this.channel.set(way, 0.2)
  }
}
