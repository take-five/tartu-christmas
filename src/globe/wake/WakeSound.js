import { Channel } from '../../sound/Channel.js'
import { hear } from '../../sound/ear.js'
import { rng } from '../../random.js'
import { SQUARE } from './districts.js'
import { bellSamples, glassSamples } from './ringing.js'
import { STROKES } from './swing.js'
import { STAR } from './Wake.js'

/** The belfry of the town hall. The bell is loud on the whole square. */
const TOWER = { x: SQUARE.from[0] - 9, y: 35, z: SQUARE.from[1] + 3, near: 60, reach: 700 }
const LOUD = { bell: 0.6, glass: 0.05, star: 0.09, ice: 0.035, air: 0.12 }
/** The notes of the wave rise over two and a half octaves without half tones, so any two of them sound well together. As shares of 1000 Hz. */
const SCALE = [0, 2, 4, 7, 9]
const noteAt = (step) => 0.415 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12)
const [NOTES, FROM, TO] = [34, 0.9, 6.1]

/** What the player hears when the square wakes: the bell, glass notes that rise with the wave, icicles that break, and a chord for the star. */
export class WakeSound {
  constructor({ context, sounds, world }, wake) {
    Object.assign(this, { context, noise: sounds.get('noise') })
    this.output = new GainNode(context)
    this.output.connect(world)
    this.tower = new Channel(context, this.output)
    this.bell = this.#buffer(bellSamples(context.sampleRate))
    this.glass = this.#buffer(glassSamples(context.sampleRate))
    wake.on('ring', () => this.#play())
    wake.on('change', () => this.#hush())
  }

  #buffer(samples) {
    const buffer = this.context.createBuffer(1, samples.length, this.context.sampleRate)
    buffer.copyToChannel(samples, 0)
    return buffer
  }

  #note(buffer, when, gain, output, { rate = 1, pan = 0 } = {}) {
    const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate: rate })
    const level = new GainNode(this.context, { gain })
    source.connect(level).connect(new StereoPannerNode(this.context, { pan })).connect(output)
    source.start(when)
  }

  #play() {
    // Sounds that are planned while the audio stands still would all come later.
    if (this.context.state !== 'running') return
    const now = this.context.currentTime + 0.02
    this.output.gain.cancelScheduledValues(0)
    this.output.gain.setValueAtTime(1, now)
    const random = rng(415)
    for (const { at, strength } of STROKES) this.#note(this.bell, now + at, LOUD.bell * strength, this.tower.input)
    for (let k = 0; k < NOTES; k++) {
      const t = k / (NOTES - 1)
      this.#note(this.glass, now + FROM + (TO - FROM) * t + random.range(-0.05, 0.05), LOUD.glass * random.range(0.5, 1), this.output, { rate: noteAt(Math.floor(t * 11) + Math.floor(random() * 3)), pan: random.range(-0.8, 0.8) })
    }
    for (let k = 0; k < 14; k++) this.#note(this.glass, now + 1.2 + random() * 5.5, LOUD.ice * random.range(0.4, 1), this.output, { rate: random.range(3.2, 5.5), pan: random.range(-0.9, 0.9) })
    for (const step of [5, 7, 10, 12]) this.#note(this.glass, now + STAR + step * 0.02, LOUD.star, this.output, { rate: noteAt(step), pan: (step - 8) / 12 })
    this.#air(now)
  }

  /** The wave itself: soft air that opens and closes. */
  #air(now) {
    const { context, noise: { buffer, loop: [from, to] } } = this
    const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: from, loopEnd: to })
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 300, Q: 0.8 })
    const level = new GainNode(context, { gain: 0 })
    filter.frequency.setValueAtTime(300, now)
    filter.frequency.exponentialRampToValueAtTime(2400, now + 4.5)
    level.gain.setValueAtTime(0, now + 0.4)
    level.gain.linearRampToValueAtTime(LOUD.air, now + 2)
    level.gain.linearRampToValueAtTime(0, now + 6)
    source.connect(filter).connect(level).connect(this.output)
    source.start(now, from)
    source.stop(now + 6.1)
  }

  /** Somebody froze the town again while the bell still rang. */
  #hush() {
    this.output.gain.setTargetAtTime(0, this.context.currentTime, 0.3)
  }

  update({ ear }) {
    const { gain, pan, cutoff } = hear(ear, TOWER)
    this.tower.set({ gain, pan, cutoff: Math.max(2500, cutoff) }, 0.2)
  }
}
