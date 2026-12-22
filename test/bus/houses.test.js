import test from 'node:test'
import assert from 'node:assert/strict'
import { insideOf, beside, placeAt } from '../../src/bus/place.js'
import { BUS } from '../../src/bus/size.js'
import { inside } from '../../src/geo/polygon.js'
import { index, loadTown } from '../town/town.js'
import { rides, tracks } from './rides.js'

const city = loadTown(...index.chunks)
const [HALF, FRONT, REAR] = [BUS.width / 2, BUS.wheelbase / 2 + BUS.front, BUS.wheelbase / 2 + BUS.rear]

/** Points of a wall no more than 0.2 m apart, because a wall can be longer than the bus. */
const along = (ring) => ring.flatMap((a, i) => {
  const b = ring[(i + 1) % ring.length]
  const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2)
  return Array.from({ length: count }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count])
})

test('no bus drives through a house', () => {
  const walls = new Map()
  const hits = new Set()
  tracks.forEach((track, k) => {
    for (let s = 8; s < track.length; s++) {
      const place = placeAt(track, s)
      for (const house of city.buildingLookup.at(place.x, place.z, 8)) {
        if (!walls.has(house)) walls.set(house, along(house.ring))
        const touches = inside(house.ring, ...beside(place, 0, 0)) || walls.get(house).some(([x, z]) => {
          const [right, back] = insideOf(place, x, z)
          return Math.abs(right) < HALF && back > -FRONT && back < REAR
        })
        if (touches) hits.add(`line ${rides.patterns[k].line} at ${Math.round(place.x)}, ${Math.round(place.z)}: ${house.name ?? house.kind ?? ''}`)
      }
    }
  })
  assert.deepEqual([...hits], [])
})
