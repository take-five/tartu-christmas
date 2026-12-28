import { MARCH as TUNE, POLKA as QUICK, ROSE, WALTZ, read } from './melodies.js'

const STEP = 0.05

/** A piece for src/scenes/music/Performance.js that is made of notes. The hands and mouths follow the first voice. `parts` are { notes, gain, instrument }, where a part can have its own instrument, and `beat` is in seconds. */
function piece(instrument, parts, beat, beats) {
  const events = parts.flatMap(({ notes, gain, instrument: own }) => notes.map(({ note, at, beats: long }) => ({ ...(own && { instrument: own }), note, gain, at: at * beat, lasts: long * beat * 0.92 }))).sort((a, b) => a.at - b.at)
  const lead = parts[0].notes.map(({ at, beats: long }) => ({ from: at * beat, to: (at + long * 0.92) * beat }))
  const seconds = beats * beat + 0.5
  // The mouth opens at the start of each note, and is almost closed before the next one.
  const loud = Array.from({ length: Math.ceil(seconds / STEP) }, (_, k) => {
    const t = k * STEP
    const now = lead.find(({ from, to }) => t >= from - STEP / 2 && t < to)
    return now ? Math.round(9 * (1 - 0.75 * ((t - now.from) / (now.to - now.from)) ** 2)) : 0
  }).join('')
  return { instrument, events, beat, seconds, step: STEP, loud, notes: lead.map(({ from }) => from) }
}

/** The choir sings like small pipes: the four voices of the old carol. */
export const CHOIR = piece('pipe', ROSE.map((text, k) => ({ notes: read(text).notes, gain: [1, 0.5, 0.5, 0.7][k] })), 60 / 72, read(ROSE[0]).beats)

/** The fiddler rubs glass instead of strings, two times each half of the waltz. */
const [first, second] = WALTZ.map(read)
const halves = [first, first, second, second]
export const FIDDLE = piece('rubbed', [{ gain: 1, notes: halves.flatMap(({ notes, beats }, k) => notes.map((n) => ({ ...n, at: n.at + k * beats }))) }], 60 / 112, halves.reduce((sum, { beats }) => sum + beats, 0))

/** The band at the foot of Toome hill: a reed for the tune, short chords on the weak beats, and a low note on the strong ones. */
export const MARCH = piece('reed', TUNE.map((text, k) => ({ notes: read(text).notes.map((n) => ({ ...n, beats: n.beats * [0.9, 0.45, 0.6][k] })), gain: [1, 0.4, 0.75][k] })), 60 / 126, read(TUNE[0]).beats)

/** The four mice: rubbed glass for the violin, a reed for the trumpet, and a string that somebody plucks for the bass. */
export const POLKA = piece('rubbed', QUICK.map((text, k) => ({ notes: read(text).notes, gain: [1, 0.3, 1][k], instrument: [null, 'reed', 'string'][k] })), 60 / 132, read(QUICK[0]).beats)
