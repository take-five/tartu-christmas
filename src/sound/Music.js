import { STALLS, place } from '../square/layout.js'
import { Channel, playOne } from './Channel.js'
import { CAROLS, arrange } from './carols.js'
import { hear } from './ear.js'

/** The notes of this many seconds are ready, so that a slow frame does not delay one. */
const AHEAD = 0.8
/** Quiet seconds between two songs. */
const PAUSE = 7
const LOUDNESS = 0.45

const mean = (key) => STALLS.reduce((sum, s) => sum + s[key], 0) / STALLS.length
const [x, z] = place(mean('u'), mean('v'))

/** The recorded tone nearest to a note, and how much faster it must play. */
export function toneFor(tones, midi) {
  const k = tones.reduce((best, tone, i) => (Math.abs(tone - midi) < Math.abs(tones[best] - midi) ? i : best), 0)
  return { k, rate: 2 ** ((midi - tones[k]) / 12) }
}

/** A kannel that plays Christmas songs in the middle of the market. */
export class Music {
  songs = CAROLS.map(arrange)
  song = 0
  next = 0
  start = null

  constructor({ context, sounds, world }, ground) {
    this.context = context
    this.kannel = sounds.get('kannel')
    this.channel = new Channel(context, world)
    this.place = { x, y: ground(x, z) + 3, z, near: 13, reach: 190 }
  }

  update({ ear }) {
    const { gain, pan, cutoff } = hear(ear, this.place)
    this.channel.set({ gain: gain * LOUDNESS, pan, cutoff }, 0.3)
    const now = this.context.currentTime
    // Nobody hears the market from far away. The song begins again when the player comes back.
    if (!gain) this.start = null
    else this.play(now)
  }

  play(now) {
    if (this.start === null) Object.assign(this, { start: now + 1, next: 0 })
    const { notes, seconds } = this.songs[this.song]
    while (this.next < notes.length && this.start + notes[this.next].at < now + AHEAD) {
      const { at, midi, gain } = notes[this.next++]
      const { k, rate } = toneFor(this.kannel.notes, midi)
      playOne(this.context, this.kannel, k, this.channel.input, { gain, rate, when: Math.max(now, this.start + at) })
    }
    if (now < this.start + seconds + PAUSE) return
    Object.assign(this, { song: (this.song + 1) % this.songs.length, start: now, next: 0 })
  }
}
