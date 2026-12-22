import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { closestOnSegment, inside } from '../src/geo/polygon.js'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'
import * as catholic from '../src/landmarks/catholicChurch.js'
import * as cityWall from '../src/landmarks/cityWall.js'
import * as palmHouse from '../src/landmarks/palmHouse.js'
import * as stJohns from '../src/landmarks/stJohnsChurch.js'
import * as stLukes from '../src/landmarks/stLukesChurch.js'
import * as university from '../src/landmarks/universityMain.js'
import * as uspenski from '../src/landmarks/uspenskiChurch.js'
import { Bulbs } from '../src/light/Bulbs.js'
import { LightField } from '../src/light/LightField.js'

// Rings from OpenStreetMap. Ground heights at the ring corners from the 1 m terrain model.
const sites = JSON.parse(readFileSync(new URL('./fixtures/old-town.json', import.meta.url)))

// `top` is the highest point in scene metres: LOD2 model, or the surface model where LOD2 has no spire.
// `reach` is how far steps, eaves and lamps may stand outside the footprint.
const LANDMARKS = [
  { name: 'university main building', module: university, top: 27.1, reach: 3, triangles: 40000 },
  { name: "St John's Church", module: stJohns, top: 57.1, reach: 1.2, triangles: 40000 },
  // The spire is missing from both models. This height is an estimate from a photo.
  { name: 'Uspenski church', module: uspenski, top: 30.7, reach: 2.6, triangles: 40000 },
  { name: 'Catholic church', module: catholic, top: 71.9, reach: 1.2, triangles: 40000 },
  { name: "St Luke's church", module: stLukes, top: 43.9, reach: 2.7, triangles: 10000 },
  // The height of 1418996446 is an estimate, because trees cover it in the surface model.
  { name: 'city wall', module: cityWall, top: { 1418996447: 3.8, 1418996446: 2.2, 1419108920: 0.4 }, reach: 1.6, triangles: 10000 },
  { name: 'palm house', module: palmHouse, top: 20.5, reach: 1.2, triangles: 10000 },
]

export const groundOf = ({ ring, ground }) => (x, z) => {
  let [sum, weight] = [0, 0]
  ring.forEach(([rx, rz], i) => {
    const w = 1 / ((x - rx) ** 2 + (z - rz) ** 2 + 0.01) ** 2
    sum += ground[i] * w
    weight += w
  })
  return sum / weight
}

function build(module, id, far) {
  const names = ['plaster', 'roof', 'snow', 'wood', 'paint', 'metal', 'fabric', 'glow', 'pane']
  const builders = Object.fromEntries(names.map((n) => [n, new MeshBuilder()]))
  builders.window = new MeshBuilder({ windows: true })
  const ctx = { ...builders, builders, field: new LightField(), bulbs: new Bulbs(), colliders: [] }
  const site = sites[id]
  module.build(ctx, { id: Number(id), ring: site.ring, height: site.height, ground: groundOf(site), far })
  const triangles = Object.values(builders).reduce((n, b) => n + b.index.length / 3, 0)
  return { ctx, builders, triangles, lights: [ctx.field.lights, ctx.bulbs.position, ctx.bulbs.color, ctx.bulbs.shape, builders.window.win, builders.glow.position] }
}

const distanceOutside = (ring, x, z) => inside(ring, x, z) ? 0 : Math.min(...ring.map((a, i) => {
  const [cx, cz] = closestOnSegment(x, z, a, ring[(i + 1) % ring.length])
  return Math.hypot(x - cx, z - cz)
}))

for (const { name, module, top, reach, triangles } of LANDMARKS) {
  for (const id of [module.ID ?? module.IDS].flat()) {
    const near = build(module, id, false)
    const far = build(module, id, true)

    test(`${name} ${id}: triangles are within budget`, () => {
      assert.ok(near.triangles > 0 && near.triangles <= triangles, `near ${near.triangles}`)
      assert.ok(far.triangles > 0 && far.triangles <= Math.min(5000, triangles), `far ${far.triangles}`)
    })

    test(`${name} ${id}: near and far have equal lights`, () => assert.deepEqual(far.lights, near.lights))

    test(`${name} ${id}: all numbers are finite`, () => {
      for (const { builders, ctx } of [near, far]) {
        for (const [part, b] of Object.entries(builders)) for (const key of ['position', 'normal', 'uv', 'color', 'win']) assert.ok(b[key].every(Number.isFinite), `${part} ${key}`)
        assert.ok(ctx.bulbs.position.every(Number.isFinite))
      }
    })

    test(`${name} ${id}: stays on its footprint and has the measured height`, () => {
      for (const { builders } of [near, far]) {
        let highest = -Infinity
        let furthest = 0
        for (const { position } of Object.values(builders)) {
          for (let i = 0; i < position.length; i += 3) {
            highest = Math.max(highest, position[i + 1])
            furthest = Math.max(furthest, distanceOutside(sites[id].ring, position[i], position[i + 2]))
          }
        }
        assert.ok(Math.abs(highest - (top[id] ?? top)) <= 1, `top at ${highest}`)
        assert.ok(furthest <= reach, `${furthest} m outside`)
      }
    })
  }
}
