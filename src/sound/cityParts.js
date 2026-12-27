import { Air } from './Air.js'
import { Bell } from './Bell.js'
import { Carriage } from './Carriage.js'
import { startLoop } from './Channel.js'
import { Concerts } from './Concerts.js'
import { Crowd } from './Crowd.js'
import { Music } from './Music.js'
import { Sleds } from './Sleds.js'
import { Snow } from './Snow.js'
import { Vehicles } from './Vehicles.js'

/** The guests of a room talk quietly. */
const MURMUR = 0.12

/** Everything that is heard in the city besides the steps of the player. `ground(x, z)` is the height of the ground. */
export function cityParts(parts, { terrain: { ground } }) {
  const { context, sounds, room } = parts
  const murmur = new GainNode(context, { gain: MURMUR })
  startLoop(context, sounds.get('murmur'), murmur, 0.4)
  murmur.connect(room)
  return [new Crowd(parts), new Air(parts), new Music(parts, ground), new Bell(parts), new Sleds(parts), new Carriage(parts), new Snow(parts), new Vehicles(parts), new Concerts(parts)]
}
