import test from 'node:test'
import assert from 'node:assert/strict'
import { Streets, laneOffset } from '../../src/traffic/Streets.js'
import { Lookup } from '../../src/geo/Lookup.js'
import { signalOf } from '../../src/traffic/rules.js'
import { read } from '../town/town.js'

const data = read('traffic')
const streets = new Streets(data)

test('cars drive on the right side, and lanes of one direction are side by side', () => {
  assert.equal(laneOffset({ width: 8, there: 1, back: 1 }, 1, 0), 2.25)
  assert.equal(laneOffset({ width: 5.5, there: 1, back: 1 }, -1, 0), 1.375)
  assert.equal(laneOffset({ width: 4.2, there: 1, back: 0 }, 1, 0), 0)
  assert.deepEqual([0, 1].map((k) => laneOffset({ width: 7.4, there: 2, back: 0 }, 1, k)), [1.75, -1.75])
  assert.deepEqual([0, 1].map((k) => laneOffset({ width: 14, there: 2, back: 2 }, 1, k)), [5.25, 1.75])
  const [east] = new Streets({ streets: [[[0, 0, 1000, 0], 80, 1, 1, 50, 4, 5, -1, -1]], turns: [] }).lanes(1)
  assert.ok(Math.abs(east.line.pointAt(50)[1] - 2.25) < 0.01)
})

test('every way through a junction begins where its lane ends, and ends where the next lane begins', () => {
  let ways = 0
  for (const number of streets.turns.keys()) for (const { from, to, line } of streets.junction(number).ways) {
    ways++
    const n = from.line.x.length - 1
    assert.ok(Math.hypot(line.x[0] - from.line.x[n], line.z[0] - from.line.z[n]) < 0.01)
    assert.ok(Math.hypot(line.x.at(-1) - to.line.x[0], line.z.at(-1) - to.line.z[0]) < 0.01)
    assert.ok(line.length < 100, `${line.length} m at ${line.x[0]}, ${line.z[0]}`)
  }
  assert.ok(ways > 9000, `${ways}`)
})

test('from every lane a car can drive on, or the street ends where the player can not see it', () => {
  for (const street of streets.list) for (const id of street.back ? [street.id, -street.id] : [street.id]) for (const lane of streets.lanes(id)) {
    if (lane.to < 0) continue
    assert.ok(streets.junction(lane.to).from.get(lane)?.length, `street ${id} at ${lane.line.x.at(-1)}, ${lane.line.z.at(-1)}`)
  }
})

test('one-way streets have no lanes against their direction, and speeds keep to the signs', () => {
  assert.ok(streets.list.filter((s) => !s.back).length > 500)
  for (const street of streets.list) for (const lane of streets.lanes(street.id)) assert.ok(Math.max(...lane.line.speed) <= street.speed + 1e-3)
})

test('two streets that become one street with enough lanes keep a lane each, and the left one goes to the left', () => {
  // The second street comes from the left side.
  const joined = new Streets({
    streets: [[[0, 0, 1000, 0], 37, 1, 0, 50, 5, 5, -1, 0], [[0, -300, 1000, 300], 37, 1, 0, 50, 5, 5, -1, 0], [[1000, 0, 1000, 0], 74, 2, 0, 50, 5, 5, 0, -1]],
    turns: [[1, 3, 2, 3]],
  })
  assert.deepEqual(joined.junction(0).ways.map((w) => [w.from.street.id, w.to.index]), [[1, 0], [2, 1]])
  // The ring road at Lõunakeskus.
  const { ways } = streets.junction(streets.list.find(({ points: [[x, z]] }) => Math.hypot(x + 2389.7, z - 2582.7) < 3).a)
  assert.deepEqual(ways.map((w) => w.to.index).toSorted(), [0, 1])
})

test('lanes of opposite directions leave room for two vehicles where a street has two halves', () => {
  const halves = streets.list.filter((s) => !s.back).flatMap((s) => streets.lanes(s.id))
  // Streets that leave a junction to opposite sides are close to each other in their first metres.
  const isInside = (lane, i) => i > 5 && i < lane.line.x.length - 6
  const points = new Lookup(halves.flatMap((lane) => Array.from(lane.line.x, (x, i) => ({ lane, i, x, z: lane.line.z[i] })).filter(({ i }) => isInside(lane, i))), (p) => [[p.x, p.z]])
  const direction = ({ line: { x, z } }, i) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(x.length - 1, i + 1)]
    const size = Math.hypot(x[b] - x[a], z[b] - z[a])
    return [(x[b] - x[a]) / size, (z[b] - z[a]) / size]
  }
  const close = new Set()
  for (const lane of halves) lane.line.x.forEach((x, i) => {
    if (!isInside(lane, i)) return
    const [z, [dx, dz]] = [lane.line.z[i], direction(lane, i)]
    for (const p of points.at(x, z, 2.4)) {
      if (p.lane.street === lane.street) continue
      const [ex, ez] = direction(p.lane, p.i)
      if (dx * ex + dz * ez < -0.9 && Math.hypot(p.x - x, p.z - z) < 2.4) close.add([lane.id, p.lane.id].sort().join(' and '))
    }
  })
  assert.deepEqual([...close], [])
})

