import { rng } from '../../random.js'
import { approach } from '../../sound/Channel.js'
import { concertHeard } from '../../sound/Concerts.js'
import { Reader, playNote } from './notes.js'
import { soundFor } from './samples.js'
import { LAYERS, composeDrops, composeTurn, layersFor } from './turn.js'

/** Loudness and side of each instrument. */
const DESK = {
  box: [0.085, -0.12], celesta: [0.034, 0.35], strings: [0.047, -0.4], bells: [0.026, 0.55], pad: [0.03, 0], drops: [0.055, 0.25],
}
const WINDS = 0.012
/** The box is below the snow, so its highest tones do not come up. In a frozen town it sounds from far away. In Hz. */
const [OPEN, FAR] = [5200, 1500]
/** Where the town around the player still sleeps, the music of the other places is quieter. */
const ASLEEP = 0.5
/** Seconds without music: after a wave, after other music, between the tune and the single notes, and from these to the next tune. */
const [AFTER_WAVE, AFTER_OTHERS, BEFORE_DROPS, AFTER_DROPS] = [[1.2, 1.2], [5, 9], [7, 12], [10, 22]]
/** Between the single notes in a frozen town. */
const COLD = [6, 14]
/** The spring is wound this long before the first note. */
const WINDING = 1.7

/** How many places are awake, of how many. Wake.js counts districts and the rest of the town, or a list of stages. */
export function placesAwake(wake) {
  const places = wake.stages ? wake.stages.map((stage) => wake.has(stage)) : [...wake.districts.map(({ isAwake }) => isAwake), wake.isAllAwake]
  return { awake: places.filter(Boolean).length, all: places.length }
}

/** The music box of the globe. More instruments join with each place that wakes. It rests during a wave and while figures make music near the player. */
export class MusicBox {
  #reader = null
  #end = 0
  #from
  #form = 0
  #isTune = true
  layers = null

  constructor({ context, sounds, world }, wake, random = rng(Date.now())) {
    Object.assign(this, { context, sounds, wake, random })
    this.output = new GainNode(context, { gain: 0 })
    this.tone = new BiquadFilterNode(context, { type: 'lowpass', frequency: OPEN, Q: 0.4 })
    this.tone.connect(this.output).connect(world)
    this.desk = Object.fromEntries(Object.entries(DESK).map(([name, [gain, pan]]) => {
      const level = new GainNode(context, { gain })
      level.connect(new StereoPannerNode(context, { pan })).connect(this.tone)
      return [name, level]
    }))
    this.#from = context.currentTime + 2
  }

  #rest(now, seconds) {
    this.#reader = null
    this.#from = now + this.random.range(...seconds)
  }

  update({ ear, concerts = [], isStill }) {
    const { context, wake } = this
    const now = context.currentTime
    const { awake, all } = placesAwake(wake)
    const layers = layersFor(awake, all)
    const isWave = wake.time !== null
    const others = concerts.some((concert) => concert.at !== null && concertHeard(ear, concert).gain > 0.01)
    approach(context, this.output.gain, isWave || others ? 0 : layers && isStill?.(ear.x, ear.z) ? ASLEEP : 1, isWave || others ? 0.4 : 0.8)
    approach(context, this.tone.frequency, layers ? OPEN : FAR, 0.5)
    if (isWave || others) {
      this.#isTune = true
      return this.#rest(now, isWave ? AFTER_WAVE : AFTER_OTHERS)
    }
    if (this.layers !== null && Boolean(layers) !== Boolean(this.layers)) {
      this.#isTune = true
      this.#rest(now, layers ? AFTER_WAVE : COLD)
    }
    this.layers = layers
    if (!this.#reader && now >= this.#from) this.#begin(now)
    if (!this.#reader) return
    for (const event of this.#reader.take(now)) this.#play(event)
    if (now > this.#reader.start + this.#end) this.#rest(now, !layers ? COLD : this.#isTune ? AFTER_DROPS : BEFORE_DROPS)
  }

  #begin(now) {
    const isTune = this.layers > 0 && this.#isTune
    const start = now + 0.05
    if (isTune) {
      const { events, seconds } = composeTurn(this.#form++, this.random)
      this.#reader = new Reader(events, start + WINDING)
      this.#end = seconds
      playNote(this.context, this.sounds.get('winding'), 'winding', this.tone, { when: start, gain: WINDS, rate: 1 })
    } else {
      const events = composeDrops(this.random)
      this.#reader = new Reader(events, start)
      this.#end = events.at(-1).at
    }
    this.#isTune = !isTune
  }

  #play({ layer, instrument, note, when, gain, lasts }) {
    if (layer !== 'drops' && LAYERS.indexOf(layer) >= this.layers) return
    const { name, rate } = soundFor(instrument, note)
    playNote(this.context, this.sounds.get(name), instrument, this.desk[layer], { when, gain, rate, lasts })
  }
}
