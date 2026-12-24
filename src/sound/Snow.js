import { rng } from '../random.js'
import { Channel } from './Channel.js'
import { hear } from './ear.js'

/** The size of the sound of a snowball and how far it is heard, in metres. */
const [NEAR, REACH] = [1.4, 30]
const LOUDNESS = 0.5
const LENGTH = 0.26

/** A ball of soft snow that breaks: a dull push, and grains that crunch after it. */
export function snowSamples(rate, seed) {
  const random = rng(seed)
  const out = new Float32Array(Math.round(rate * LENGTH))
  let [low, lower, grain] = [0, 0, 0]
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const noise = random() * 2 - 1
    low += (noise - low) * 0.09
    lower += (low - lower) * 0.09
    // Some single grains break each millisecond.
    if (random() < 130 / rate) grain = random.range(0.3, 1)
    grain *= Math.exp(-420 / rate)
    out[i] = (lower * 3.2 * Math.exp(-t * 34) + low * grain * 1.5 * Math.exp(-t * 13)) * Math.min(1, t * 700) * Math.min(1, (LENGTH - t) * 40)
  }
  return out
}

/** Snowballs that break at their places. */
export class Snow {
  #turn = 0

  constructor({ context, world }) {
    this.context = context
    this.place = new Channel(context, world)
    this.buffers = [1, 2, 3].map((seed) => {
      const samples = snowSamples(context.sampleRate, seed)
      const buffer = context.createBuffer(1, samples.length, context.sampleRate)
      buffer.copyToChannel(samples, 0)
      return buffer
    })
  }

  /** `snow` lists the places { x, y, z } where balls have broken since the last update. */
  update({ ear, snow = [] }) {
    for (const at of snow) {
      const { gain, pan, cutoff } = hear(ear, { ...at, near: NEAR, reach: REACH })
      if (gain < 0.004) continue
      this.place.set({ gain: gain * LOUDNESS, pan, cutoff }, 0.01)
      const source = new AudioBufferSourceNode(this.context, { buffer: this.buffers[this.#turn++ % 3] })
      source.connect(this.place.input)
      source.start()
    }
  }
}
