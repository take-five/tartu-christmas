import { rng } from '../../random.js'
import { another, playOne } from '../../sound/Channel.js'
import { hear } from '../../sound/ear.js'
import { rowOf } from './samples.js'

/** The size of a voice and how far it is heard, in metres. Farther away the square stays quiet. */
const [NEAR, REACH] = [1.2, 7]
const LOUD = { small: 0.09, large: 0.11, bear: 0.13 }
/** Seconds between two voices, and until the same figure speaks again. */
const [PAUSE, AGAIN] = [[5, 13], 30]

export const voiceOf = ({ figure, age }) => (figure === 'bear' && age !== 'child' ? 'bear' : age === 'child' ? 'small' : 'large')

/** Now and then one of the figures beside the player says something without words. One voice at a time, and those who move their mouth come first. */
export class Figures {
  #next
  #last = {}
  #spoke = new WeakMap()

  constructor({ context, sounds, world }, random = rng(Date.now())) {
    Object.assign(this, { context, sounds, world, random })
    this.#next = random.range(2, 5)
  }

  update({ t, ear, people }) {
    if (t < this.#next) return
    const near = people.filter((p) => Math.hypot(p.x - ear.x, p.z - ear.z) < REACH && t - (this.#spoke.get(p) ?? -Infinity) > AGAIN)
    const speaking = near.filter(({ gaze }) => gaze?.face?.isSpeaking)
    const who = this.random.pick(speaking.length ? speaking : near)
    if (!who) return
    this.#spoke.set(who, t)
    this.#next = t + this.random.range(...PAUSE)
    const kind = voiceOf(who.character)
    const row = rowOf(kind)
    this.#last[kind] = another(this.#last[kind] ?? -1, row.length, this.random)
    const { gain, pan } = hear(ear, { x: who.x, y: who.y + 1.2, z: who.z, near: NEAR, reach: REACH })
    playOne(this.context, this.sounds.get(row[this.#last[kind]]), 0, this.world, { gain: gain * LOUD[kind], pan, rate: this.random.range(0.98, 1.02) })
  }
}
