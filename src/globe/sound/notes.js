/** Notes are planned this many seconds before they sound, so a picture that comes late does not move them. */
export const AHEAD = 0.6
/** Seconds in which a note of a pipe or of the pad comes and goes. */
const EDGES = { pad: [0.9, 1.3], pipe: [0.07, 0.16], rubbed: [0.09, 0.2], reed: [0.03, 0.07] }

/** Plays one note with a sound from samples.js. A struck note fades by itself, and one that can go round needs `lasts`, its length in seconds. */
export function playNote(context, { buffer, loop }, instrument, output, { when, gain, rate, lasts }) {
  const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate, loop: Boolean(loop) })
  const level = new GainNode(context, { gain: loop ? 0 : gain })
  source.connect(level).connect(output)
  source.start(when)
  if (!loop) return
  const [comes, goes] = EDGES[instrument]
  const top = when + Math.min(comes, lasts / 2)
  const end = when + lasts
  level.gain.setValueAtTime(0, when)
  level.gain.linearRampToValueAtTime(gain, top)
  level.gain.setValueAtTime(gain, Math.max(top, end - goes / 4))
  level.gain.linearRampToValueAtTime(0, end + goes)
  source.stop(end + goes + 0.02)
}

/** Gives the events of a list whose time has come. `events` have `at` in seconds after the start. */
export class Reader {
  #next = 0

  constructor(events, start, from = 0) {
    Object.assign(this, { events, start })
    while (this.#next < events.length && events[this.#next].at < from) this.#next++
  }

  /** The events up to `AHEAD` seconds after `now`, each with the time `when`. After a long stop of the page all later notes move, so that they do not come at once. */
  take(now) {
    const taken = []
    const { events } = this
    const late = now - this.start - (events[this.#next]?.at ?? Infinity)
    if (late > 0) this.start += late
    for (; this.#next < events.length && this.start + events[this.#next].at < now + AHEAD; this.#next++) taken.push({ ...events[this.#next], when: this.start + events[this.#next].at })
    return taken
  }
}
