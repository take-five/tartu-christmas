import { SPEAKERS, SPEAKER_HEIGHT, place } from '../square/layout.js'
import { Channel } from './Channel.js'
import { hear } from './ear.js'
import { fetchSound } from './pack.js'

/** Songs from tools/sound/carols.py. Both are the same carol, so the pause between them is long. */
export const SONGS = ['music/silentNightViolin.mp4', 'music/silentNightGuitars.mp4']
/** A small speaker: its size for the sound, how far it is heard, and from where the song is loaded, in metres. */
const [NEAR, REACH, LOAD] = [2.5, 65, 40]
const LOUDNESS = 0.3
/** Quiet seconds between two songs, and before the first one when the player comes near. */
const [PAUSE, FIRST] = [20, 1.5]
/** Seconds of the fade when the player leaves. */
const FADE = 0.15

/** How each speaker reaches the player: [{ gain, pan, cutoff }]. */
export const speakersHeard = (ear, speakers) => speakers.map((at) => {
  const { gain, pan, cutoff } = hear(ear, { ...at, near: NEAR, reach: REACH })
  return { gain: gain * LOUDNESS, pan, cutoff }
})

/** What the music does now: { load } gets the song, { start } plays it, { stop } ends it, and { drop } gives its memory back. `away` is the distance to the nearest speaker. */
export function musicStep({ away, isLoaded, isLoading, isPlaying, now, from }) {
  if (away > REACH) {
    if (isPlaying) return { stop: true }
    if (away > REACH + LOAD) return isLoaded ? { drop: true } : {}
  }
  if (!isLoaded) return isLoading ? {} : { load: true }
  return !isPlaying && away <= REACH && now >= from ? { start: true } : {}
}

/** The same song from all small speakers of the market, one song after the other. Only one song is in memory. */
export class Music {
  #song = 0
  #buffer = null
  #isLoading = false
  #source = null
  /** The time of the audio from which the next song may start. */
  #from = FIRST

  constructor({ context, world }, ground) {
    this.context = context
    this.speakers = SPEAKERS.map(({ u, v }) => {
      const [x, z] = place(u, v)
      return { x, y: ground(x, z) + SPEAKER_HEIGHT, z }
    })
    this.channels = this.speakers.map(() => new Channel(context, world))
  }

  update({ ear, isStill }) {
    const now = this.context.currentTime
    const isSilent = this.speakers.some(({ x, z }) => isStill?.(x, z))
    const away = isSilent ? Infinity : Math.min(...this.speakers.map(({ x, z }) => Math.hypot(x - ear.x, z - ear.z)))
    const { load, start, stop, drop } = musicStep({ away, isLoaded: Boolean(this.#buffer), isLoading: this.#isLoading, isPlaying: Boolean(this.#source), now, from: this.#from })
    if (load) this.#load()
    if (start) this.#start()
    if (stop) this.#stop(now)
    if (drop) this.#buffer = null
    if (away > REACH) return
    speakersHeard(ear, this.speakers).forEach((heard, i) => this.channels[i].set(heard, 0.2))
  }

  async #load() {
    this.#isLoading = true
    try {
      this.#buffer = await this.context.decodeAudioData(await fetchSound(SONGS[this.#song]))
      this.#isLoading = false
    } catch (error) {
      // `#isLoading` stays, so the market does not ask again.
      console.warn('The market has no music:', error)
    }
  }

  #start() {
    const source = new AudioBufferSourceNode(this.context, { buffer: this.#buffer })
    for (const { input } of this.channels) source.connect(input)
    source.onended = () => {
      source.disconnect()
      if (this.#source !== source) return
      this.#source = this.#buffer = null
      this.#song = (this.#song + 1) % SONGS.length
      this.#from = this.context.currentTime + PAUSE
    }
    source.start()
    this.#source = source
  }

  #stop(now) {
    for (const channel of this.channels) channel.set({ gain: 0 }, FADE / 3)
    this.#source.stop(now + FADE * 2)
    this.#source = null
    this.#from = now + FIRST
  }
}
