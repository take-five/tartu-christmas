import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTile } from '../src/tiles/buildTile.js'
import { loadCity } from './centre.js'
import { areaOf, samePlane } from './support/samePlane.js'

// Old town, the university, Tasku, Vanemuine, Pallas and Kvartal. `node tools/flicker/scan.mjs` looks at the whole centre.
const TILES = [[0, -1], [-2, -1], [3, 1], [0, 3], [2, 2]]
/** The depth buffer separates layers with a larger gap at any distance. */
const GAP = 0.0005
// Small overlaps are left in some corners of ledges.
const LARGEST = 0.3
const ALL = 0.8

for (const near of [true, false]) {
  test(`no large surfaces of different looks share a plane in the ${near ? 'near' : 'far'} tiles`, () => {
    const city = loadCity()
    for (const [x, z] of TILES) {
      const parts = Object.entries(buildTile(x, z, near, city).parts).filter(([name]) => name !== 'bulbs').map(([name, { arrays }]) => [name, arrays])
      const pairs = samePlane(parts, { gap: GAP, least: 0.02 })
      const [worst] = pairs
      const place = worst && `${worst.a.name} and ${worst.b.name} share ${worst.area.toFixed(2)} m² at ${worst.at.map((v) => v.toFixed(1))}`
      assert.ok(!worst || worst.area < LARGEST, place)
      assert.ok(areaOf(pairs) < ALL, `${areaOf(pairs).toFixed(2)} m² in tile ${x},${z}. The largest: ${place}`)
    }
  })
}
