import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { PlayerShadow, REDRAW_DISTANCE } from '../src/light/shadow.js'

/** Follows a point and does what the renderer does when it draws the map. */
function draw(shadow, x, y, z) {
  shadow.follow(new THREE.Vector3(x, y, z))
  const { light } = shadow
  const drawn = light.shadow.needsUpdate
  if (drawn) {
    light.updateMatrixWorld()
    light.target.updateMatrixWorld()
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.updateMatrices(light)
    light.shadow.needsUpdate = false
  }
  return drawn
}

const texel = ({ light }, x, y, z) => {
  const p = new THREE.Vector3(x, y, z).applyMatrix4(light.shadow.matrix)
  return [p.x * light.shadow.mapSize.x, p.y * light.shadow.mapSize.y]
}

test('a fixed point keeps its place inside a texel when the map moves', () => {
  const shadow = new PlayerShadow()
  draw(shadow, 0, 0, 0)
  const before = texel(shadow, 40, 3, -20)
  for (const to of [[31.37, 0, 11.9], [-7.123, 4.2, 55.01], [240.5, 12.7, -301.77]]) {
    assert.equal(draw(shadow, ...to), true)
    texel(shadow, 40, 3, -20).forEach((v, i) => {
      const moved = v - before[i]
      assert.ok(Math.abs(moved) > 1, 'the map moved')
      assert.ok(Math.abs(moved - Math.round(moved)) < 1e-3, `moved ${moved} texels`)
    })
  }
})

test('the player is at the centre of the map', () => {
  const shadow = new PlayerShadow()
  draw(shadow, 312.3, 9.1, -87.6)
  for (const v of texel(shadow, 312.3, 9.1, -87.6)) assert.ok(Math.abs(v - 2048) <= 0.5001)
})

test('the map is drawn again only after enough movement', () => {
  const shadow = new PlayerShadow()
  assert.equal(draw(shadow, 0, 0, 0), true)
  const placed = shadow.light.position.clone()
  assert.equal(draw(shadow, 0, 0, 0), false)
  assert.equal(draw(shadow, REDRAW_DISTANCE - 0.1, 0, 0), false)
  assert.deepEqual(shadow.light.position, placed)
  assert.equal(draw(shadow, REDRAW_DISTANCE + 0.1, 0, 0), true)
  assert.equal(draw(shadow, REDRAW_DISTANCE + 5, 0, 0), false)
})

test('a request draws the map again without movement', () => {
  const shadow = new PlayerShadow()
  draw(shadow, 0, 0, 0)
  shadow.redraw()
  assert.equal(draw(shadow, 1, 0, 0), true)
  assert.equal(draw(shadow, 1, 0, 0), false)
})
