import { Channel, startLoop } from './Channel.js'
import { hear } from './ear.js'

/** The size of the sound of a sled and how far it is heard, in metres. */
const [NEAR, REACH] = [1.6, 45]
const VOICES = 2
/** The speed with the full loudness, in m/s. */
const QUICK = 6
const LOUDNESS = 0.3

/** The loudest sleds for the player, with { key, gain, pan, cutoff }. A quick sled is louder and has a higher tone. */
export function sledsHeard(ear, sleds) {
  return sleds
    .map(({ order, x, y, z, v }) => {
      const { gain, pan, cutoff } = hear(ear, { x, y, z, near: NEAR, reach: REACH })
      const force = Math.min(1, v / QUICK)
      return { key: order, gain: gain * force ** 1.3 * LOUDNESS, pan, cutoff: Math.min(cutoff, 900 + 3400 * force) }
    })
    .filter(({ gain }) => gain > 0.001)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, VOICES)
}

/** Sleds that glide on snow. It is the noise of the wind with another tone. */
export class Sleds {
  constructor({ context, sounds, world }) {
    this.voices = Array.from({ length: VOICES }, (_, i) => {
      const channel = new Channel(context, world)
      startLoop(context, sounds.get('noise'), channel.input, 0.31 + i * 0.4)
      return { channel, key: null }
    })
  }

  update({ ear, sleds = [] }) {
    const heard = sledsHeard(ear, sleds)
    for (const voice of this.voices) {
      // A voice stays with its sled until the sled stops.
      const sled = heard.find(({ key }) => key === voice.key) ?? heard.find(({ key }) => !this.voices.some((other) => other.key === key))
      voice.key = sled?.key ?? null
      voice.channel.set(sled ?? { gain: 0 }, 0.12)
    }
  }
}
