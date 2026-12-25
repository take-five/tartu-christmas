import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from '../town/town.js'
import { Waits, summary } from './Waits.js'
import { driveAround } from './drive.js'

const { plans } = read('traffic')
const planAt = (x, z) => plans.findIndex(({ at }) => Math.hypot(at[0] / 10 - x, at[1] / 10 - z) < 1)
/** One round of the lights takes 68 s. */
const TWO_ROUNDS = 136
/** Riia and Turu, and the crossings before and behind it on Riia street. */
const PLACES = { 'Riia and Turu': planAt(381.9, 240), 'the crossing at the market hall': planAt(277, 331.4), 'Riia and Ülikooli': planAt(220.7, 396.1) }

/** The waits around a place in 20 minutes. */
function waitsAt(place, seed) {
  let waits = null
  driveAround(place, 1200, (world) => {
    waits ??= new Waits(world)
    if (Math.round(world.seconds * 10) % 5 === 0) waits.look(world.traffic, 0.5)
  }, { seed })
  return waits.finish()
}

for (const seed of [0, 1, 2]) test(`near Riia and Turu no car and no bus waits longer than two rounds of the lights, evening ${seed}`, () => {
  const { list, deadlocks } = waitsAt([381, 239], seed)
  for (const [name, plan] of Object.entries(PLACES)) for (const kind of ['car', 'bus']) {
    const { count, mean, most } = summary(list.filter((w) => w.at === plan && w.kind === kind))
    assert.ok(count > (kind === 'car' ? 150 : 15), `${count} times a ${kind} came to ${name}`)
    assert.ok(most < TWO_ROUNDS, `a ${kind} waited ${most} s at ${name}`)
    assert.ok(mean < 25, `each ${kind} waits ${mean} s at ${name}`)
  }
  assert.deepEqual([...deadlocks.values()], [])
})

// These queues grew until nobody moved: at the roundabouts of Lõunakeskus, at Turu and Ropka tee, before the museum, and at Kalda tee.
for (const place of [[-2300, 2300], [1071, 2800], [701, -1747], [1485, 726]]) test(`at ${place} cars don't block each other without an end`, () => {
  const { list, deadlocks } = waitsAt(place, 0)
  const { count, mean } = summary(list)
  assert.ok(count > 300 && mean < 10, `${count} vehicles waited ${mean} s`)
  assert.deepEqual([...deadlocks.values()], [])
})

// Cars that went straight on waited behind the ones that turned left. Before the museum the queue of a slip road stood for minutes.
for (const [name, place, most] of [['Narva mnt and Puiestee', [349, -1061], 30], ['the museum', [727, -1882], 15]]) test(`at ${name} nobody waits for minutes`, () => {
  const { list, deadlocks } = waitsAt(place, 0)
  const plan = plans.findIndex(({ at: [x, z] }) => Math.hypot(x / 10 - place[0], z / 10 - place[1]) < 40)
  const { count, mean, most: longest } = summary(list.filter((w) => w.at === plan))
  assert.ok(count > 250, `${count}`)
  assert.ok(mean < most && longest < 180, `${mean} s, and at most ${longest} s`)
  assert.deepEqual([...deadlocks.values()], [])
})

// On Kalda tee the right lane of the street before the lights goes to a slip road. The other two lanes joined in one behind the lights.
test('cars from two lanes use both lanes behind the lights of Kalda tee', () => {
  let longest = 0
  driveAround([1485, 726], 240, ({ traffic }) => {
    for (const { place, blocked } of traffic.cars) if (Math.hypot(place.x - 1784, place.z - 746) < 100) longest = Math.max(longest, blocked)
  }, { seed: 2 })
  assert.ok(longest > 10 && longest < 60, `${longest} s`)
})
