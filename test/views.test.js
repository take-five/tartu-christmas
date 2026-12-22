import test from 'node:test'
import assert from 'node:assert/strict'
import { VIEWS } from '../src/views.js'

test('each place has its own name and its group stays in one piece', () => {
  assert.equal(new Set(VIEWS.map((v) => v.name)).size, VIEWS.length)
  const changes = VIEWS.filter((v, i) => v.group !== VIEWS[i - 1]?.group)
  assert.equal(changes.length, new Set(VIEWS.map((v) => v.group)).size)
})
