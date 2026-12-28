import { Channel } from '../../sound/Channel.js'
import { hear } from '../../sound/ear.js'
import { rng } from '../../random.js'
import { ANGEL, BAND, DEVIL, DOOR, GREAT_BELL, LANTERN, OWL, SQUARE, SWITCH } from './districts.js'
import { GREAT_BELL_SWING, TOWN_BELL } from './swing.js'

const at = ([x, z], y, near = 14, reach = 160) => ({ x, y, z, near, reach })
/** Where the sound of each stage comes from. The bells are loud in the whole district. */
const PLACES = {
  bridge: at(LANTERN, 0),
  house: at(DOOR, 5),
  square: { x: SQUARE.from[0] - 9, y: 35, z: SQUARE.from[1] + 3, near: 60, reach: 700 },
  ruutli: at(SWITCH, 1),
  university: at(OWL, 3),
  music: at(BAND, 8),
  angel: at(ANGEL, 26),
  devil: at(DEVIL, 32, 26),
  ruins: at(GREAT_BELL, 31, 40, 900),
  town: at(GREAT_BELL, 31, 40, 900),
}
/** Its samples are made in a worker, see ../sound/samples.js. */
const MADE = { bell: 'townBell', great: 'greatBell', glass: 'glass', small: 'smallBell92', timber: 'timber1', ...Object.fromEntries(['knock', 'yawn', 'hoot', 'giggle', 'puff', 'swish', 'lever'].map((name) => [name, name])) }
/** How loud the small sounds of a place that is awake are, and how near the player hears them, in metres. */
const SMALL = { loud: 0.22, near: 7, reach: 60 }
/** The mixer makes all of this 1.4 times louder, and the whole has to stay below 0.7. */
const LOUD = { bell: 0.41, great: 0.45 }
/** Notes without half tones, so any two of them sound well together. As shares of 1000 Hz. */
const SCALE = [0, 2, 4, 7, 9]
const noteAt = (step) => 0.415 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12)

