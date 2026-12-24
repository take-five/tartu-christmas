import { Channel } from './Channel.js'
import { hear } from './ear.js'

/** A recording is loaded this many metres before the player can hear it. */
export const LOAD = 40
/** The people may be this many seconds away from the sound. */
const APART = 0.1
/** Seconds of the fade at the end of a piece that stops early. */
const FADE = 0.15

/** How a concert reaches the player: { gain, pan, cutoff }. `concert` is { x, y, z, near, reach, loudness }. */
export function concertHeard(ear, concert) {
  const { gain, pan, cutoff } = hear(ear, concert)
  return { gain: gain * concert.loudness, pan, cutoff }
}

/**
 * What the sound of a concert does now: { load } gets the file, { start } plays it from this second, { stop } ends it, and { sync } tells
 * the people the second that is heard. `began` is the time of the audio at the first second of the piece, or null when nothing plays.
 */
export function nextStep({ isLoaded, isLoading, began, now, gain, away }, { at, reach }) {
  if (began !== null) {
    if (at === null || !gain) return { stop: true }
    return Math.abs(now - began - at) > APART ? { sync: now - began } : {}
  }
  if (!isLoaded) return isLoading || away > reach + LOAD ? {} : { load: true }
  return at !== null && gain ? { start: at } : {}
}

/** Recordings of people who make music in a street scene. Each one is loaded when the player comes near, and given back when its scene ends. */
export class Concerts {
  #voices = new Map()

  constructor({ context, world }) {
    Object.assign(this, { context, world })
  }

  /** `concerts` are { file, x, y, z, near, reach, loudness, at }, see src/scenes/music/Performance.js. */
  update({ ear, concerts }) {
    for (const [concert, voice] of this.#voices) if (!concerts.includes(concert)) {
      this.#stop(voice)
      this.#voices.delete(concert)
    }
    for (const concert of concerts) {
      if (!this.#voices.has(concert)) this.#voices.set(concert, { channel: null, buffer: null, isLoading: false, source: null, began: null })
      this.#play(this.#voices.get(concert), concert, ear)
    }
  }

  #play(voice, concert, ear) {
    const { context } = this
    const heard = concertHeard(ear, concert)
    const away = Math.hypot(concert.x - ear.x, concert.z - ear.z)
    const { load, start, stop, sync } = nextStep({ isLoaded: Boolean(voice.buffer), isLoading: voice.isLoading, began: voice.began, now: context.currentTime, gain: heard.gain, away }, concert)
    if (load) this.#load(voice, concert.file)
    if (stop) this.#stop(voice)
    if (sync !== undefined) concert.at = sync
    if (start !== undefined) this.#start(voice, start)
    voice.channel?.set(heard, 0.2)
  }

  async #load(voice, file) {
    voice.isLoading = true
    try {
      const response = await fetch(`./${file}`)
      if (!response.ok) throw new Error(`${file} is missing (${response.status})`)
      voice.buffer = await this.context.decodeAudioData(await response.arrayBuffer())
      voice.isLoading = false
    } catch (error) {
      // `isLoading` stays, so this scene does not ask again.
      console.warn('A street scene has no music:', error)
    }
  }

  #start(voice, at) {
    const { context, world } = this
    voice.channel = new Channel(context, world)
    voice.source = new AudioBufferSourceNode(context, { buffer: voice.buffer })
    voice.source.connect(voice.channel.input)
    voice.source.start(0, at)
    voice.began = context.currentTime - at
  }

  #stop(voice) {
    const { channel, source } = voice
    if (!source) return
    channel.set({ gain: 0 }, FADE / 3)
    source.stop(this.context.currentTime + FADE * 2)
    source.onended = () => channel.level.disconnect()
    Object.assign(voice, { channel: null, source: null, began: null })
  }
}
