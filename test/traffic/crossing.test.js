import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { connect } from '../../src/people/network.js'
import { Crossings, gapTo } from '../../src/people/crossings.js'
import { Signals } from '../../src/traffic/Signals.js'
import { Streets } from '../../src/traffic/Streets.js'
import { POST } from '../../src/traffic/posts.js'
import { distanceTo, outline } from '../../src/vehicles/outline.js'
import { readPaths } from '../town/paths.js'
import { index, loadTown, read } from '../town/town.js'
import { runCity } from './world.js'

const data = read('traffic')
const streets = new Streets(data)
const signals = new Signals(data.plans)
const crossings = new Crossings(streets.list, data.plans)
const near = ([x, z], [a, b], reach) => Math.hypot(x - a, z - b) < reach
const planAt = (x, z) => data.plans.findIndex(({ at }) => near([at[0] / 10, at[1] / 10], [x, z], 1))
const [LARGE, TURU, VABADUSE] = [planAt(381.9, 240), planAt(416.7, 269.9), planAt(342.8, 207.5)]
/** The three places near Riia and Turu where people cross. The first one is between Kvartal and Tasku. */
const ALLOWED = [[408, 267], [352, 212], [276, 332]]

test('near Riia and Turu people cross the streets in three places only', () => {
  const city = loadTown(...index.chunks.filter(([cx, cz]) => Math.abs(cx) < 2 && Math.abs(cz) < 2))
  const { edges } = connect([-1, 0].flatMap((cx) => [-1, 0].flatMap((cz) => readPaths(cx, cz, city.terrain))))
  const around = streets.list.filter(({ points }) => points.slice(1).some((b, i) => distanceToSegment(381.9, 240, points[i], b) < 60))
  const [used, wrong] = [new Set(), []]
  for (const { line } of edges) line.slice(1).forEach((b, i) => {
    const count = Math.ceil(Math.hypot(b[0] - line[i][0], b[1] - line[i][1]) / 0.5) || 1
    for (let k = 0; k <= count; k++) {
      const p = [0, 1].map((c) => line[i][c] + ((b[c] - line[i][c]) * k) / count)
      if (!near(p, [381.9, 240], 90) || !around.some(({ points, width }) => points.slice(1).some((q, j) => distanceToSegment(...p, points[j], q) < width / 2 - 0.5))) continue
      const place = ALLOWED.findIndex((a) => near(p, a, 14))
      if (place < 0) wrong.push(p.map((v) => v.toFixed(1)).join())
      else used.add(place)
    }
  })
  assert.deepEqual(wrong, [])
  assert.ok(used.has(0) && used.has(1), `${[...used]}`)
  // The crossing over Riia street is farther away.
  assert.ok(edges.some(({ line }) => line.slice(1).some((b, i) => distanceToSegment(...ALLOWED[2], line[i], b) < 2)))
  const [node] = edges.filter(({ line }) => near(line[0], [416.1, 259], 1) || near(line.at(-1), [416.1, 259], 1))
  assert.ok(edges.filter((e) => [e.a, e.b].some((n) => n === node.a || n === node.b)).length > 1, 'the crossing leads on to Tasku')
})

test('the lights of Riia and Turu fit together', () => {
  assert.deepEqual([data.plans[TURU].follows, data.plans[VABADUSE].follows], [LARGE, LARGE])
  assert.equal(data.plans[LARGE].posts.filter((p) => p[3] === POST.walk).length, 0, 'the large crossing has no lights for people')
  const [turu, vabaduse] = [TURU, VABADUSE].map((plan) => ({ plan, stage: data.plans[plan].gates[0][2] }))
  const riia = { plan: LARGE, stage: 1 - turu.stage }
  let [walks, drives] = [0, 0]
  for (let t = 0; t < 400; t += 0.25) {
    if (!signals.stops(turu, t)) {
      drives++
      assert.ok(signals.stops(riia, t), `Riia and Turu have green at ${t}`)
    }
    if (signals.walk(turu, t) === 'stop') continue
    walks++
    // The cars of Turu, and those that come over the large crossing from Vabaduse. Cars that turn from Riia yield, see below.
    for (const gate of [turu, vabaduse]) for (const later of [0, 3]) assert.ok(signals.stops(gate, t + later), `${gate.plan} at ${t}`)
  }
  assert.ok(walks > 300 && drives > 300, `${walks}, ${drives}`)
})

