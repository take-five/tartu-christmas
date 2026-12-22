import { Channel, startLoop } from './Channel.js'

/** A person at this distance, in metres, counts half. */
const HALF = 7
/** With this many people beside the player the murmur has half of its loudness. A few people alone are quiet. */
const MANY = 9
const LOUDNESS = 0.36

/** The talk around the player: { level, pan, cutoff }, with a level from 0 to 1. */
export function crowdAround(ear, people) {
  let [sum, side, far] = [0, 0, 0]
  for (const { x, y, z } of people) {
    const [dx, dy, dz] = [x - ear.x, y + 1.6 - ear.y, z - ear.z]
    const distance = Math.hypot(dx, dy, dz)
    const weight = 1 / (1 + (distance / HALF) ** 2)
    sum += weight
    far += weight * distance
    side += (weight * (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw))) / Math.max(2, distance)
  }
  if (!sum) return { level: 0, pan: 0, cutoff: 1200 }
  const level = sum ** 1.6 / (sum ** 1.6 + MANY ** 1.6)
  return { level, pan: side / sum, cutoff: Math.max(900, 9000 / (1 + (far / sum / 22) ** 2)) }
}

/** The murmur of voices. Two loops of different length do not repeat together for 6 minutes. */
export class Crowd {
  constructor({ context, sounds, world }) {
    this.channels = ['murmur', 'murmur2'].map((name, i) => {
      const channel = new Channel(context, world)
      startLoop(context, sounds.get(name), channel.input, 0.3 * i)
      return channel
    })
  }

  update({ ear, people }) {
    const { level, pan, cutoff } = crowdAround(ear, people)
    this.channels.forEach((channel, i) => channel.set({ gain: level * LOUDNESS, pan: 0.7 * pan + (i ? 0.45 : -0.45), cutoff }, 0.4))
  }
}