/** What the player hears when a part of the town wakes. The notes are planned at the press. */
export class WakeSound {
  #made
  #channels = {}
  scores = { bridge: this.#bridge, house: this.#house, square: this.#square, ruutli: this.#ruutli, university: this.#university, music: this.#music, angel: this.#angel, devil: this.#devil, ruins: this.#ruins, town: this.#town }
  #ear = null

  constructor({ context, sounds, world }, wake) {
    Object.assign(this, { context, noise: sounds.get('noise') })
    this.output = new GainNode(context)
    this.output.connect(world)
    this.small = new GainNode(context)
    this.small.connect(world)
    for (const id of Object.keys(PLACES)) this.#channels[id] = new Channel(context, this.output)
    this.#made = Object.fromEntries(Object.entries(MADE).map(([name, sound]) => [name, sounds.get(sound).buffer]))
    wake.on('ring', ({ id }) => this.#play(id))
    wake.on('change', () => this.#hush())
    wake.on('sound', (one) => this.#small(one))
  }

  #note(name, when, gain, output, { rate = 1, pan = 0 } = {}) {
    const source = new AudioBufferSourceNode(this.context, { buffer: this.#made[name], playbackRate: rate })
    const level = new GainNode(this.context, { gain })
    source.connect(level).connect(new StereoPannerNode(this.context, { pan })).connect(output)
    source.start(when)
  }

  /** Glass notes that rise from the step `low` to `high` of the scale between two times. */
  #rise(now, [from, to], [low, high], count, random, loud = 0.05) {
    for (let k = 0; k < count; k++) {
      const t = k / (count - 1)
      this.#note('glass', now + from + (to - from) * t + random.range(-0.05, 0.05), loud * random.range(0.5, 1), this.output, { rate: noteAt(Math.floor(low + (high - low) * t) + Math.floor(random() * 3)), pan: random.range(-0.8, 0.8) })
    }
  }

  #chord(when, steps, loud) {
    for (const step of steps) this.#note('glass', when + step * 0.02, loud, this.output, { rate: noteAt(step), pan: (step - 8) / 12 })
  }

  #play(id) {
    // Sounds that are planned while the audio stands still would all come later.
    if (this.context.state !== 'running') return
    const now = this.context.currentTime + 0.02
    this.output.gain.cancelScheduledValues(0)
    this.output.gain.setValueAtTime(1, now)
    this.scores[id]?.call(this, now, rng(415), this.#channels[id].input)
  }

  /** The bell of the town hall, notes that rise with the wave, icicles that break, and a chord for the star. */
  #square(now, random, place) {
    for (const { at, strength } of TOWN_BELL.strokes) this.#note('bell', now + at, LOUD.bell * strength, place)
    this.#rise(now, [0.9, 6.1], [0, 11], 34, random)
    for (let k = 0; k < 14; k++) this.#note('glass', now + 1.2 + random() * 5.5, 0.035 * random.range(0.4, 1), this.output, { rate: random.range(3.2, 5.5), pan: random.range(-0.9, 0.9) })
    this.#chord(now + 6.4, [5, 7, 10, 12], 0.09)
    this.#air(now, { from: 0.4, top: 2, to: 6, tones: [300, 2400], loud: 0.12 })
  }

  /** The flame leaps up, each lamp of the bridge has a note, and low glass hums below the ice. */
  #bridge(now, random, place) {
    this.#air(now, { from: 0.05, top: 0.35, to: 1.3, tones: [500, 1500], loud: 0.14, output: place })
    for (const step of [0, 2, 4]) this.#note('glass', now + 0.35 + step * 0.05, 0.1, place, { rate: noteAt(step + 3) })
    for (let k = 0; k < 14; k++) this.#note('glass', now + 1.1 + k * 0.19, 0.065, this.output, { rate: noteAt(3 + Math.floor(k * 0.7)), pan: -0.6 + k * 0.09 })
    this.#rise(now, [3.6, 6.6], [4, 13], 22, random, 0.04)
    for (let k = 0; k < 7; k++) this.#note('glass', now + 2 + k * 0.7, 0.08, this.output, { rate: noteAt(k % 3) * 0.25, pan: random.range(-0.5, 0.5) })
    this.#chord(now + 6.8, [3, 5, 7, 10], 0.09)
    this.#air(now, { from: 1, top: 3.5, to: 7, tones: [220, 1500], loud: 0.1 })
  }

  /** Three knocks, wood that moves, a long yawn, and a warm chord when the eyes open. */
  #house(now, random, place) {
    for (const t of [0, 0.25, 0.5]) this.#note('knock', now + 0.02 + t, 0.5, place)
    this.#note('timber', now + 0.9, 0.2, place, { rate: 0.7 })
    this.#note('yawn', now + 1, 0.42, place)
    this.#rise(now, [1.2, 4], [2, 9], 16, random, 0.035)
    this.#chord(now + 3.8, [1, 3, 5, 8], 0.09)
  }

