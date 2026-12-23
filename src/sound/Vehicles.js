import { Channel, approach, playOne, startLoop } from './Channel.js'
import { hear } from './ear.js'

/** Kinds of vehicles. `pitch` is the engine compared with the recording of a small lorry, and `near` the size of the sound in metres. */
const KINDS = {
  bus: { pitch: 0.8, engine: 0.5, tyres: 0.34, near: 5 },
  lorry: { pitch: 0.88, engine: 0.5, tyres: 0.36, near: 5 },
  car: { pitch: 1.3, engine: 0.14, tyres: 0.3, near: 3.5 },
  // Its brush is louder than its tyres, and it drives at a walking pace.
  tractor: { pitch: 0.95, engine: 0.15, tyres: 2.6, near: 3 },
}
const REACH = 110
/** Only the nearest vehicles have a sound. */
const VOICES = 4
/** The top speed of each gear, in m/s. */
const GEARS = [4, 8, 13, 20, 32]
/** From here the doors count as open or closed. */
const [SHUT, WIDE] = [0.02, 0.98]

/** The speed of the engine compared with standing still, 1 to 1.95. */
export function engineSpeed(speed) {
  if (speed < 0.3) return 1
  const gear = GEARS.findIndex((top) => speed < top)
  if (gear < 0) return 1.95
  const from = gear ? GEARS[gear - 1] : 0
  return (gear ? 1.35 : 1.1) + (gear ? 0.6 : 0.85) * ((speed - from) / (GEARS[gear] - from))
}

/** 'open' or 'close' when the doors begin to move, else null. */
export function doorMove(before, now) {
  if (before === undefined || now === before) return null
  if (before <= SHUT && now > SHUT) return 'open'
  return before >= WIDE && now < WIDE ? 'close' : null
}

/** The nearest vehicles that can be heard. The one that carries the player is first. */
export const heard = (ear, vehicles) => vehicles
  .map((vehicle) => ({ vehicle, distance: vehicle.inside ? 0 : Math.hypot(vehicle.x - ear.x, vehicle.y - ear.y, vehicle.z - ear.z) }))
  .filter(({ distance }) => distance < REACH)
  .sort((a, b) => a.distance - b.distance)
  .slice(0, VOICES)
  .map(({ vehicle }) => vehicle)

/** One engine with its tyres. It moves from vehicle to vehicle. */
class Voice {
  vehicle = null
  lastSpeed = 0

  constructor({ context, sounds, world, near }, share) {
    this.context = context
    // Inside a vehicle the player hears it directly, and the world only through its walls.
    this.outside = new Channel(context, world)
    this.inside = new Channel(context, near)
    this.engineLevel = new GainNode(context, { gain: 0 })
    this.tyreLevel = new GainNode(context, { gain: 0 })
    this.engine = startLoop(context, sounds.get('engine'), this.engineLevel, share)
    startLoop(context, sounds.get('noise'), this.tyreLevel, share)
    for (const level of [this.engineLevel, this.tyreLevel]) for (const channel of [this.outside, this.inside]) level.connect(channel.input)
  }

  take(vehicle) {
    this.vehicle = vehicle
    this.lastSpeed = vehicle.speed
    this.jumps = this.outside.jumps = this.inside.jumps = true
  }

  update(ear, vehicle, dt) {
    const kind = KINDS[vehicle.kind]
    const { context } = this
    const gains = vehicle.speed > this.lastSpeed + 0.15 * dt
    const slows = vehicle.speed < this.lastSpeed - 0.15 * dt
    this.lastSpeed = vehicle.speed
    // A voice that has a new vehicle is still silent, so it can jump.
    const seconds = this.jumps ? 0.005 : 0.22
    this.jumps = false
    approach(context, this.engine.playbackRate, kind.pitch * engineSpeed(vehicle.speed), seconds)
    approach(context, this.engineLevel.gain, kind.engine * (gains ? 1.25 : slows ? 0.7 : 0.9), 0.3)
    approach(context, this.tyreLevel.gain, kind.tyres * Math.min(1, vehicle.speed / 14) ** 1.3, 0.3)
    this.outside.set(vehicle.inside ? { gain: 0 } : hear(ear, { ...vehicle, near: kind.near, reach: REACH }))
    this.inside.set({ gain: vehicle.inside ? 0.8 : 0, cutoff: 480 })
  }

  drop() {
    this.vehicle = null
    this.outside.set({ gain: 0 }, 0.06)
    this.inside.set({ gain: 0 }, 0.06)
    this.freeAt = this.context.currentTime + 0.4
  }

  get isFree() {
    return !this.vehicle && this.context.currentTime >= (this.freeAt ?? 0)
  }
}

/**
 * Engines, tyres and doors of everything that drives. A vehicle is
 * { key, kind, x, y, z, speed, doors, inside }: `key` stays the same for one vehicle, `kind` is one of KINDS, `speed` is in m/s,
 * `doors` goes from 0 (closed) to 1 (open) or is missing, and `inside` is true while the player rides in it.
 */
export class Vehicles {
  doors = new Map()

  constructor(output) {
    this.output = output
    this.voices = Array.from({ length: VOICES }, (_, i) => new Voice(output, i / VOICES))
  }

  update({ ear, vehicles, dt }) {
    const near = heard(ear, vehicles)
    const byKey = new Map(near.map((v) => [v.key, v]))
    for (const voice of this.voices) if (voice.vehicle && !byKey.has(voice.vehicle.key)) voice.drop()
    for (const vehicle of near) {
      let voice = this.voices.find((v) => v.vehicle?.key === vehicle.key)
      if (!voice) {
        voice = this.voices.find((v) => v.isFree)
        // The next update finds a voice that has become silent.
        if (!voice) continue
        voice.take(vehicle)
      }
      voice.vehicle = vehicle
      voice.update(ear, vehicle, dt)
    }
    this.moveDoors(ear, near)
  }

  moveDoors(ear, near) {
    const { context, sounds, world, near: direct } = this.output
    const now = new Map()
    for (const vehicle of near) {
      const { key, doors } = vehicle
      if (doors === undefined) continue
      now.set(key, doors)
      const move = doorMove(this.doors.get(key), doors)
      if (!move) continue
      const { gain, pan } = vehicle.inside ? { gain: 0.7, pan: 0.3 } : hear(ear, { ...vehicle, near: 5, reach: 60 })
      if (gain > 0) playOne(context, sounds.get('doors'), move === 'open' ? 0 : 1, vehicle.inside ? direct : world, { gain: 0.3 * gain, pan })
    }
    this.doors = now
  }
}

/** The buses in the form that Vehicles takes. Only buses in sight have a height. */
export const busesHeard = ({ fleet, ride }) => fleet.buses.filter((bus) => bus.pose).map((bus) => ({
  key: bus.key, kind: 'bus', x: bus.place.x, y: bus.pose.y + 1, z: bus.place.z, speed: bus.v, doors: bus.doors, inside: bus === ride.bus,
}))
