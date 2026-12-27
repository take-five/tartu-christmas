import { Air } from './Air.js'
import { Bell } from './Bell.js'
import { Carriage } from './Carriage.js'
import { approach, startLoop } from './Channel.js'
import { Concerts } from './Concerts.js'
import { Crowd } from './Crowd.js'
import { Music } from './Music.js'
import { Sleds } from './Sleds.js'
import { Snow } from './Snow.js'
import { Steps } from './Steps.js'
import { Vehicles } from './Vehicles.js'
import { underfoot } from './underfoot.js'
import { Walls, throughWalls } from './walls.js'

/** Seconds between two updates of the places. The values glide, so more updates would not be heard. */
const EVERY = 0.1
/** With this the loudest place that was measured, four buses at the market, peaks at 0.7. */
const VOLUME = 1.4
/** The guests of a room talk quietly. */
const MURMUR = 0.12

/**
 * All sounds of the city in one graph. `context` can also be an OfflineAudioContext, for measurements.
 * `sounds` comes from decode() in pack.js. `more` lists functions that make other parts, and nothing sounds where `isStill(x, z)` is true.
 */
export class Mixer {
  t = 0
  waited = EVERY

  constructor(context, sounds, city, { more = [], isStill = () => false } = {}) {
    this.context = context
    this.city = city
    this.isStill = isStill
    this.houses = new Walls(city)
    this.output = new GainNode(context, { gain: 0 })
    this.output.connect(context.destination)
    this.walls = new BiquadFilterNode(context, { type: 'lowpass', frequency: 16000, Q: 0.5 })
    const world = new GainNode(context)
    world.connect(this.walls).connect(this.output)
    this.world = world
    /** The way out for the sounds of a room, for example of a cafe. They are heard only while the player is inside. */
    this.room = new GainNode(context, { gain: 0 })
    this.room.connect(this.output)
    const murmur = new GainNode(context, { gain: MURMUR })
    startLoop(context, sounds.get('murmur'), murmur, 0.4)
    murmur.connect(this.room)
    const parts = { context, sounds, world, near: this.output }
    this.steps = new Steps(parts)
    this.vehicles = new Vehicles(parts)
    this.bell = new Bell(parts)
    this.parts = [new Crowd(parts), new Air(parts), new Music(parts, city.terrain.ground), this.bell, new Sleds(parts), new Carriage(parts), new Snow(parts), this.vehicles, new Concerts(parts), ...more.map((make) => make(parts))]
  }

  /** Makes everything louder or silent within `seconds`. */
  fade(gain, seconds = 0.05) {
    approach(this.context, this.output.gain, gain * VOLUME, seconds / 3)
  }

  /** `people` are { x, y, z }, `vehicles` are described in Vehicles.js, `sleds` are { order, x, y, z, v }, `carriage` is described in Carriage.js,
   * `snow` in Snow.js, `concerts` in Concerts.js, `room` gives { doors } while the player is inside a house, and `time` gives the seconds since the start of the visit. */
  update(dt, { walker, people, vehicles, sleds, carriage, snow, concerts, room, time }) {
    const { terrain } = this.city
    this.steps.update(walker, (x, z, floor) => underfoot(this.city, x, z, floor))
    this.waited += dt
    if (this.waited < EVERY) return
    const passed = this.waited
    this.waited = 0
    this.t += passed
    const { x, y, z, yaw } = walker
    const list = vehicles()
    const scene = { t: this.t, time: time?.() ?? this.t, dt: passed, ear: this.houses.around({ x, y, z, yaw }, this.t), walker, people: people(), vehicles: list, sleds: sleds?.() ?? [], carriage: carriage?.() ?? null, snow: snow?.() ?? [], concerts: concerts?.() ?? [], isWater: terrain.water, level: terrain.level, isStill: this.isStill }
    for (const part of this.parts) part.update(scene)
    const heard = throughWalls({ vehicle: list.find((v) => v.inside), room: room?.() })
    approach(this.context, this.world.gain, heard.world.gain, 0.15)
    approach(this.context, this.walls.frequency, heard.world.cutoff, 0.15)
    approach(this.context, this.room.gain, heard.room, 0.15)
  }
}
