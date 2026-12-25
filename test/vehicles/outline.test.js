import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceBetween, outline } from '../../src/vehicles/outline.js'

const place = (x, z, angle) => ({ x, z, dx: Math.cos(angle), dz: Math.sin(angle) })

test('two cars in one line do not touch at any angle, and overlapping ones do', () => {
  for (let i = 0; i < 4000; i++) {
    const angle = (i / 4000) * Math.PI * 2
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)]
    const [behind, ahead, over] = [0, 7.7, 2].map((d) => outline(place(323.1 + dx * d, 191.3 + dz * d, angle), 'small'))
    assert.ok(distanceBetween(behind, ahead) > 3, `at ${angle}`)
    assert.equal(distanceBetween(behind, over), 0)
  }
})
