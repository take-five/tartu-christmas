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

test('a smaller map has equally soft edges', () => {
  const softness = (shadow) => shadow.light.shadow.radius / shadow.light.shadow.mapSize.x
  assert.equal(new PlayerShadow(false, 2048).light.shadow.map.width, 2048)
  assert.equal(softness(new PlayerShadow(false, 2048)), softness(new PlayerShadow()))
})

test('the map has two bytes of depth and one of colour for each texel, because larger ones take 50 MB more', () => {
  const { map } = new PlayerShadow().light.shadow
  assert.deepEqual([map.depthTexture.type, map.texture.format], [THREE.UnsignedShortType, THREE.RedFormat])
  // One step of the depth is much smaller than the distance that keeps a surface out of its own shadow.
  const { near, far } = new PlayerShadow().light.shadow.camera
  assert.ok((far - near) / 2 ** 16 < new PlayerShadow().light.shadow.normalBias / 10)
})

test('a request draws the map again without movement', () => {
  const shadow = new PlayerShadow()
  draw(shadow, 0, 0, 0)
  shadow.redraw()
  assert.equal(draw(shadow, 1, 0, 0), true)
  assert.equal(draw(shadow, 1, 0, 0), false)
})

test('with a reversed depth the shadow map also compares the other way round', () => {
  const compare = (reversed) => new PlayerShadow(reversed).light.shadow.map.depthTexture.compareFunction
  assert.deepEqual([compare(false), compare(true)], [THREE.LessEqualCompare, THREE.GreaterEqualCompare])
  // The near side of the box has the depth 1 when it is reversed, and -1 otherwise.
  const near = (reversed) => {
    const { camera } = new PlayerShadow(reversed).light.shadow
    return Math.round(new THREE.Vector3(0, 0, -camera.near).applyMatrix4(camera.projectionMatrix).z)
  }
  assert.deepEqual([near(false), near(true)], [-1, 1])
})

test('without a map no redraw waits, because rooms leave the city out of the picture only while none does', () => {
  const shadow = new PlayerShadow(false, 0)
  shadow.redraw()
  assert.equal(draw(shadow, 0, 0, 0), false)
})
