import pieces from './pieces.json' with { type: 'json' }

/**
 * The clock of people who make music at one place: a piece, a pause, and the piece again. The sound reads `file`, `at` and the place,
 * see src/sound/Concerts.js, and the hands and mouths move with `note` and `loud`. So they also move when the sound is off.
 */
export class Performance {
  /** Seconds since the start of the piece, or null in a pause. The sound sets it to the moment that is heard. */
  at = null

  /**
   * `piece` is a name in pieces.json, or a piece with the same fields that no recording belongs to. `place` is { near, reach, loudness }, see ear.js. The story adds x, y and z. `first` and `pause` are ranges of quiet seconds before the
   * first piece and between two of them, and `mayStart()` can hold the start back. `slides` has the positions of the trombones for each note.
   */
  constructor(piece, place, { random, first, pause, mayStart = () => true }) {
    const { seconds, step, loud, notes, slides } = typeof piece === 'string' ? pieces[piece] : piece
    Object.assign(this, place, { piece, file: typeof piece === 'string' ? `music/${piece}.mp4` : null, seconds, step, digits: loud, notes, slides, random, pause, mayStart, left: random.range(...first) })
  }

  update(dt) {
    if (this.at === null) {
      this.left -= dt
      if (this.left <= 0 && this.mayStart()) this.at = 0
      return
    }
    this.at += dt
    if (this.at >= this.seconds) Object.assign(this, { at: null, left: this.random.range(...this.pause) })
  }

  /** How loud the piece is now, from 0 to 1. */
  get loud() {
    if (this.at === null) return 0
    const f = this.at / this.step
    const k = Math.floor(f)
    const [a, b] = [k, k + 1].map((i) => Number(this.digits[i] ?? 0) / 9)
    return a + (b - a) * (f - k)
  }

  /** The last note: { index, share, gap }. `gap` is the time to the next one in seconds, and `share` the part of it that has passed. Null before the first note. */
  get note() {
    if (this.at === null) return null
    const index = this.notes.findLastIndex((t) => t <= this.at)
    if (index < 0) return null
    const gap = (this.notes[index + 1] ?? this.seconds) - this.notes[index]
    return { index, gap, share: Math.min(1, (this.at - this.notes[index]) / gap) }
  }
}
