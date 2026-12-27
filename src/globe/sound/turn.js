import { CHORDS, JUBILO, read } from './melodies.js'
import { five } from './scale.js'

/**
 * The instruments in the order in which they join. The first one plays when the square is awake, and all of them play when the whole town is.
 */
export const LAYERS = ['box', 'celesta', 'strings', 'bells', 'pad']

/** How many instruments play when `awake` of `all` places are awake. Each place adds at least one, as long as some are left. */
export function layersFor(awake, all) {
  if (awake <= 0) return 0
  if (awake >= all) return LAYERS.length
  return Math.min(LAYERS.length - 1, Math.max(awake, 1 + Math.round(((awake - 1) * (LAYERS.length - 1)) / (all - 1))))
}

/** Seconds of a beat. The spring of the box is weak at the end, and then it takes longer by the second share. */
const [BEAT, TIRED] = [0.62, 0.4]
const BAR = 3
/** The tune comes in one of these forms. A short one follows a long one, so that nobody hears the same twice in a row. */
export const FORMS = [
  { parts: ['opening', 'middle', 'ending'] },
  { parts: ['ending'], isLow: true },
  { parts: ['opening', 'ending'] },
  { parts: ['middle'], isLow: true },
  { parts: ['opening', 'opening', 'ending'], startsAlone: true },
  { parts: ['ending', 'ending'], isBare: true },
]
/** Each tongue of the comb is a little out of tune, and stays so. In half tones. */
const bent = (note) => Math.sin(note * 12.9) * 0.05

/**
 * One turn of the music box: { events, seconds }. An event is { at, layer, instrument, note, gain, lasts }, in seconds and in the order of
 * time. Every layer is in it, and the player leaves out those that do not play yet. `form` counts the turns, and `random` gives small mistakes.
 */
export function composeTurn(form, random) {
  const { parts, isLow = false, startsAlone = false, isBare = false } = FORMS[form % FORMS.length]
  const events = []
  let bars = 0
  const all = parts.reduce((sum, part) => sum + JUBILO[part].chords.split(' ').length, 0) * BAR
  /** The time of a beat. The last four bars slow down. */
  const timeOf = (beat) => {
    const late = Math.max(0, beat - (all - 4 * BAR))
    return BEAT * (beat + (TIRED * late * late) / (2 * 4 * BAR))
  }
  const add = (layer, instrument, beat, note, gain, beats) => {
    const at = Math.max(0, timeOf(beat) + random.range(-0.014, 0.014))
    events.push({ at, layer, instrument, note: note + bent(note), gain: gain * random.range(0.8, 1.05), ...(beats && { lasts: timeOf(beat + beats) - timeOf(beat) }) })
  }
  for (const [p, part] of parts.entries()) {
    const { tune, chords } = JUBILO[part]
    const names = chords.split(' ')
    const from = bars * BAR
    const isAlone = startsAlone && p === 0
    if (!isBare || p > 0) for (const { note, at, beats } of read(tune).notes) {
      add('box', 'tine', from + at, note + (isLow ? 0 : 12), beats < 1 ? 0.6 : at % BAR ? 0.78 : 1)
    }
    names.forEach((name, k) => {
      const beat = from + k * BAR
      const [root, third, fifth] = CHORDS[name]
      if (isBare || !isLow) add('box', 'tine', beat, root + 12, isBare ? 0.7 : 0.42)
      if (isBare) for (const [i, note] of [fifth, third].entries()) add('box', 'tine', beat + 1 + i, note + 24, 0.5)
      if (isAlone) return
      // The celesta answers after the first beat, and rests in each fourth bar.
      if (k % 4 !== 3) for (const [i, note] of [third, fifth, root + 12].entries()) add('celesta', 'celesta', beat + 1 + i * 0.5, note + 24, 0.8 - i * 0.12)
      add('strings', 'string', beat, root - (root > 60 ? 12 : 0), 1)
      for (const [i, note] of [fifth, third + 12].entries()) add('strings', 'string', beat + 1 + i, note, 0.6)
      if (k % 2 === 0) add('bells', 'smallBell', beat, [fifth, third][(k / 2) % 2] + 36, 1)
      if (name !== names[k - 1] || k % 2 === 0) {
        const holds = name === names[k + 1] && k % 2 === 0 ? 2 : 1
        for (const note of [root - 12, fifth - 12, third]) add('pad', 'pad', beat, note, 1, holds * BAR)
      }
    })
    bars += names.length
  }
  return { events: events.sort((a, b) => a.at - b.at), seconds: timeOf(all) }
}

/** Single notes for a town that sleeps and for the pauses: one to three slow ones, from the notes that fit to everything. */
export function composeDrops(random) {
  const count = 1 + Math.floor(random() * 2.6)
  let step = 3 + Math.floor(random() * 6)
  return Array.from({ length: count }, (_, k) => {
    if (k) step += random.pick([-2, -1, 1, 2])
    return { at: k * random.range(0.9, 1.7), layer: 'drops', instrument: 'tine', note: five(step), gain: 0.8 - k * 0.18 }
  }).sort((a, b) => a.at - b.at)
}
