import test from 'node:test'
import assert from 'node:assert/strict'
import { PARTS, REACH } from '../../src/people/material.js'
import { loadPeople } from '../support/people.js'

const COAT = PARTS.indexOf('coat')
const LONG_COATS = ['w1', 'w2', 'w6', 'w7', 'w11']

test('the middle of a long coat moves with both legs, so it does not open in front', async () => {
  for (const { id, skeleton, levels } of await loadPeople(...LONG_COATS)) {
    const [left, right] = ['L', 'R'].map((side) => skeleton.names.indexOf(`${side}Thigh`))
    assert.ok(left >= 0 && right >= 0)
    const { position, part, skinIndex, skinWeight } = levels[0].attributes
    let checked = 0
    for (let i = 0; i < position.count; i++) {
      if (part.getX(i) !== COAT || Math.abs(position.getX(i) * REACH) > 0.04) continue
      const share = (bone) => [0, 1, 2, 3].reduce((sum, k) => sum + (skinIndex.getComponent(i, k) === bone ? skinWeight.getComponent(i, k) : 0), 0)
      const [l, r] = [share(left), share(right)]
      if (l + r < 0.5) continue
      assert.ok(Math.min(l, r) > 0.25 * (l + r), `${id}: ${l.toFixed(2)} and ${r.toFixed(2)}`)
      checked++
    }
    assert.ok(checked > 10, `${id}: ${checked}`)
  }
})
