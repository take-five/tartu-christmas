import { HARNESS, bellSamples as harnessSamples } from '../../sound/Carriage.js'
import { bellSamples, glassSamples } from '../wake/ringing.js'
import { hertz } from './scale.js'
import { babble, clockwork, coldAir, crackle, creak, glide, level, plucked, steady, struck, stroke, thud, underGlass, winding } from './tones.js'

/** Seconds of the echo, which are in the notes already. An echo that is computed while the page runs costs much more. */
const DOME = { wet: 0.5, seconds: 1.6 }
/** A tongue of steel in the comb of a music box: almost only its own note, and a short bright start. */
const TINE = [[1, 1, 3.4], [2.01, 0.05, 1.1], [6.27, 0.15, 0.3], [17.5, 0.035, 0.06]]
/** A plate of steel over a box of wood, with a soft hammer. */
const CELESTA = [[1, 1, 2.1], [3.98, 0.2, 0.6], [9.9, 0.03, 0.12]]
const SMALL_BELL = [[1, 1, 3], [2, 0.42, 2], [3, 0.22, 1.3], [4.2, 0.1, 0.5]]
/** A church bell without the minor third of a real one, because that note is not in the key. */
const FAR_BELL = [[0.5, 0.5, 8], [1, 1, 6], [2, 0.6, 3.4], [3, 0.28, 2], [4, 0.14, 1.1]]
const PAD = [[1, 1], [2, 0.4], [3, 0.12]]
const PIPE = [[1, 1], [2, 0.16], [3, 0.14], [5, 0.03]]
/** A glass that somebody rubs with a wet finger. */
/** The metal tongues of a concertina. */
const REED = [[1, 1], [2, 0.62], [3, 0.5], [4, 0.26], [5, 0.24], [6, 0.12], [7, 0.1]]
const RUBBED = [[1, 1], [2, 0.22], [3, 0.1], [4, 0.05]]

/** Each instrument is made at some notes, and plays the notes between them faster or slower. */
const notesOf = (name, notes, make) => notes.map((note) => ({ name: `${name}${note}`, instrument: name, note, make: (rate) => make(rate, note) }))
const row = (name, seeds, make) => seeds.map((seed, i) => ({ name: `${name}${i}`, make: (rate) => [make(rate, seed)] }))