test('people at a wide crossing have time to start and to reach the other side', () => {
  for (const [plan, { walks }] of data.plans.entries()) for (const [, , , half, stage] of walks) {
    const gate = { plan, stage }
    let started = 0
    for (let t = 0; t < 110; t += 0.25) if (signals.walk(gate, t) === 'walk') {
      started += 0.25
      assert.ok(signals.timeLeft(gate, t) > (half / 10) * 2 / 1.3, `plan ${plan} at ${t}`)
    }
    assert.ok(started >= 5, `plan ${plan}: ${started} s`)
  }
})

test('all plans except the large crossing have lights for people', () => {
  assert.deepEqual(data.plans.flatMap(({ posts }, i) => (posts.some((p) => p[3] === POST.walk) ? [] : [i])), [LARGE])
  // Aruküla tee, and Vabaduse puiestee at Raekoja plats.
  for (const [x, z] of [[-827.6, -2313.1], [150.2, -53.1]]) {
    const { gates, walks } = data.plans.find((p) => p.walks.some((w) => near([w[0] / 10, w[1] / 10], [x, z], 1)))
    assert.ok(walks.length >= 1 && gates.length === 2, `${x}, ${z}`)
  }
})

// Riia and Turu, and Vabaduse puiestee at Raekoja plats.
for (const [place, most] of [[[400, 255], 2], [[150, -53], 2]]) test(`at ${place} people start on green, nobody waits for long, and no moving car touches them`, () => {
  const known = new Map()
  let [starts, turuStarts, waits] = [0, 0, 0]
  const onRed = []
  const touched = []
  runCity(place, 300, ({ pool, signals, traffic, data: { plans } }, t) => {
    for (const p of pool.people) {
      const before = known.get(p) ?? { street: null, waited: 0 }
      const now = { street: p.street, waited: p.waits ? before.waited + 0.1 : 0, early: null }
      known.set(p, now)
      waits = Math.max(waits, now.waited)
      const gate = p.street?.gate
      // Others push people over the line of the kerb, so a start on red counts when the person goes on.
      if (gate && signals.walk(gate) !== 'walk' && (!before.street || before.early === p.street)) {
        now.early = p.street
        if (gapTo(p.street, p.x, p.z) < -1) onRed.push(`${p.x.toFixed(1)}, ${p.z.toFixed(1)} at ${t}`)
      }
      const isNew = gate && !before.street && gapTo(p.street, p.x, p.z) > 0.3 && before.waited > 0
      if (isNew) {
        starts++
        if (gate.plan === TURU) turuStarts++
        assert.equal(signals.walk(gate), 'walk', `${p.x}, ${p.z} at ${t}`)
      }
      if (gate && plans[gate.plan] && [TURU, VABADUSE].includes(gate.plan)) for (const car of traffic.cars) {
        if (car.v > 1 && Math.hypot(car.place.x - p.x, car.place.z - p.z) < 5 && distanceTo(outline(car.place, car.type), p.x, p.z) < 0.05) touched.push(`${p.x.toFixed(1)}, ${p.z.toFixed(1)} at ${t}`)
      }
    }
  })
  assert.ok(starts > 5 && (place[0] < 300 || turuStarts > 3), `${starts}, ${turuStarts}`)
  assert.ok(waits < 75 * most, `${waits} s`)
  assert.deepEqual(touched, [])
  assert.deepEqual(onRed, [])
})

test('a path over a street has a crossing, and a path beside a street has none', () => {
  const list = [{ points: [[0, 0], [100, 0]], box: [0, 100, 0, 0], width: 8 }]
  const found = new Crossings(list, [])
  const [across, beside] = connect([{ kind: 'footway', line: [[50, -10], [50, 10]] }, { kind: 'residential', line: [[0, 1], [100, 1]] }]).edges
  const [only, ...rest] = found.along(across)
  assert.deepEqual([rest.length, only.gate, only.isMarked], [0, null, true])
  assert.ok(Math.abs(only.from - 6) < 0.8 && Math.abs(only.to - 14) < 0.8, `${only.from} to ${only.to}`)
  assert.deepEqual(found.along(beside), [])
  assert.ok(crossings.lit.length > 150)
})
