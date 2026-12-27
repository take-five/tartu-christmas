/**
 * All tones of the globe are in A flat major, because the bell of the town hall strikes this note, see ../wake/ringing.js.
 * Notes are numbers as in MIDI: 68 is the A flat of 415 Hz, and 12 more is an octave higher.
 */
export const HOME = 68
export const hertz = (note) => 440 * 2 ** ((note - 69) / 12)

/** Five notes of the key without half tones, so any two of them sound well together at any moment. The wave uses them too. */
const FIVE = [0, 2, 4, 7, 9]
/** A note of the five, counted from the A flat of 415 Hz. A negative step is deeper. */
export const five = (step) => HOME + 12 * Math.floor(step / 5) + FIVE[((step % 5) + 5) % 5]
export const isInKey = (note) => [0, 2, 4, 5, 7, 9, 11].includes((((note - HOME) % 12) + 12) % 12)
