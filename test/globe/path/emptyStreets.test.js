import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { roundAt as queueAt } from '../../../src/globe/path/scenes/busQueue.js'
import { roundAt as swapAt } from '../../../src/globe/path/scenes/neighbours.js'
import { roundAt as steerAt } from '../../../src/globe/path/scenes/parcels.js'
import { roundAt as climbAt } from '../../../src/globe/path/scenes/uphill.js'
import { BUS_STOP, PARCELS } from '../../../src/globe/festive/streets.js'
import { CHUNK } from '../../../src/town/Chunk.js'

const every = (seconds, step = 0.1) => Array.from({ length: Math.round(seconds / step) }, (_, k) => k * step)

test('both neighbours take the best bauble of the other at the same time, and each one ends on the wrong tree', () => {
  const places = (t) => swapAt(t).baubles
  const seen = [...new Set(every(45).map((t) => places(t).join()))]
  assert.deepEqual(seen.slice(0, 4), ['tree 0,tree 1', 'hand 1,hand 0', 'tree 1,tree 0', 'hand 0,hand 1'])
})

test('each time the bear looks back one more child sits on the sledge, and at the end all slide down', () => {
  const looks = []
  let last = null
  for (const t of every(70)) {
    const { stage, riders, s } = climbAt(t)
    if (stage === 'looks' && last !== 'looks') looks.push(riders)
    if (stage === 'slides') assert.equal(riders, 5)
    if (stage === 'leaves') assert.ok(s < 7)
    last = stage
  }
  assert.deepEqual(looks.slice(0, 4), [2, 3, 4, 5])
})

test('the child stops the hedgehog before each fir, and the tower leans most there', () => {
  const stops = new Set()
  for (const t of every(120)) {
    const { stage, s, lean } = steerAt(t)
    if (stage === 'stops') stops.add(PARCELS.firs.findIndex((fir) => Math.abs(fir - s) < 2))
    else assert.ok(Math.abs(lean) < 0.16)
  }
  assert.deepEqual([...stops].sort(), [0, 1])
})

test('everybody in the queue moves up one place, and the snowman does it when nobody looks', () => {
  for (const turn of every(12, 1)) {
    const before = queueAt(turn, 0)
    const after = queueAt(turn, 1)
    assert.deepEqual([...before.map(({ place }) => place)].sort(), [0, 1, 2, 3, 4, 5])
    before.forEach(({ place }, k) => assert.equal(after[k].place, (place + 5) % 6))
  }
  for (const share of every(1, 0.01)) {
    const queue = queueAt(0, share)
    const snowman = queue.findIndex(({ isSnow }) => isSnow)
    const behind = queue.find(({ from }) => from === queue[snowman].from + 1)
    if (queue[snowman].isMoving) assert.equal(behind.looks, 'away')
  }
})

test('the queue stands at a real bus stop', () => {
  const { stops } = JSON.parse(readFileSync(new URL('../../../public/town/0_-1.json', import.meta.url)))
  const { at: [x, z], turn } = BUS_STOP
  assert.ok(stops.some(([, name, east, south, , way]) => name === 'Raeplats' && Math.hypot(east / 10 - x, south / 10 - CHUNK - z) < 0.2 && way === turn))
})
