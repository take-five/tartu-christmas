import { Channel, startLoop } from './Channel.js'
import { hear } from './ear.js'

/** People in the same square of this size, in metres, talk as one group. */
const CELL = 12
/** A group of this many people has half of the full loudness. A person alone hardly talks. */
const MANY = 6
const LOUDNESS = 0.8
/** The size of a group and how far it is heard, in metres. */
const [NEAR, REACH] = [3.5, 65]
/** Only the loudest groups have a voice. */
export const VOICES = 6
/** A group with a voice counts as louder by this factor, so that two similar groups don't take turns. */
const KEEPS = 1.4
/** Seconds that a voice needs to become silent before it can move to another group. */
const FADE = 1.6

/** Groups of people at their places: { key, x, y, z, count }. */
function groupsOf(people) {
  const groups = new Map()
  for (const { x, y, z } of people) {
    const key = `${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`
    const group = groups.get(key) ?? { key, x: 0, y: 0, z: 0, count: 0 }
    groups.set(key, group)
    group.count++
    group.x += (x - group.x) / group.count
    group.y += (y + 1.6 - group.y) / group.count
    group.z += (z - group.z) / group.count
  }
  return [...groups.values()]
}

/** The loudest groups for the player, with { gain, pan, cutoff }. `held` has the keys of the groups that have a voice now. */
export function groupsHeard(ear, people, held = new Set(), voices = VOICES) {
  const rank = ({ key, gain }) => gain * (held.has(key) ? KEEPS : 1)
  return groupsOf(people)
    .map((group) => {
      const size = group.count ** 1.6 / (group.count ** 1.6 + MANY ** 1.6)
      const { gain, ...way } = hear(ear, { ...group, near: NEAR, reach: REACH })
      return { ...group, ...way, gain: gain * size }
    })
    .filter(({ gain }) => gain > 0.002)
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, voices)
}

/** The murmur of the people. Each voice stays at one group, so the player can walk past it and leave it behind. */
export class Crowd {
  constructor({ context, sounds, world }) {
    // The same recording starts at a different place in each voice, so no two of them say the same.
    this.voices = Array.from({ length: VOICES }, (_, i) => {
      const channel = new Channel(context, world)
      startLoop(context, sounds.get(i % 2 ? 'murmur2' : 'murmur'), channel.input, i / VOICES)
      return { channel, key: null, freeAt: 0 }
    })
  }

  update({ t, ear, people }) {
    const heard = groupsHeard(ear, people, new Set(this.voices.map((v) => v.key)))
    const byKey = new Map(heard.map((group) => [group.key, group]))
    for (const voice of this.voices) {
      if (voice.key === null || byKey.has(voice.key)) continue
      voice.channel.set({ ...voice.last, gain: 0 }, FADE / 5)
      Object.assign(voice, { key: null, freeAt: t + FADE })
    }
    for (const group of heard) {
      let voice = this.voices.find((v) => v.key === group.key)
      if (!voice) {
        voice = this.voices.find((v) => v.key === null && v.freeAt <= t)
        if (!voice) continue
        voice.key = group.key
        voice.channel.jumps = true
      }
      const { gain, pan, cutoff } = group
      voice.last = { gain: gain * LOUDNESS, pan, cutoff }
      voice.channel.set(voice.last, 0.25)
    }
  }
}
