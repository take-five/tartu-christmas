import { Channel } from '../../sound/Channel.js'
import { concertHeard, nextStep } from '../../sound/Concerts.js'
import { Reader, playNote } from './notes.js'
import { soundFor } from './samples.js'

const LOUD = { pipe: 0.24, rubbed: 0.3, reed: 0.2, string: 0.5 }

/** The choir and the fiddler play notes from pieces.js where the city plays recordings, see src/sound/Concerts.js. */
export class Players {
  #voices = new Map()

  constructor({ context, sounds, world }) {
    Object.assign(this, { context, sounds, world })
  }

  update({ ear, concerts }) {
    for (const [concert, voice] of this.#voices) if (!concerts.includes(concert)) {
      this.#stop(voice)
      this.#voices.delete(concert)
    }
    for (const concert of concerts) if (concert.piece.events) {
      if (!this.#voices.has(concert)) this.#voices.set(concert, { channel: null, reader: null })
      this.#play(this.#voices.get(concert), concert, concertHeard(ear, concert))
    }
  }

  #play(voice, concert, heard) {
    const { context, world } = this
    const { piece: { events } } = concert
    const now = context.currentTime
    const { start, stop, sync } = nextStep({ isLoaded: true, began: voice.reader?.start ?? null, now, gain: heard.gain }, concert)
    if (stop) return this.#stop(voice)
    if (sync !== undefined) concert.at = sync
    if (start !== undefined) Object.assign(voice, { channel: new Channel(context, world), reader: new Reader(events, now - start, start) })
    if (!voice.reader) return
    voice.channel.set(heard, 0.2)
    for (const { note, gain, lasts, when, instrument = concert.piece.instrument } of voice.reader.take(now)) {
      const { name, rate } = soundFor(instrument, note)
      playNote(context, this.sounds.get(name), instrument, voice.channel.input, { when, gain: gain * LOUD[instrument], rate, lasts })
    }
  }

  /** The notes that are planned already end by themselves, and nobody hears them. */
  #stop(voice) {
    voice.channel?.set({ gain: 0 }, 0.05)
    Object.assign(voice, { channel: null, reader: null })
  }
}
