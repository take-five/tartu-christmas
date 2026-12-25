import test from 'node:test'
import assert from 'node:assert/strict'
import { chunkOf } from '../../src/town/Chunk.js'
import { centreWays, halfWidth, townWays } from '../../tools/ways/ways.mjs'
import { blocksOn } from '../../tools/ways/follow.mjs'
import { createWorld } from '../../tools/ways/world.mjs'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { index, loadTown } from '../town/town.js'

// The whole check takes minutes: node tools/ways/check.mjs town. This test walks the ways that were closed before.
const CENTRE = {
  'the pavement of Kroonuaia sild': [-40.8, -701.3],
  'the steps at the old town end of Vabadussild': [111, -597.9],
  'the path at the old town end of Vabadussild': [111.3, -600.3],
  'the path at the other end of Vabadussild': [50.4, -529.4],
  'the path below the bridge between Tasku and Hotel Dorpat': [565.5, 154.9],
  'the steps of Musumägi': [-510.8, -114.8],
  'the path below Delta': [179.4, -522.2],
  'the arcade of Ujula 2': [95.1, -751.7],
  'the gateway of Küüni 5B': [89.7, 159.6],
  'the gap between Lai 17 and Lai 19': [-251.4, -287.3],
}
const TOWN = {
  'the raised walkway of the song festival ground at the slope': [-1222.2, -902.8],
  'the raised walkway above the street of the song festival ground': [-1221.2, -910.8],
  'the footpath below the terrace of AHHAA': [707, 444],
  'the paths where two boardwalks meet': [1191.1, -1415.6],
  'the cycleway below the road bridge at Idaringtee': [3464.4, 755.9],
  'the same cycleway between the two bridges': [3470.9, 755.5],
  'the cycleway below the other bridge of Idaringtee': [3143, 1533],
  'the pier at the slipway': [-499, -1202.4],
  'the floating pier in Anne': [1496.8, 1299],
  'the path along the river at Ropka': [1495, 2618],
  'the same path farther up the river': [1560, 2556.7],
  'the same path at its bend': [1548, 2568],
  'the footpath beside the bus stop Välja': [-481.2, -2216.3],
  'the drive with a parked car at its end': [-2307.9, -2433.5],
  'the other drive with a parked car at its end': [-1476.2, 1533.8],
  'the driveway at Nõlvakaare': [1868.2, -3074.7],
  'the footpath below Mõisavahe 71': [3026.6, 1454.2],
  'the footpath below the edge of Lidl': [2581.5, 1121.3],
  'the lane between two rows of garages': [2281.4, 147.9],
  'the lane between two shops': [-273.1, 2753],
  'the pavement at a corner where a house is gone': [993.8, -460.1],
  'the yard of the factory at Tehase 19c': [638.1, 2189.3],
  'a crossing in the place of a house': [95, 4166.9],
}
// A way at the border of a chunk needs the ground of both.
const wanted = new Set([...Object.values(CENTRE), ...Object.values(TOWN)].flatMap(([x, z]) => [-5, 5].flatMap((d) => [chunkOf(x + d, z), chunkOf(x, z + d)]).map(String)))
const city = loadTown(...index.chunks.filter((chunk) => wanted.has(String(chunk))))
const { walker } = createWorld(city)

for (const [places, ways] of [[CENTRE, centreWays(city)], [TOWN, townWays(city)]]) for (const [name, [x, z]] of Object.entries(places)) {
  test(`the player can follow ${name}`, () => {
    const here = ways.filter(({ line }) => line.slice(1).some((b, i) => distanceToSegment(x, z, line[i], b) < 0.5))
    assert.ok(here.length > 0)
    for (const way of here) for (const line of [way.line, way.line.toReversed()]) {
      const blocks = blocksOn(walker, { ...way, line }, halfWidth(way)).filter((b) => Math.hypot(b.x - x, b.z - z) < 5)
      assert.deepEqual(blocks, [])
    }
  })
}
