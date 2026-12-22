import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTrack, laneOffset, pointAt } from '../../src/bus/Track.js'
import { placeAt } from '../../src/bus/place.js'
import { rides, tracks } from './rides.js'

test('a bus drives in the right lane, and leaves room for a bus that comes towards it', () => {
  const offsets = [[8, 2, 0], [5.5, 0, 0], [3.4, 0, 0], [4.5, 1, 1], [14, 4, 0]].map((street) => laneOffset(...street))
  assert.deepEqual(offsets, [2.25, 1.65, 1.65, 0.5, 5.25])
})

test('on a straight street to the east the track is on the south side', () => {
  const street = [[0, 0, 2000, 0], 74, 2, 0, 50, 0, 0, 0]
  const there = buildTrack([street], { path: [1], stops: [[1, 20], [2, 180]] })
  const back = buildTrack([street], { path: [-1], stops: [[2, 20], [1, 180]] })
  assert.ok(Math.abs(pointAt(there, 100)[1] - 1.95) < 0.01)
  assert.ok(Math.abs(pointAt(back, 100)[1] + 1.95) < 0.01)
  assert.ok(Math.max(...there.speed) <= 50 / 3.6 + 0.01)
  assert.ok(Math.abs(pointAt(there, there.stops[0])[0] - 20) < 1.5)
})

test('every pattern can be driven from the first to the last stop without a jump or a bend that is too tight', () => {
  for (const [k, track] of tracks.entries()) {
    const name = `${rides.patterns[k].line} ${rides.patterns[k].to}`
    assert.equal(track.stops.length, rides.patterns[k].stops.length)
    track.stops.forEach((s, i) => assert.ok(s < track.length && (!i || s > track.stops[i - 1]), `${name}: stop ${i}`))
    let before = placeAt(track, 8)
    for (let s = 9; s < track.length; s++) {
      const now = placeAt(track, s)
      assert.ok(Math.hypot(now.x - before.x, now.z - before.z) < 1.3, `${name}: jump at ${s}`)
      assert.ok(now.dx * before.dx + now.dz * before.dz > 0.96, `${name}: turn at ${s}`)
      before = now
    }
  }
})

test('the tracks stay near the official stops', () => {
  const places = new Map()
  rides.patterns.forEach((p, k) => p.stops.forEach(([id], i) => {
    const at = pointAt(tracks[k], tracks[k].stops[i])
    if (!places.has(id)) places.set(id, at)
    const [x, z] = places.get(id)
    assert.ok(Math.hypot(at[0] - x, at[1] - z) < 12, `${p.line} at ${rides.stops[id]}`)
  }))
})
