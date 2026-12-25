import test from 'node:test'
import assert from 'node:assert/strict'
import { wallOf } from '../src/city/facade.js'
import { edge, inside } from '../src/geo/polygon.js'
import * as kvartal from '../src/landmarks/kvartal.js'
import { SHOPS } from '../src/landmarks/kvartal/letters.js'
import { widthOf } from '../src/landmarks/parts/lettering.js'
import { roomsOf } from '../src/rooms/list.js'
import * as top from '../src/landmarks/kvartal/topFloors.js'
import * as front from '../src/landmarks/kvartal/turuFront.js'
import { loadCity } from './centre.js'
import { buildLandmark } from './support/landmark.js'

const { module, ...site } = loadCity().landmarks.find((l) => l.id === kvartal.ids[0])
const near = buildLandmark(kvartal, site)
const turu = wallOf(site.ring, 12)
/** [along Turu street, height, distance in front of it] of a point. */
const local = (x, y, z) => {
  const [dx, dz] = [x - site.ring[12][0], z - site.ring[12][1]]
  return [dx * turu.r[0] + dz * turu.r[1], y, dx * turu.n[0] + dz * turu.n[1]]
}
const triangles = (names) => names.flatMap((name) => {
  const { position, index } = near.ctx.builders[name]
  const corner = (i) => local(...position.slice(i * 3, i * 3 + 3))
  return Array.from({ length: index.length / 3 }, (_, t) => [0, 1, 2].map((k) => corner(index[t * 3 + k])))
})
const solid = triangles(['plaster', 'metal'])

/** Distance of the first body on a straight line from `p` in direction `k`, 1 for down and 2 for the way to the wall. */
const behind = (p, k) => {
  const [u, v] = k === 1 ? [0, 2] : [0, 1]
  let best = Infinity
  for (const [a, b, c] of solid) {
    const area = (b[u] - a[u]) * (c[v] - a[v]) - (b[v] - a[v]) * (c[u] - a[u])
    if (Math.abs(area) < 1e-6) continue
    const s = ((p[u] - a[u]) * (c[v] - a[v]) - (p[v] - a[v]) * (c[u] - a[u])) / area
    const t = ((b[u] - a[u]) * (p[v] - a[v]) - (b[v] - a[v]) * (p[u] - a[u])) / area
    if (s < 0 || t < 0 || s + t > 1) continue
    const way = p[k] - (a[k] + s * (b[k] - a[k]) + t * (c[k] - a[k]))
    if (way > -0.05) best = Math.min(best, way)
  }
  return best
}

test('the new floors of Kvartal stand above Turu and Soola street and the first houses of Riia street', () => {
  const roof = triangles(['snow']).filter((t) => t.every((p) => Math.abs(p[1] - top.TOP) < 0.01))
  const covered = (s, back) => roof.some((t) => inside(t.map(([x, , d]) => [x, -d]), s, back))
  for (const [s, back] of [[2, 2], [44, 10], [86, 2], [84, 30], [70, 60], [86, 70], [4, 30]]) assert.ok(covered(s, back), `roof at ${s}, ${back}`)
  // The courtyard, the step at Soola street and the parts behind have no new floors in the aerial photo.
  for (const [s, back] of [[40, 45], [84, 45], [70, 90], [20, 90], [-6, 70]]) assert.ok(!covered(s, back), `no roof at ${s}, ${back}`)
})

test('the black floor hangs in front of a glass floor', () => {
  const at = (s, y) => behind([s, y, 5], 2)
  for (const s of [6.8, 40, 58, 75]) {
    assert.ok(Math.abs(at(s, 18.6) - 5.05) < 0.3, `black floor at ${s}`)
    const glass = near.ctx.window.position.filter((_, i, all) => i % 3 === 0 && Math.abs(local(all[i], all[i + 1], all[i + 2])[2] + 2.25) < 0.1)
    assert.ok(glass.length > 0, 'glass')
    assert.ok(at(s, 17.8) > 7, `glass floor at ${s} stands back`)
  }
  // The parts with the names of the offices go down to the houses.
  for (const s of [20, 66]) assert.ok(at(s, 17.8) < 5.3, `closed part at ${s}`)
})

test('every name on the front to Turu street has a wall behind it or a canopy below it', () => {
  for (const { text, s, y, height, width, d } of [...front.SIGNS, ...top.SIGNS.map((sign) => ({ ...sign, d: -0.03 }))]) {
    for (const k of [-0.45, 0, 0.45]) {
      const wall = behind([s + k * width, y + height * 0.5, d], 2)
      const canopy = behind([s + k * width, y, d + 0.05], 1)
      assert.ok(wall < 0.3 || canopy < 0.25, `${text} at ${k}: wall ${wall}, canopy ${canopy}`)
    }
  }
})

test('the shop names can be written and do not touch each other', () => {
  for (const { text, font = SHOPS } of [...front.SIGNS, ...top.SIGNS]) assert.ok(widthOf(text, font) > 0, text)
  const boxes = front.SIGNS.map(({ s, y, width, height, text, d }) => ({ text, d, a: s - width / 2, b: s + width / 2, y, top: y + height }))
  for (const [i, p] of boxes.entries()) for (const q of boxes.slice(i + 1)) {
    assert.ok(p.b < q.a || q.b < p.a || p.top < q.y || q.top < p.y, `${p.text} and ${q.text}`)
  }
})

test('people walk along the front to Turu street below the canopies and entrances', () => {
  for (const [name, { position }] of Object.entries(near.ctx.builders)) for (let i = 0; i < position.length; i += 3) {
    const [s, y, d] = local(...position.slice(i, i + 3))
    if (s < 0.5 || s > 87 || d < 0.7 || d > 3) continue
    const [x, , z] = turu.at(s, 0, d)
    assert.ok(y > site.ground(x, z) + 2.4, `${name} at ${s.toFixed(1)}, ${y.toFixed(1)}, ${d.toFixed(1)}`)
  }
})

test('the ground of the town does not come into the shop windows of the low hall', () => {
  const { cuttings } = loadCity().terrain
  const [room] = roomsOf(kvartal.ids[0])
  room.ring.forEach((a, i) => {
    const { normal: n } = edge(room.ring, i)
    const b = room.ring[(i + 1) % room.ring.length]
    for (const side of [-0.1, 0.1]) assert.ok(cuttings.near((a[0] + b[0]) / 2 + n[0] * side, (a[1] + b[1]) / 2 + n[1] * side, 0), `side ${i}`)
  })
})
