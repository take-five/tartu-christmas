/**
 * Old Christmas songs that are free for everybody, in an arrangement for this project. A note is its name and its length in beats,
 * and `-` is a pause. `|` ends a bar. `up` is the length of the notes before the first bar.
 * `chords` has one chord for each bar, or two with a `/` for its halves.
 */
export const CAROLS = [
  {
    name: 'Püha öö (Stille Nacht), Franz Xaver Gruber, 1818',
    metre: 3, tempo: 84,
    tune: `G4:1.5 A4:.5 G4 | E4:3 | G4:1.5 A4:.5 G4 | E4:3 | D5:2 D5 | B4:3 | C5:2 C5 | G4:3 |
      A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 | A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 |
      D5:2 D5 | F5:1.5 D5:.5 B4 | C5:3 | E5:3 | C5 G4 E4 | G4:1.5 F4:.5 D4 | C4:3 | C4:2 -`,
    chords: 'C C C C G G C C F F C C F F C C G G C C C G C C',
  },
  {
    name: 'Oh kuusepuu (O Tannenbaum), old German tune, printed in 1799',
    metre: 3, tempo: 88, up: 1,
    tune: `C4 | F4:.75 F4:.25 F4 G4 | A4:.75 A4:.25 A4:1.5 A4:.5 | G4:.5 A4:.5 Bb4 E4 | G4 F4 C4 |
      F4:.75 F4:.25 F4 G4 | A4:.75 A4:.25 A4:1.5 A4:.5 | G4:.5 A4:.5 Bb4 E4 | G4 F4 -:.5 C5:.5 |
      C5:.5 A4:.5 D5:1.5 C5:.5 | C5:.5 Bb4:.5 Bb4:1.5 Bb4:.5 | Bb4:.5 G4:.5 C5:1.5 Bb4:.5 | Bb4:.5 A4:.5 A4 C4 |
      F4:.75 F4:.25 F4 G4 | A4:.75 A4:.25 A4:1.5 A4:.5 | G4:.5 A4:.5 Bb4 E4 | G4 F4:2`,
    chords: 'F F C C/F F F C C/F F C C F F F C C/F',
  },
  {
    name: 'Oh tulge, kõik usklikud (Adeste Fideles), John Francis Wade, 1751',
    metre: 4, tempo: 92, up: 1,
    tune: `G4 | G4:2 D4 G4 | A4:2 D4:2 | B4 A4 B4 C5 | B4:2 A4 G4 | G4:2 F#4 E4 | F#4 G4 A4 B4 | F#4:2 E4:1.5 D4:.5 | D4:3 - |
      D5:2 C5 B4 | C5:2 B4:2 | A4 B4 G4 A4 | F#4:1.5 E4:.5 D4 G4 | G4 F#4 G4 A4 | G4:2 D4 B4 | B4 A4 B4 C5 | B4:2 A4 B4 |
      C5 B4 A4 G4 | F#4:2 G4 C5 | B4:2 A4:1.5 G4:.5 | G4:4`,
    chords: 'G D G G/D Em D D/A D G Am/G D D G G G G/D Am D G/D G',
  },
  {
    name: 'Tempus adest floridum, spring song, printed in 1582, known as Good King Wenceslas',
    metre: 4, tempo: 104,
    tune: `G4 G4 G4 A4 | G4 G4 D4:2 | E4 D4 E4 F#4 | G4:2 G4:2 | G4 G4 G4 A4 | G4 G4 D4:2 | E4 D4 E4 F#4 | G4:2 G4:2 |
      D5 C5 B4 A4 | B4 A4 G4:2 | E4 D4 E4 F#4 | G4:2 G4:2 | D4 D4 E4 F#4 | G4 G4 A4:2 | D5 C5 B4 A4 | G4:2 C5:2 | G4:4`,
    chords: 'G G/D C/D G G G/D C/D G G G C/D G D G/D G Em/C G',
  },
  {
    name: 'Aisakell (Jingle Bells), refrain, James Lord Pierpont, 1857',
    metre: 4, tempo: 116,
    tune: `B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | B4 A4 A4 B4 | A4:2 D5:2 |
      B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | D5 D5 C5 A4 | G4:4`,
    chords: 'G G G G C G A D G G G G C G D G',
  },
]

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const pitch = (name) => STEPS[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0)

/** The bars of a song: lists of { midi, beats }, where midi is null for a pause. */
export const barsOf = ({ tune }) => tune.split('|').map((bar) => bar.trim().split(/\s+/).map((note) => {
  const [name, beats = 1] = note.split(':')
  return { midi: name === '-' ? null : 12 * (Number(name.at(-1)) + 1) + pitch(name), beats: Number(beats) }
}))

/** The three tones of a chord as steps from C, the lowest one first. */
export function toneNames(chord) {
  const root = pitch(chord)
  return [root, root + (chord.endsWith('m') ? 3 : 4), root + 7].map((n) => n % 12)
}

/** The nearest midi number at or above `from` for a tone. */
const above = (from, tone) => from + ((((tone - from) % 12) + 12) % 12)

/** All notes of a song for one kannel: { notes: [{ at, midi, gain }], seconds }, sorted by time in seconds. */
export function arrange(carol) {
  const { metre, tempo, up = 0, chords } = carol
  const beat = 60 / tempo
  const notes = []
  let at = 0
  for (const { midi, beats } of barsOf(carol).flat()) {
    if (midi !== null) notes.push({ at: at * beat, midi, gain: 1 })
    at += beats
  }
  chords.split(' ').forEach((names, bar) => {
    const [first, second = first] = names.split('/')
    const start = up + bar * metre
    notes.push({ at: start * beat, midi: above(43, toneNames(first)[0]), gain: 0.55 })
    for (let k = 1; k < metre; k++) {
      const tones = toneNames(k * 2 >= metre ? second : first)
      notes.push({ at: (start + k) * beat, midi: above(52, tones[k % 3]), gain: 0.32 })
    }
  })
  return { notes: notes.sort((a, b) => a.at - b.at), seconds: at * beat }
}
