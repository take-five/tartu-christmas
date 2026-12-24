import test from 'node:test'
import assert from 'node:assert/strict'
import { isOnTheWay } from '../../src/ui/rideHint.js'

const inBus = (standing) => ({ buses: { ride: { bus: { standing } } }, carriage: null })
const inCarriage = (mode, isOn = true) => ({ buses: { ride: { bus: null } }, carriage: { ride: { isOn, carriage: { mode } } } })

test('the help text goes on the way and is there at a stop', () => {
  assert.equal(isOnTheWay(inBus(false)), true)
  assert.equal(isOnTheWay(inBus(true)), false)
  assert.equal(isOnTheWay(inCarriage('drives')), true)
  for (const mode of ['waits', 'holds']) assert.equal(isOnTheWay(inCarriage(mode)), false)
})

test('the help text stays for a player on foot', () => {
  assert.equal(isOnTheWay({ buses: null, carriage: null }), false)
  assert.equal(isOnTheWay(inCarriage('drives', false)), false)
})
