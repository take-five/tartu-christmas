/** The scores are in F major, and the globe plays them three half tones higher. */
const HIGHER = 3
const NAMES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }

/**
 * Reads notes as 'c5/2': the name, the octave and the beats, where 'bb4' is a B flat, 'f#3' is an F sharp and 'r' is a rest. Returns [{ note, at, beats }] and
 * the length of all in beats.
 */
export function read(text) {
  const notes = []
  let at = 0
  for (const word of text.trim().split(/[\s|]+/)) {
    const [, name, sign, octave, beats] = word.match(/^([a-gr])([b#]?)(\d?)\/([\d.]+)$/)
    if (name !== 'r') notes.push({ note: 12 * (Number(octave) + 1) + NAMES[name] + ({ b: -1, '#': 1 }[sign] ?? 0) + HIGHER, at, beats: Number(beats) })
    at += Number(beats)
  }
  return { notes, beats: at }
}

/**
 * "In dulci jubilo", a German carol of the 14th century. The tune is the upper voice of J. S. Bach's BWV 368, compared with
 * the score in https://en.wikipedia.org/wiki/In_dulci_jubilo. The passing notes of Bach in the third part and the
 * note before the first bar are left out. `chords` has one name for each bar of three beats. The chords are ours.
 */
export const JUBILO = {
  opening: { tune: 'f4/2 f4/1 | a4/2 bb4/1 | c5/2 d5/1 | c5/3', chords: 'F Dm F C' },
  middle: { tune: 'c5/2 d5/1 | c5/2 bb4/1 | a4/1.5 bb4/0.5 a4/0.5 g4/0.5 | f4/2 f4/1 | g4/2 g4/1 | a4/2 g4/1 | f4/2 g4/1 | a4/3', chords: 'F C F Dm C F Dm F' },
  ending: { tune: 'd4/2 d4/1 | e4/2 e4/1 | f4/3 | c5/3 | a4/2 a4/1 | g4/2 g4/1 | f4/3 | r/3', chords: 'Bb C F F F C F F' },
}

const chord = (text) => text.split(' ').map((note) => read(`${note}/1`).notes[0].note)
/** The root, third and fifth of each chord. */
export const CHORDS = { F: chord('f3 a3 c4'), C: chord('c3 e3 g3'), Bb: chord('bb2 d3 f3'), Dm: chord('d3 f3 a3') }

/**
 * "Es ist ein Ros entsprungen" in the four voices of Michael Praetorius, 1609, from the score in
 * https://en.wikipedia.org/wiki/Es_ist_ein_Ros_entsprungen. The first part is not repeated.
 */
export const ROSE = [
  'c5/2 | c5/1 c5/1 d5/1 c5/1 | c5/2 a4/2 | bb4/2 a4/1 g4/2 f4/2 e4/1 | f4/2 r/1 a4/1 | g4/1 e4/1 f4/1 d4/1 | c4/2 r/1 c5/1 | c5/1 c5/1 d5/1 c5/1 | c5/2 a4/2 | bb4/2 a4/1 g4/2 f4/2 e4/1 | f4/2',
  'a4/2 | a4/1 f4/1 f4/1 f4/1 | e4/2 d4/2 | d4/2 c4/2 | d4/1.5 a3/0.5 c4/2 | c4/2 r/1 f4/1 | d4/1 c4/1 c4/1 b3/1 | c4/0.5 d4/0.5 e4/1 r/1 e4/1 | g4/1 f4/1 f4/1 f4/1 | e4/2 d4/2 | d4/2 f4/1 d4/1 | e4/1 f4/1 g4/1 c4/1 | c4/2',
  'c4/2 | c4/1 a3/1 bb3/1 a3/1 | g3/2 f3/2 | f3/2 a3/1 c4/1 | bb3/1 a3/2 g3/1 | a3/2 r/1 c4/1 | bb3/1 a3/1 a3/1 g3/1 | g3/2 r/1 g3/1 | g3/1 a3/1 bb3/1 a3/1 | g3/2 f#3/2 | g3/2 c4/1 bb3/1 | a3/2 g3/2 | a3/2',
  'f3/2 | f3/1 f3/1 bb3/1 f3/1 | c3/2 d3/2 | bb2/2 f3/1 e3/1 | d3/2 c3/2 | f2/2 r/1 f3/1 | g3/1 a3/1 f3/1 g3/1 | c3/2 r/1 c3/1 | e3/1 f3/1 bb2/1 f3/1 | c3/2 d3/2 | g2/2 a2/1 bb2/1 | c3/2 c3/2 | f2/2',
]

/** Our own tune for the fiddler, a small slow waltz. */
export const WALTZ = [
  'c5/1 a4/1 f4/1 | g4/1 a4/0.5 bb4/0.5 g4/1 | a4/1 f4/1 d4/1 | e4/2 c4/1 | f4/1 a4/1 c5/1 | d5/1 c5/0.5 bb4/0.5 a4/1 | g4/1 e4/1 g4/1 | f4/3',
  'd5/1 d5/0.5 c5/0.5 bb4/1 | c5/1 a4/1 f4/1 | bb4/1 bb4/0.5 a4/0.5 g4/1 | a4/2 c5/1 | d5/1 f5/1 d5/1 | c5/1 a4/1 f4/1 | g4/1 bb4/0.5 a4/0.5 g4/1 | f4/3',
]

/** Our own tune for the band, a quick march in two beats: the tune, the chords above and the low notes. */
export const MARCH = [
  'c5/1 c5/0.5 d5/0.5 | c5/1 a4/1 | f4/1 a4/0.5 c5/0.5 | bb4/1 g4/1 | bb4/1 bb4/0.5 c5/0.5 | bb4/1 g4/1 | e4/1 g4/0.5 bb4/0.5 | a4/2 | c5/1 c5/0.5 d5/0.5 | c5/1 f5/1 | d5/1 bb4/0.5 d5/0.5 | c5/1 a4/1 | bb4/1 g4/0.5 a4/0.5 | bb4/0.5 a4/0.5 g4/0.5 e4/0.5 | f4/1 a4/1 | f4/2',
  'r/1 a4/1 | r/1 a4/1 | r/1 a4/1 | r/1 e4/1 | r/1 e4/1 | r/1 e4/1 | r/1 e4/1 | r/1 f4/1 | r/1 a4/1 | r/1 a4/1 | r/1 f4/1 | r/1 f4/1 | r/1 d4/1 | r/1 e4/1 | r/1 f4/1 | a3/1 r/1',
  'f3/1 c3/1 | f3/1 c3/1 | f3/1 c3/1 | c3/1 g3/1 | c3/1 g3/1 | c3/1 g3/1 | c3/1 e3/1 | f3/1 c3/1 | f3/1 c3/1 | f3/1 a3/1 | bb2/1 f3/1 | f3/1 c3/1 | g3/1 d3/1 | c3/1 g3/1 | f3/1 c3/1 | f3/1 r/1',
]

/** Our own tune for the mice, a quick polka: the violin, the trumpet on the weak half beats, and the bass. */
export const POLKA = [
  'c6/0.5 a5/0.5 f5/0.5 a5/0.5 | c6/1 c6/1 | d6/0.5 bb5/0.5 g5/0.5 bb5/0.5 | d6/1 d6/1 | c6/0.5 bb5/0.5 a5/0.5 g5/0.5 | a5/0.5 bb5/0.5 c6/1 | bb5/0.5 a5/0.5 g5/0.5 e5/0.5 | f5/1 r/1 | a5/0.5 a5/0.5 c6/0.5 a5/0.5 | g5/1 e5/1 | g5/0.5 g5/0.5 bb5/0.5 g5/0.5 | f5/1 a5/1 | d6/0.5 c6/0.5 bb5/0.5 a5/0.5 | g5/0.5 a5/0.5 bb5/1 | a5/0.5 c6/0.5 g5/0.5 e5/0.5 | f5/1 f6/1',
  ['a4', 'a4', 'bb4', 'bb4', 'g4', 'a4', 'bb4', 'a4', 'a4', 'g4', 'bb4', 'a4', 'bb4', 'g4', 'bb4', 'a4'].map((note) => `r/0.5 ${note}/0.5 r/0.5 ${note}/0.5`).join(' | '),
  'f3/1 c3/1 | f3/1 c3/1 | bb2/1 f3/1 | g3/1 d3/1 | c3/1 e3/1 | f3/1 c3/1 | c3/1 g3/1 | f3/1 c3/1 | f3/1 c3/1 | c3/1 g3/1 | c3/1 e3/1 | f3/1 c3/1 | bb2/1 f3/1 | c3/1 g3/1 | c3/1 e3/1 | f3/1 f3/1',
]