/** Everything that the globe hears and no recording gives: { name, make(rate) }. `make` returns the sides of the sound. A `loop` can go round. */
export const SAMPLES = [
  ...notesOf('tine', [56, 68, 78, 87], (rate, note) => underGlass(struck(rate, { note, seconds: 3.4, tones: TINE.map(([share, loud, lasts]) => [share, loud, lasts * (note > 80 ? 0.75 : 1)]), knock: 0.25 }), rate, DOME)),
  ...notesOf('celesta', [80, 92], (rate, note) => underGlass(struck(rate, { note, seconds: 2.4, tones: CELESTA, knock: 0.08 }), rate, DOME)),
  ...notesOf('string', [46, 56, 66], (rate, note) => underGlass(plucked(rate, { note, seconds: 2 }), rate, DOME)),
  ...notesOf('smallBell', [92], (rate, note) => underGlass(struck(rate, { note, seconds: 3, tones: SMALL_BELL, apart: 0.0006 }), rate, DOME)),
  ...notesOf('pad', [46, 58], (rate, note) => [steady(rate, { note, tones: PAD, beat: 0.5 })]).map((one) => ({ ...one, loop: true })),
  ...notesOf('pipe', [48, 60, 72], (rate, note) => [steady(rate, { note, tones: PIPE, beat: 1 })]).map((one) => ({ ...one, loop: true })),
  ...notesOf('rubbed', [72], (rate, note) => [steady(rate, { note, tones: RUBBED, beat: 0.5 })]).map((one) => ({ ...one, loop: true })),
  ...notesOf('reed', [48, 60, 72], (rate, note) => [steady(rate, { note, tones: REED, beat: 2.5 })]).map((one) => ({ ...one, loop: true })),
  // What the places of the story do: a knock on wood, the yawn of the house, the hoot of the owl, the laugh of the devil, a snowball, and a lever.
  { name: 'knock', make: (rate) => [thud(rate, { seconds: 0.22, tone: 165, hz: 700, noise: 0.35, seed: 3 })] },
  { name: 'yawn', make: (rate) => [glide(rate, { seconds: 2.5, hertz: [[0, 92], [0.7, 150], [1.2, 138], [2.5, 66]], loud: [[0, 0], [0.5, 0.7], [1.1, 1], [1.9, 0.5], [2.5, 0]], mouth: [430, 900], air: 0.35, seed: 4 })] },
  { name: 'hoot', make: (rate) => [glide(rate, { seconds: 1.5, hertz: [[0, 330], [0.12, 392], [0.3, 370], [0.5, 340], [0.62, 392], [1.3, 366], [1.5, 330]], loud: [[0, 0], [0.06, 0.8], [0.24, 0.7], [0.34, 0], [0.52, 0], [0.6, 1], [1.1, 0.8], [1.5, 0]], mouth: [390, 780], air: 0.12, seed: 5 })] },
  { name: 'giggle', make: (rate) => [glide(rate, { seconds: 1.05, hertz: [[0, 300], [0.15, 350], [0.3, 320], [0.45, 370], [0.6, 330], [1.05, 240]], loud: [[0, 0], [0.04, 1], [0.12, 0], [0.17, 0.9], [0.26, 0], [0.31, 1], [0.41, 0], [0.46, 0.9], [0.56, 0], [0.61, 0.8], [0.75, 0], [0.8, 0.5], [1.05, 0]], mouth: [820, 1700], air: 0.25, rough: 0.5, seed: 6 })] },
  { name: 'puff', make: (rate) => [thud(rate, { seconds: 0.2, tone: 110, hz: 1500, noise: 0.85, seed: 7 })] },
  { name: 'swish', make: (rate) => [stroke(rate, { seed: 58 })] },
  { name: 'lever', make: (rate) => [thud(rate, { seconds: 0.26, tone: 240, hz: 2300, noise: 0.6, seed: 9 })] },
  { name: 'townBell', make: (rate) => [bellSamples(rate)] },
  // An E flat, the fifth of the key, more than an octave below the town hall.
  { name: 'greatBell', make: (rate) => [bellSamples(rate, { note: hertz(51), seconds: 11 })] },
  { name: 'glass', make: (rate) => [glassSamples(rate)] },
  { name: 'churchBell', make: (rate) => [level(struck(rate, { note: 63, seconds: 7, tones: FAR_BELL, apart: 0.0009, knock: 0.3 }), 0.55)] },
  ...HARNESS.map((seed) => ({ name: `harness${seed}`, make: (rate) => [harnessSamples(rate, seed)] })),
  { name: 'coldAir', loop: true, make: (rate) => [coldAir(rate)] },
  { name: 'crackle', loop: true, make: (rate) => [crackle(rate)] },
  { name: 'clockwork', loop: true, make: (rate) => [clockwork(rate)] },
  { name: 'winding', make: (rate) => [winding(rate)] },
  ...row('ice', [21, 22, 23], (rate, seed) => creak(rate, { seed, seconds: 1.1 + (seed % 3) * 0.3, tones: [310, 720, 1650], steps: [9, 70], q: 14 })),
  ...row('pane', [31, 32], (rate, seed) => creak(rate, { seed, seconds: 0.8, tones: [1900, 3100, 4700], steps: [30, 150], q: 26 })),
  ...row('timber', [41, 42, 43], (rate, seed) => creak(rate, { seed, seconds: 0.7 + (seed % 2) * 0.35, tones: [260, 540, 980], steps: [24, 95], q: 7 })),
  ...row('stroke', [51, 52, 53, 54], (rate, seed) => stroke(rate, { seed })),
  ...row('small', [61, 62, 63, 64, 65, 66], (rate, seed) => babble(rate, { seed, note: 3, long: [0.11, 0.2], bright: 900 })),
  ...row('large', [71, 72, 73, 74, 75, 76], (rate, seed) => babble(rate, { seed, note: -3, long: [0.16, 0.3], bright: 520 })),
  ...row('bear', [81, 82, 83], (rate, seed) => babble(rate, { seed, note: -8, long: [0.24, 0.4], bright: 330 })),
]

/** The names of a row like `ice`, whose sounds take turns. */
export const rowOf = (name) => SAMPLES.map((one) => one.name).filter((one) => one.replace(/\d$/, '') === name)

/** The sound of an instrument that is nearest to a note, and how fast it plays to become that note. */
export function soundFor(instrument, note) {
  const [best] = SAMPLES.filter((one) => one.instrument === instrument).sort((a, b) => Math.abs(a.note - note) - Math.abs(b.note - note))
  return { name: best.name, rate: hertz(note) / hertz(best.note) }
}
