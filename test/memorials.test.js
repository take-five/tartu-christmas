import test from 'node:test'
import assert from 'node:assert/strict'
import * as memorials from '../src/landmarks/memorials.js'
import { area } from '../src/geo/polygon.js'
import { buildSite, checkLandmark, free, siteOf } from './hillSite.js'

const BAER = 333238657

for (const id of memorials.ids) {
  test(`memorial ${id} is small, solid and the same at both levels`, () => {
    checkLandmark(memorials, id, { tolerance: id === BAER ? 6 : 4, height: [2, 7.4], near: 2600, far: 700 })
    const { colliders } = buildSite(memorials, id)
    const [[x, z]] = siteOf(id).ring
    assert.ok(!free(colliders, x, z), 'a player does not walk through it')
    assert.ok(free(colliders, x + 9, z + 9))
    for (const { ring } of colliders) assert.ok(!ring || area(ring) > 0, 'collider rings have the direction of the footprints')
  })
}