  /** The lever, and then each garland rings with a small bell, farther and farther away. */
  #ruutli(now, random, place) {
    this.#note('lever', now, 0.5, place)
    for (let k = 0; k < 16; k++) this.#note('small', now + 0.5 + k * 0.24, 0.1 * (1 - k * 0.035), this.output, { rate: noteAt(k % 2 ? 4 + Math.floor(k * 0.5) : 2 + Math.floor(k * 0.5)) / noteAt(9), pan: (k % 2 ? 1 : -1) * 0.6 })
    this.#rise(now, [0.5, 4.4], [5, 14], 26, random, 0.04)
    this.#chord(now + 4.5, [5, 8, 10], 0.08)
  }

  /** The owl hoots, the bell of the school rings, and the pupils shout. */
  #university(now, random, place) {
    this.#note('hoot', now + 0.15, 0.45, place)
    for (let k = 0; k < 12; k++) this.#note('small', now + 1.5 + k * 0.13, 0.11, place, { rate: k % 2 ? 0.8 : 0.72 })
    this.#rise(now, [1, 5], [3, 12], 18, random, 0.03)
    this.#note('hoot', now + 4.6, 0.26, place, { rate: 1.12 })
  }

  /** Four beats with the sticks. The band plays by itself after that, see path/scenes/band.js. */
  #music(now, random, place) {
    for (let k = 0; k < 4; k++) this.#note('knock', now + k * 0.12, 0.3, place, { rate: 2.1 })
    this.#rise(now, [0.7, 4.8], [4, 13], 14, random, 0.022)
  }

  /** A harp that goes up while the angel rises, and a high chord. */
  #angel(now, random, place) {
    for (let k = 0; k < 22; k++) this.#note('glass', now + 0.5 + k * 0.085, 0.085, place, { rate: noteAt(Math.floor(k * 0.75)), pan: Math.sin(k * 0.6) * 0.6 })
    this.#chord(now + 2.6, [5, 8, 10, 12, 15], 0.11)
    this.#chord(now + 4.4, [7, 10, 14], 0.07)
    this.#air(now, { from: 0.8, top: 2.4, to: 5, tones: [600, 2600], loud: 0.1 })
  }

  /** The devil laughs, and low wood answers. */
  #devil(now, random, place) {
    this.#note('giggle', now + 0.35, 0.38, place)
    this.#note('puff', now + 0.4, 0.36, place, { rate: 0.6 })
    for (let k = 0; k < 6; k++) this.#note('glass', now + 0.6 + k * 0.3, 0.09, place, { rate: noteAt([4, 3, 5, 2, 4, 0][k]) * 0.5 })
    this.#note('giggle', now + 3.6, 0.3, place, { rate: 0.9 })
    this.#rise(now, [1.5, 5], [1, 9], 14, random, 0.03)
  }

  /** One sound of a figure at a place that is awake. */
  #small({ name, x, y, z, gain = 1, rate = 1 }) {
    if (this.context.state !== 'running' || !this.#ear) return
    const heard = hear(this.#ear, { x, y, z, near: SMALL.near, reach: SMALL.reach })
    if (heard.gain > 0.01) this.#note(name, this.context.currentTime + 0.01, heard.gain * gain * SMALL.loud, this.small, { rate, pan: heard.pan })
  }

  /** The great bell alone. The bells of the town answer it only in the finale. */
  #ruins(now, random, place) {
    for (const { at, strength } of GREAT_BELL_SWING.strokes) this.#note('great', now + at, LOUD.great * strength, place)
    this.#rise(now, [1, 4.6], [0, 10], 22, random)
    this.#chord(now + 5.2, [0, 3, 5, 7, 10], 0.1)
    this.#air(now, { from: 0.6, top: 2.6, to: 6, tones: [180, 1900], loud: 0.22 })
  }

  /** The great bell, the bells of the town that answer it one after another, and two long waves of glass. */
  #town(now, random, place) {
    for (const { at, strength } of GREAT_BELL_SWING.strokes) this.#note('great', now + at, LOUD.great * strength, place)
    for (const [at, rate, pan, loud] of [[3.1, 1, 0.5, 0.3], [4.4, 0.75, -0.5, 0.26], [5.3, 1.122, 0.1, 0.22], [6.1, 1, 0.5, 0.24], [7.2, 0.75, -0.5, 0.22], [8.0, 1.122, 0.1, 0.2], [8.8, 1.5, 0.6, 0.18], [9.7, 1, 0.5, 0.18], [10.9, 0.75, -0.5, 0.15]]) this.#note('bell', now + at, loud * 1.3, this.output, { rate, pan })
    this.#rise(now, [1.2, 6], [0, 12], 40, random)
    this.#rise(now, [5, 11], [3, 15], 46, random, 0.045)
    this.#chord(now + 9.5, [0, 3, 5, 7, 10, 12, 15], 0.14)
    this.#chord(now + 12, [2, 5, 9, 12, 15], 0.09)
    this.#air(now, { from: 0.6, top: 4.5, to: 11, tones: [180, 2800], loud: 0.3 })
  }

  /** The wave itself: soft air that opens and closes. Times are seconds after the press, and `tones` in Hz. */
  #air(now, { from: opens, top, to: closes, tones, loud, output = this.output }) {
    const { context, noise: { buffer, loop: [from, to] } } = this
    const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: from, loopEnd: to })
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: tones[0], Q: 0.8 })
    const level = new GainNode(context, { gain: 0 })
    filter.frequency.setValueAtTime(tones[0], now)
    filter.frequency.exponentialRampToValueAtTime(tones[1], now + closes * 0.75)
    level.gain.setValueAtTime(0, now + opens)
    level.gain.linearRampToValueAtTime(loud, now + top)
    level.gain.linearRampToValueAtTime(0, now + closes)
    source.connect(filter).connect(level).connect(output)
    source.start(now, from)
    source.stop(now + closes + 0.1)
  }

  /** Somebody froze the town again while a bell still rang. */
  #hush() {
    this.output.gain.setTargetAtTime(0, this.context.currentTime, 0.3)
  }

  update({ ear }) {
    this.#ear = ear
    for (const [id, place] of Object.entries(PLACES)) {
      const { gain, pan, cutoff } = hear(ear, place)
      this.#channels[id].set({ gain, pan, cutoff: Math.max(2500, cutoff) }, 0.2)
    }
  }
}
