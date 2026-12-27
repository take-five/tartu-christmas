import { rng } from '../random.js'
import { Channel, another, approach, playOne, startLoop } from './Channel.js'
import { hear } from './ear.js'
import { decode, fetchSound, unpack } from './pack.js'

/** The size of the sound and how far it is heard, in metres. */
const [NEAR, REACH] = [2.5, 80]
/** The hooves are loaded this many metres before the player can hear them. */
const LOAD = 40
/** The loudness of the wheels, and the recordings of a step with their loudness and speed. In snow a hoof makes a low thud, and the snow is pressed. */
const FLOOR = {
  paving: { wheels: 0.2, step: { stone: { gain: 0.6, rate: 1 } } },
  snow: { wheels: 0.05, step: { soft: { gain: 0.18, rate: 0.95 }, snow: { gain: 0.14, rate: 0.8 } } },
  wood: { wheels: 0.16, step: { stone: { gain: 0.25, rate: 0.85 }, soft: { gain: 0.3, rate: 1.1 } } },
}
/** The speed with the full loudness of the wheels, in m/s. */
const WALK = 1.8
const BELLS = 0.1
/** Three variants of the shaken bells. */
export const HARNESS = [5, 6, 7]
/** Steps are heard this long after they happen, so that they keep their rhythm between two updates, in seconds. */
const LATE = 0.12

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

/** How the carriage sounds for the player: { gain, pan, cutoff, wheels }. `carriage` is { x, y, z, v, floor }. */
export function carriageHeard(ear, { x, y, z, v, floor }) {
  const { gain, pan, cutoff } = hear(ear, { x, y, z, near: NEAR, reach: REACH })
  const { wheels } = FLOOR[floor]
  return { gain, pan, cutoff, wheels: wheels * Math.min(1, v / WALK) ** 1.2 }
}

/** The recordings of one step: [{ name, k, gain, rate }]. `last` keeps the last recording of each name, because the same one twice in a row sounds like a machine. */
export function hoofStep(floor, sounds, last, random = Math.random) {
  const force = 0.8 + 0.3 * random()
  return Object.entries(FLOOR[floor].step).map(([name, { gain, rate }]) => {
    const k = another(last.get(name) ?? -1, sounds.get(name).row.count, random)
    last.set(name, k)
    return { name, k, gain: gain * force, rate: rate * (0.95 + 0.1 * random()) }
  })
}

/** The horse and the carriage: hooves, wheels and small bells at their place. */
export class Carriage {
  #turn = 0
  #last = new Map()
  /** The recordings of the hooves by name, when they are loaded. */
  #hooves = null
  #isLoading = false

  constructor({ context, sounds, world }) {
    Object.assign(this, { context, sounds })
    this.place = new Channel(context, world)
    const buffer = (samples) => {
      const made = context.createBuffer(1, samples.length, context.sampleRate)
      made.copyToChannel(samples, 0)
      return made
    }
    // To make them here stops the page for about 10 ms, so a world that has a worker for its sounds brings them.
    this.bells = HARNESS.map((seed) => sounds.get(`harness${seed}`)?.buffer ?? buffer(bellSamples(context.sampleRate, seed)))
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
    if (Math.hypot(carriage.x - ear.x, carriage.z - ear.z) < REACH + LOAD) this.#load()
    const heard = carriageHeard(ear, carriage)
    this.place.set(heard)
    approach(this.context, this.wheels.gain, heard.wheels * 4, 0.2)
    if (heard.gain < 0.002) return
    for (const ago of carriage.steps) {
      const when = this.context.currentTime + Math.max(0, LATE - ago)
      const turn = this.#turn++
      if (this.#hooves) for (const { name, k, ...how } of hoofStep(carriage.floor, this.#hooves, this.#last)) playOne(this.context, this.#hooves.get(name), k, this.place.input, { ...how, when })
      if (turn % 2) this.#ring(this.bells[(turn >> 1) % 3], BELLS * (turn % 4 === 1 ? 1 : 0.6), when + 0.03)
    }
  }

  async #load() {
    if (this.#isLoading) return
    // This stays, so a missing file is not asked for again.
    this.#isLoading = true
    try {
      const hooves = await decode(this.context, unpack(await fetchSound('hooves.bin')))
      this.#hooves = hooves.set('snow', this.sounds.get('snow'))
    } catch (error) {
      console.warn('The horse has no steps:', error)
    }
  }

  #ring(buffer, gain, when) {
    const source = new AudioBufferSourceNode(this.context, { buffer })
    source.connect(new GainNode(this.context, { gain })).connect(this.place.input)
    source.start(when)
  }
}
