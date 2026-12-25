import test from 'node:test'
import assert from 'node:assert/strict'
import { PARTS } from '../../src/people/material.js'
import { Wardrobe } from '../../src/people/Wardrobe.js'
import { loadPeople, loadTwins } from '../support/people.js'

const partsOf = ({ attributes: { part } }) => new Set(Array.from({ length: part.count }, (_, i) => PARTS[part.getX(i)]))

test('most adults have a body without a coat, a hat and a scarf, and those of the staff have an apron', async () => {
  const twins = await loadTwins()
  assert.ok(twins.length >= 14, `${twins.length}`)
  assert.ok(twins.filter(({ apron }) => apron).length >= 6)
  for (const { id, apron, levels } of twins) {
    assert.equal(levels.length, 3)
    for (const level of levels) {
      const parts = partsOf(level)
      assert.ok(parts.has('skin'), id)
      assert.equal(parts.has('apron'), Boolean(apron), id)
      for (const name of ['coat', 'hat', 'scarf', 'gloves']) assert.ok(!parts.has(name), `${id} ${name}`)
    }
  }
})

test('a person indoors has the skeleton of the person outdoors, so the motion goes on after a change of clothes', async () => {
  const [[person], [twin]] = [await loadPeople('m1'), await loadTwins('m1')]
  assert.deepEqual(twin.skeleton.names, person.skeleton.names)
  twin.skeleton.rest.forEach((m, i) => m.elements.forEach((v, k) => assert.ok(Math.abs(v - person.skeleton.rest[i].elements[k]) < 1e-3)))
  assert.deepEqual(Object.keys(twin.clips), Object.keys(person.clips))
})

/** A wardrobe with one twin whose file arrives with `arrive()`. */
function wardrobe() {
  const calls = { load: 0, remove: 0 }
  const twin = { id: 'a' }
  let arrive
  const made = new Wardrobe({
    twins: new Map([['a', twin]]),
    load: () => { calls.load++; return new Promise((done) => { arrive = done }) },
    remove: () => calls.remove++,
  })
  return { made, twin, calls, arrive: async () => { arrive(); await new Promise(setImmediate) } }
}

test('the file of a person indoors comes once, and leaves the memory after the last one who needs it', async () => {
  const { made, twin, calls, arrive } = wardrobe()
  assert.equal(made.take({ id: 'nobody' }), null)
  assert.ok(made.take({ id: 'a' }) === twin && made.take({ id: 'a' }) === twin)
  assert.deepEqual([calls, Boolean(twin.isReady)], [{ load: 1, remove: 0 }, false])
  await arrive()
  made.giveBack(twin)
  assert.deepEqual([calls, twin.isReady], [{ load: 1, remove: 0 }, true])
  made.giveBack(twin)
  assert.deepEqual([calls, twin.isReady], [{ load: 1, remove: 1 }, false])
  made.take({ id: 'a' })
  assert.equal(calls.load, 2)
})

test('a file that arrives after everybody has left does not stay in memory', async () => {
  const { made, twin, calls, arrive } = wardrobe()
  made.take({ id: 'a' })
  made.giveBack(twin)
  assert.equal(calls.remove, 0)
  await arrive()
  assert.deepEqual([calls, twin.isReady], [{ load: 1, remove: 1 }, false])
})