test('no car waits in a junction for a bend at the start of the next street', () => {
  // Both lanes of this street are slow at its ends, but it has room for two cars.
  const [lane] = streets.lanes(302)
  assert.deepEqual(streets.bends(lane).filter(({ from, to }) => from < 0 || to > lane.line.length), [])
})

/** A street with two lanes to the east, a crossing where cars can go left, ahead and right, and the street before it. */
const crossroads = (arrows) => new Streets({
  streets: [
    [[0, 0, 1000, 0], 74, 2, 0, 50, 5, 5, -1, 0], [[1000, 0, 1000, 0], 74, 2, 0, 50, 5, 5, 0, 1],
    [[2000, 0, 0, -1000], 37, 1, 0, 50, 5, 3, 1, -1], [[2000, 0, 1000, 0], 37, 1, 0, 50, 5, 5, 1, -1], [[2000, 0, 0, 1000], 37, 1, 0, 50, 5, 2, 1, -1],
  ],
  turns: [[1, 2], [2, 3, 2, 4, 2, 5]],
  arrows,
})
const waysOf = (network, junction) => network.junction(junction).ways.map((w) => `${w.from.id}.${w.from.index} to ${w.to.id}.${w.to.index}`).toSorted()

test('cars turn from the lanes that have the arrows for it, and come to these lanes before the crossing', () => {
  // The right lane is for ahead and right, and the left lane only for the left turn.
  const network = crossroads({ 2: [6, 1] })
  assert.deepEqual(waysOf(network, 1), ['2.0 to 4.0', '2.0 to 5.0', '2.1 to 3.0'])
  assert.deepEqual(waysOf(network, 0), ['1.0 to 2.0', '1.1 to 2.0', '1.1 to 2.1'])
  // 3 of 10 cars turn left. Half of all cars come on the left lane, and 2 of these 5 change to the right one.
  const shares = network.junction(0).ways.map((w) => Math.round(w.share * 10) / 10)
  assert.deepEqual(shares, [1, 0.4, 0.6])
})

test('without arrows, or with arrows that miss a street, both lanes go ahead', () => {
  for (const arrows of [{}, { 2: [2, 1] }]) {
    const network = crossroads(arrows)
    assert.deepEqual(waysOf(network, 1), ['2.0 to 4.0', '2.0 to 5.0', '2.1 to 3.0', '2.1 to 4.0'])
    assert.deepEqual(waysOf(network, 0), ['1.0 to 2.0', '1.1 to 2.1'])
  }
})

/** The streets around a place that end or begin there. */
const nearest = (x, z) => streets.junction([...streets.ends].map(([node, [{ points: [[a, b]] }]]) => [node, Math.hypot(a - x, b - z)]).sort((a, b) => a[1] - b[1])[0][0])

test('at Narva mnt and Puiestee nobody goes straight on from the lanes for the left turn', () => {
  const lanes = [...nearest(349, -1061).from].filter(([lane]) => lane.last && lane.index === lane.last)
  const turns = lanes.map(([, ways]) => ways.map((w) => w.side).toSorted().join())
  // On the map the left lane of Puiestee from the west is for ahead too.
  assert.deepEqual(turns.toSorted(), ['-1', '-1', '-1', '-1,0'])
})

test('nobody turns back at a junction where another way is left', () => {
  // The slip road before the museum: half of its cars turned back to the crossing that they had just passed.
  const { ways } = nearest(727, -1882)
  assert.ok(ways.length > 2 && ways.every((w) => Math.cos(w.angle) > -0.8), `${ways.map((w) => w.angle)}`)
})

test('the place where cars wait for others is not before the light where they stop on red', () => {
  const lanes = [...streets.turns.keys()].flatMap((n) => [...streets.junction(n).from.keys()]).filter(signalOf)
  assert.ok(lanes.length > 300, `${lanes.length}`)
  assert.deepEqual(lanes.filter((l) => l.line.length - l.hold < signalOf(l).s - 0.01).map((l) => l.id), [])
})
