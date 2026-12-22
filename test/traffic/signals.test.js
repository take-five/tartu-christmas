import test from 'node:test'
import assert from 'node:assert/strict'
import { Signals } from '../../src/traffic/Signals.js'
import { Streets } from '../../src/traffic/Streets.js'
import { GateFinder, gatePlaces } from '../../src/traffic/gates.js'
import { rides, tracks } from '../bus/rides.js'
import { POST, buildPost } from '../../src/traffic/posts.js'
import { read } from '../town/town.js'

const data = read('traffic')
const signals = new Signals(data.plans)
const plan = data.plans.findIndex((p) => new Set(p.gates.map((g) => g[2])).size === 2)

test('two streets that cross do not have green together, and between them all lights are red', () => {
  let [first, second, none] = [0, 0, 0]
  for (let t = 0; t < 300; t += 0.25) {
    const [a, b] = [0, 1].map((stage) => signals.light({ plan, stage }, t))
    const closed = (light) => light === 'red' || light === 'ready'
    assert.ok(closed(a) || closed(b), `${a} and ${b} at ${t}`)
    if (a === 'green') first++
    if (b === 'green') second++
    if (closed(a) && closed(b)) none++
  }
  assert.ok(first > second && second > 200 && none > 8, `${first}, ${second}, ${none}`)
})

test('a light goes from green to amber, red, and red with amber', () => {
  const order = []
  for (let t = 0; t < 140; t += 0.25) {
    const light = signals.light({ plan, stage: 0 }, t)
    if (light !== order.at(-1)) order.push(light)
  }
  const from = order.indexOf('green', 1)
  assert.deepEqual(order.slice(from, from + 6), ['green', 'flash', 'amber', 'red', 'ready', 'green'])
})

test('people walk only while the cars of that street have red, and get time to leave the road', () => {
  for (const [plan, { gates }] of data.plans.entries()) for (const stage of new Set(gates.map((g) => g[2]))) for (let t = 0; t < 90; t += 0.5) {
    if (signals.walk({ plan, stage }, t) === 'stop') continue
    for (const later of [0, 3]) assert.ok(signals.stops({ plan, stage }, t + later), `plan ${plan} at ${t}`)
  }
})

test('the large crossings of the city have signals for cars, buses and people', () => {
  // Riia and Turu, Riia and Vaksali, Riia and Võru, Narva mnt and Raatuse, Kalda tee and Kaunase pst.
  for (const [x, z] of [[381, 239], [-542, 1105], [30, 663], [2516, 1000]]) {
    const near = data.plans.filter(({ at }) => Math.hypot(at[0] / 10 - x, at[1] / 10 - z) < 60)
    assert.ok(near.some(({ gates }) => new Set(gates.map((g) => g[2])).size === 2), `${x}, ${z}`)
    const posts = near.flatMap((p) => p.posts)
    assert.ok(posts.filter((p) => p[3] === POST.walk).length > 4 && posts.filter((p) => p[3] !== POST.walk).length > 3, `${x}, ${z}`)
  }
  assert.ok(data.plans.length > 60 && data.plans.length < 100, `${data.plans.length}`)
})

test('buses find the lights on their way, in order and once', () => {
  const finder = new GateFinder(gatePlaces(new Streets(data)))
  const found = tracks.map((track) => finder.along(track))
  assert.ok(found.filter((g) => g.length).length > tracks.length * 0.8, `${found.map((g) => g.length)}`)
  for (const [k, list] of found.entries()) for (let i = 1; i < list.length; i++) assert.ok(list[i].s > list[i - 1].s, rides.patterns[k].line)
})

test('poles stand beside the lanes, and their lights look to the traffic that must stop', () => {
  const streets = new Streets(data)
  const gates = gatePlaces(streets)
  const posts = data.plans.flatMap((p, plan) => p.posts.map(([x, z, angle, kind, stage]) => ({ x: x / 10, z: z / 10, dx: Math.cos(angle / 100), dz: Math.sin(angle / 100), kind, stage, plan })))
  const lone = gates.filter((g) => !posts.some((p) => p.kind !== POST.walk && p.plan === g.plan && p.stage === g.stage && Math.hypot(p.x - g.x, p.z - g.z) < 11 && p.dx * g.dx + p.dz * g.dz < -0.8))
  assert.ok(lone.length <= gates.length * 0.03, `${lone.length} of ${gates.length}`)
  for (const track of tracks) for (let i = 0; i < track.x.length; i += 2) for (const p of posts) if (Math.abs(p.x - track.x[i]) < 1.5) assert.ok(Math.hypot(p.x - track.x[i], p.z - track.z[i]) > 1.4)
})

test('each pole has all its lamps and few triangles', () => {
  for (const kind of Object.values(POST)) {
    const { index, attributes: { part } } = buildPost(kind)
    const lamps = new Set(Array.from({ length: part.count }, (_, i) => part.getX(i)))
    assert.deepEqual([...lamps].toSorted(), kind === POST.walk ? [0, 1, 3] : [0, 1, 2, 3])
    assert.ok(index.count / 3 < 260, `${index.count / 3}`)
  }
})
