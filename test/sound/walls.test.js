import test from 'node:test'
import assert from 'node:assert/strict'
import { hear } from '../../src/sound/ear.js'
import { speakersHeard } from '../../src/sound/Music.js'
import { Walls, coverOf, throughWalls } from '../../src/sound/walls.js'
import { SPEAKERS, SPEAKER_HEIGHT, place } from '../../src/square/layout.js'
import { loadCity } from '../centre.js'

const box = (x0, x1, z0, z1, top = 12) => ({ rings: [[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]], top })
const at = (x, z, y = 1.7) => ({ x, y, z })
const HOUSE = box(-10, 10, -5, 5)
const city = loadCity({ quays: false })

test('a house covers the sound behind it, and nothing covers a sound in free sight', () => {
  assert.ok(coverOf([HOUSE], at(0, 20), at(0, -20)) > 0.7)
  assert.equal(coverOf([HOUSE], at(12, 20), at(12, -20)), 0)
  assert.equal(coverOf([HOUSE], at(0, 20), at(5, 8)), 0)
  assert.equal(coverOf([box(-10, 10, -5, 5, 1)], at(0, 20), at(0, -20)), 0, 'a low wall')
  assert.equal(coverOf([HOUSE], at(0, 20, 40), at(0, -20)), 0, 'from above the roof')
})

test('the room of the player or of the sound is not a wall', () => {
  assert.equal(coverOf([HOUSE], at(0, 0), at(0, -20)), 0)
  assert.equal(coverOf([HOUSE], at(0, 20), at(0, 0)), 0)
})

test('the houses of a row cover more than one of them', () => {
  const row = [-50, -30, -10, 10, 30].map((x) => box(x, x + 20, -5, 5))
  assert.ok(coverOf(row, at(8, 10), at(8, -10)) > coverOf([row[2]], at(8, 10), at(8, -10)) + 0.2)
})

test('the cover grows without steps on a walk around a corner, over a roof and out of a yard', () => {
  const yard = { rings: [[[-20, -20], [20, -20], [20, 20], [12, 20], [12, -12], [-12, -12], [-12, 20], [-20, 20]]], top: 12 }
  const row = [box(-10, 0, -5, 5), box(0, 10, -5, 5), box(10, 20, -5, 5)]
  for (const [houses, ear, sound] of [
    [[HOUSE], (t) => at(30 - 30 * t, 20), at(8, -20)],
    [row, (t) => at(40 - 40 * t, 9), at(12, -20)],
    [[HOUSE], (t) => at(0, 20, 40 - 38 * t), at(0, -20)],
    [[yard], (t) => at(0, 40 * t), at(40, 0)],
    [[yard], (t) => at(30 * t - 5, 30), at(0, 0)],
  ]) {
    const steps = 1000
    const covers = Array.from({ length: steps + 1 }, (_, i) => coverOf(houses, ear(i / steps), sound))
    const jump = Math.max(...covers.slice(1).map((c, i) => Math.abs(c - covers[i])))
    assert.ok(Math.max(...covers) - Math.min(...covers) > 0.3)
    assert.ok(jump < 0.05, `a step of ${jump.toFixed(3)}`)
  }
})

test('a covered sound is quieter and duller, from the same side', () => {
  const ear = { ...at(0, 0), yaw: 0 }
  const sound = { x: 20, z: 0, near: 5, reach: 100 }
  const [open, covered] = [hear(ear, sound), hear({ ...ear, cover: () => 1 }, sound)]
  assert.equal(covered.pan, open.pan)
  assert.ok(covered.gain < open.gain * 0.2 && covered.gain > 0)
  assert.ok(covered.cutoff < open.cutoff * 0.1)
})

test('one result serves the sounds of a place for a short time', () => {
  let asked = 0
  const { near } = city.buildingLookup
  city.buildingLookup.near = function (box) { asked++; return near.call(this, box) }
  const walls = new Walls(city)
  const ear = { x: 30, y: 2, z: -60, yaw: 0 }
  const sound = { x: 60, y: 2, z: -20 }
  for (const t of [0, 0.1, 0.2]) walls.around(ear, t).cover(sound)
  assert.equal(asked, 1)
  walls.around(ear, 0.4).cover(sound)
  assert.equal(asked, 2)
  delete city.buildingLookup.near
})

test('the music of the market fades behind the corner of Küüni street', () => {
  const { ground } = city.terrain
  const speakers = SPEAKERS.map(({ u, v }) => place(u, v)).map(([x, z]) => ({ x, y: ground(x, z) + SPEAKER_HEIGHT, z }))
  const music = (z, walls) => {
    const ear = { x: 25, y: ground(25, z) + 1.68, z, yaw: 0 }
    // The first speaker is on the glass house before Küüni 2, whose corner hides it.
    const { gain, cutoff } = speakersHeard(walls ? new Walls(city).around(ear, 0) : ear, speakers)[0]
    return { level: 20 * Math.log10(gain), cutoff }
  }
  const [square, corner, street] = [5, 20, 30].map((z) => ({ open: music(z, false), covered: music(z, true) }))
  assert.deepEqual(square.covered, square.open)
  const quieter = ({ open, covered }) => open.level - covered.level
  assert.ok(quieter(corner) > 3 && quieter(corner) < 12, `${quieter(corner).toFixed(1)} dB at the corner`)
  assert.ok(quieter(street) > quieter(corner) + 1, `${quieter(street).toFixed(1)} dB in the street`)
  assert.ok(street.covered.cutoff < corner.covered.cutoff && corner.covered.cutoff < corner.open.cutoff)
})

test('inside a room the world is quiet and dull, an open door lets more in, and only there the room is heard', () => {
  const [street, open, shut] = [undefined, { doors: 1 }, { doors: 0 }].map((room) => throughWalls({ room }))
  assert.deepEqual(street, { world: { gain: 1, cutoff: 16000 }, room: 0 })
  assert.ok(shut.world.gain < open.world.gain && open.world.gain < 1)
  assert.ok(shut.world.cutoff < open.world.cutoff && open.world.cutoff < 16000)
  assert.deepEqual([shut.room, open.room], [1, 1])
})

test('a ride lets in more of the world than a room, and has no sounds of a room', () => {
  const [ride, room] = [throughWalls({ vehicle: { doors: 0 } }), throughWalls({ room: { doors: 0 } })]
  assert.deepEqual(ride, { world: { gain: 0.3, cutoff: 700 }, room: 0 })
  assert.ok(room.world.gain < ride.world.gain && room.world.cutoff < ride.world.cutoff)
})
