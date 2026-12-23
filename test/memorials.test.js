import test from 'node:test'
import assert from 'node:assert/strict'
import * as memorials from '../src/landmarks/memorials.js'
import { area } from '../src/geo/polygon.js'
import { createContext } from '../src/tiles/buildTile.js'
import { modelOf } from '../src/statues/model.js'
import { loadCity } from './centre.js'
import { free } from './hillSite.js'

const city = loadCity()
/** How far the parts of a monument reach from its place. The others stay within 4.6 m. */
const REACH = { 333238657: 6, 429770735: 5, 2338597398: 7, 7148720636: 15, 429770738: 5 }

function built(id, far) {
  const ctx = Object.assign(createContext({ merged: far }), { modelOf })
  const site = { ...city.landmarks.find((l) => l.id === id), far }
  memorials.build(ctx, site)
  const builders = Object.values(ctx.builders)
  return { ctx, site, builders, triangles: builders.reduce((n, b) => n + b.index.length / 3, 0) }
}

test('every statue in the centre is on the list', () => {
  const plain = ['Karl Menning', 'Friedebert Tuglase monument', 'Kivisild', 'Juri Lotman', 'Pronkssiga']
  const left = city.statues.filter((s) => s.kind !== 'plaque' && s.kind !== 'street_art' && s.kind !== 'fountain' && s.kind !== 'stone' && s.name && Math.hypot(s.x, s.z) < 420 && s.z > -400)
  assert.deepEqual(left.map((s) => s.name).filter((name) => !plain.includes(name)), ['Eesti ja armeenia rahva sõpruse mälestusmärk'])
})

for (const id of memorials.ids) {
  test(`memorial ${id} is small, solid and the same at both levels`, () => {
    const [full, simple] = [built(id, false), built(id, true)]
    const [x, z] = full.site.ring[0]
    for (const { builders, ctx, site } of [full, simple]) {
      const base = site.ground(x, z)
      for (const b of builders) {
        for (const list of [b.position, b.normal, b.uv, b.color, b.surf]) assert.ok(list.every(Number.isFinite), 'all numbers are finite')
        for (let i = 0; i < b.position.length; i += 3) {
          const [px, py, pz] = b.position.slice(i, i + 3)
          assert.ok(Math.hypot(px - x, pz - z) < (REACH[id] ?? 4.6), `a part is ${Math.hypot(px - x, pz - z).toFixed(1)} m away`)
          assert.ok(py > base - 3 && py < base + 7.6, `a part is at ${(py - base).toFixed(1)} m`)
        }
      }
      for (const { ring } of ctx.colliders) assert.ok(!ring || area(ring) > 0, 'collider rings have the direction of the footprints')
      assert.ok(!free(ctx.colliders, ...(id === 2338597398 ? full.site.ring[0].map((v, i) => ctx.figures[0].matrix[12 + i * 2]) : [x, z]), base + 0.1), 'a player does not walk through it')
      assert.ok(free(ctx.colliders, x + 14, z + 14, base))
    }
    assert.ok(full.triangles <= 13_000, `near has ${full.triangles} triangles`)
    assert.ok(simple.triangles <= 2400, `far has ${simple.triangles} triangles`)
    assert.deepEqual(simple.ctx.field.lights, full.ctx.field.lights)
    const bare = ({ ctx }) => ctx.figures.map(({ spans, ...figure }) => figure)
    assert.deepEqual(bare(simple), bare(full))
    for (const { spans } of full.ctx.figures) for (const [part, [start, count]] of Object.entries(spans)) assert.ok(count > 0 && start + count <= full.ctx.builders[part].index.length)
  })
}
