import { rng } from '../random.js'
import { Channel, approach, startLoop } from './Channel.js'
import { hear } from './ear.js'

/** The size of the sound and how far it is heard, in metres. */
const [NEAR, REACH] = [2.5, 80]
/** Hooves and wheels on stone and on snow: the loudness, and the highest tone in Hz. */
const FLOOR = { paving: { hoof: 0.55, wheels: 0.2, tone: 6500 }, snow: { hoof: 0.24, wheels: 0.05, tone: 900 }, wood: { hoof: 0.5, wheels: 0.16, tone: 2200 } }
/** The speed with the full loudness of the wheels, in m/s. */
const WALK = 1.8
const BELLS = 0.1
/** Steps are heard this long after they happen, so that they keep their rhythm between two updates, in seconds. */
const LATE = 0.12

/** One iron shoe on a stone: a short click, and two hollow tones of the hoof. */
export function hoofSamples(rate, seed) {
  const random = rng(seed)
  const pitch = random.range(0.9, 1.12)
  const out = new Float32Array(Math.round(rate * 0.16))
  let low = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    low += (random() * 2 - 1 - low) * 0.45
    const click = low * Math.exp(-t * 260) * 0.7
    const hollow = Math.sin(2 * Math.PI * 640 * pitch * t) * Math.exp(-t * 62) * 0.42 + Math.sin(2 * Math.PI * 1130 * pitch * t) * Math.exp(-t * 95) * 0.26
    out[i] = (click + hollow) * Math.min(1, t * 1800) * Math.min(1, (0.16 - t) * 100)
  }
  return out
}

/** Five small bells that shake with one step. Their tones do not belong to one chord, as on a real harness. */
export function bellSamples(rate, seed) {
  const random = rng(seed)
  const out = new Float32Array(Math.round(rate * 0.7))
  for (let b = 0; b < 7; b++) {
    const [at, tone, loud] = [random.range(0, 0.16), random.range(2300, 4300), random.range(0.05, 0.16)]
    for (let i = Math.round(at * rate); i < out.length; i++) {
      const t = i / rate - at
      out[i] += loud * Math.min(1, t * 2500) * (Math.sin(2 * Math.PI * tone * t) * Math.exp(-t * 11) + 0.45 * Math.sin(2 * Math.PI * tone * 2.42 * t) * Math.exp(-t * 19))
    }
  }
  for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, (0.7 - i / rate) * 20)
  return out
}

/** How the carriage sounds for the player: { gain, pan, cutoff, wheels, hoof }. `carriage` is { x, y, z, v, floor }. */
export function carriageHeard(ear, { x, y, z, v, floor }) {
  const { gain, pan, cutoff } = hear(ear, { x, y, z, near: NEAR, reach: REACH })
  const { hoof, wheels, tone } = FLOOR[floor]
  return { gain, pan, cutoff, hoof, tone, wheels: wheels * Math.min(1, v / WALK) ** 1.2 }
}

/** The horse and the carriage: hooves, wheels and small bells at their place. */
export class Carriage {
  #turn = 0

  constructor({ context, sounds, world }) {
    this.context = context
    this.place = new Channel(context, world)
    const buffer = (samples) => {
      const made = context.createBuffer(1, samples.length, context.sampleRate)
      made.copyToChannel(samples, 0)
      return made
    }
    this.hooves = [1, 2, 3, 4].map((seed) => buffer(hoofSamples(context.sampleRate, seed)))
    this.bells = [5, 6, 7].map((seed) => buffer(bellSamples(context.sampleRate, seed)))
    this.floor = new BiquadFilterNode(context, { type: 'lowpass', frequency: 5000 })
    this.floor.connect(this.place.input)
    // Wheels are the noise of the wind, deeper and with a slow rattle from the stones.
    this.rumble = new BiquadFilterNode(context, { type: 'bandpass', frequency: 260, Q: 0.6 })
    this.wheels = new GainNode(context, { gain: 0 })
    const rattle = new GainNode(context, { gain: 0.7 })
    const shake = new OscillatorNode(context, { type: 'triangle', frequency: 7.3 })
    shake.connect(new GainNode(context, { gain: 0.3 })).connect(rattle.gain)
    shake.start()
    startLoop(context, sounds.get('noise'), this.rumble, 0.62)
    this.rumble.connect(rattle).connect(this.wheels).connect(this.place.input)
  }

  /** `carriage` is { x, y, z, v, floor, steps }, or null when it is far away. `steps` are the seconds since each hoof met the ground. */
  update({ ear, carriage }) {
    if (!carriage) return this.place.set({ gain: 0 })
    const heard = carriageHeard(ear, carriage)
    this.place.set(heard)
    approach(this.context, this.wheels.gain, heard.wheels * 4, 0.2)
    approach(this.context, this.floor.frequency, heard.tone, 0.1)
    if (heard.gain < 0.002) return
    for (const ago of carriage.steps) {
      const when = this.context.currentTime + Math.max(0, LATE - ago)
      const turn = this.#turn++
      this.#play(this.hooves[turn % 4], this.floor, heard.hoof * (turn % 2 ? 1 : 0.8), when)
      if (turn % 2) this.#play(this.bells[(turn >> 1) % 3], this.place.input, BELLS * (turn % 4 === 1 ? 1 : 0.6), when + 0.03)
    }
  }

  #play(buffer, output, gain, when) {
    const source = new AudioBufferSourceNode(this.context, { buffer })
    source.connect(new GainNode(this.context, { gain })).connect(output)
    source.start(when)
  }
}
