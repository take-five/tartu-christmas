import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createContext } from '../src/tiles/buildTile.js'
import { wallOf } from '../src/city/facade.js'
import * as townHall from '../src/city/townHall.js'

const city = JSON.parse(readFileSync(new URL('../public/city.json', import.meta.url)))
const { ring } = city.buildings.find((b) => townHall.ids.includes(b.id))
const ctx = createContext()
townHall.build(ctx, { id: townHall.ids[0], ring, ground: () => 0 })

/** Corners of a mesh as { x, y, z, light }, where `light` is the mean of the linear colour. */
const corners = ({ position, color }) => Array.from({ length: position.length / 3 }, (_, i) => {
  const [x, y, z] = position.slice(i * 3, i * 3 + 3)
  const [r, g, b] = color.slice(i * 3, i * 3 + 3)
  return { x, y, z, r, g, b, light: (r + g + b) / 3 }
})
const walls = ring.map((_, i) => wallOf(ring, i))
const front = walls.filter((w) => w.length > 25).toSorted((a, b) => b.n[0] - a.n[0])[0]
const middle = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
const fromMiddle = ({ x, z }) => Math.hypot(x - middle[0], z - middle[1])
const { plaster, paint, metal, roof } = Object.fromEntries(Object.entries(ctx.builders).map(([name, b]) => [name, corners(b)]))
const RIDGE = Math.max(...roof.map((p) => p.y))

test('two white chimneys stand on the ridge, on both sides of the tower', () => {
  const high = plaster.filter((p) => p.y > RIDGE + 2 && fromMiddle(p) > 5)
  assert.ok(high.length > 0 && high.every((p) => p.light > 0.6))
  const [far] = high
  const same = high.filter((p) => Math.hypot(p.x - far.x, p.z - far.z) < 4)
  assert.ok(same.length < high.length, 'one group on each side')
  assert.equal(same.length * 2, high.length)
})

test('the tower is dark', () => {
  const tower = [...plaster, ...paint, ...metal].filter((p) => p.y > RIDGE + 0.5 && fromMiddle(p) < 3)
  const dark = tower.filter((p) => p.light < 0.06)
  assert.ok(dark.length > tower.length / 2, `${dark.length} of ${tower.length} corners are dark`)
  assert.ok(Math.max(...tower.map((p) => p.y)) - RIDGE > 13)
})

const across = ({ x, z }) => (x - middle[0]) * -front.n[1] + (z - middle[1]) * front.n[0]
const before = ({ x, z }) => (x - front.at(0, 0)[0]) * front.n[0] + (z - front.at(0, 0)[2]) * front.n[1]
/** The area of the triangles of a mesh that `test` picks by their middle, their colour and their normal. */
function areaOf({ position, color, normal, index }, test) {
  let sum = 0
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => position.slice(index[i + k] * 3, index[i + k] * 3 + 3))
    const [x, y, z] = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3)
    const [r, g] = color.slice(index[i] * 3, index[i] * 3 + 3)
    const [nx, , nz] = normal.slice(index[i] * 3, index[i] * 3 + 3)
    if (!test({ x, y, z, r, g, out: nx * front.n[0] + nz * front.n[1] })) continue
    const [p, q] = [b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])]
    sum += Math.hypot(p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]) / 2
  }
  return sum
}

test('the window frames are red-brown', () => {
  const frames = paint.filter((p) => p.y > 5 && p.y < 14 && p.light > 0.02 && before(p) < 0.1)
  assert.ok(frames.length > 0)
  assert.ok(frames.every((p) => p.r > p.g * 3))
})

test('the upper floors are white with pink fields, and the ground floor is red with dark joints', () => {
  const upper = (isColour) => areaOf(ctx.builders.plaster, (p) => p.out > 0.99 && p.y > 5.2 && p.y < 14 && before(p) > -0.1 && isColour(p))
  const [white, pink] = [upper((p) => p.g > 0.7), upper((p) => p.g > 0.3 && p.g < 0.5)]
  assert.ok(white > pink * 1.1 && pink > 80, `${white} m² of white and ${pink} m² of pink`)
  const red = plaster.filter((p) => p.y > 1.3 && p.y < 4.4 && p.r > p.g * 5)
  assert.ok(red.some((p) => p.r > 0.4) && red.some((p) => p.r < 0.2))
})

test('a wide white shell with a dark oval window and a crown stands in the gable', () => {
  const inGable = plaster.filter((p) => p.y > 14.8 && p.y < 18 && before(p) > 0.45 && before(p) < 0.72 && Math.abs(across(p)) < 2.1)
  const width = (list) => Math.max(...list.map(across)) - Math.min(...list.map(across))
  const window = inGable.filter((p) => p.light < 0.06)
  assert.ok(window.length > 0 && width(window) > 1 && width(window) < 1.4)
  const white = inGable.filter((p) => p.light > 0.7)
  assert.ok(width(white) > 3.7 && Math.max(...white.map((p) => p.y)) > 17.5)
})

test('each side has five windows on each floor', () => {
  const panes = corners(ctx.builders.window)
  for (const wall of walls.filter((w) => w.length < 25)) {
    const places = panes.map(({ x, y, z }) => ({ y, s: (x - wall.at(0, 0)[0]) * wall.r[0] + (z - wall.at(0, 0)[2]) * wall.r[1], d: (x - wall.at(0, 0)[0]) * wall.n[0] + (z - wall.at(0, 0)[2]) * wall.n[1] })).filter(({ s, d }) => Math.abs(d) < 0.3 && s > 0.5 && s < wall.length - 0.5)
    for (const [low, high] of [[1, 4], [5, 8], [10, 13]]) assert.equal(new Set(places.filter(({ y }) => y > low && y < high).map(({ s }) => Math.round(s / 3.25))).size, 5)
  }
})

test('six low steps lead up to the door on three sides', () => {
  const [floor] = townHall.floors({ ring, ground: () => 0 })
  const at = (side, out) => {
    const [x, , z] = front.at(front.length / 2 + side, 0, out)
    return floor.covers(x, z) ? floor.height(x, z) : 0
  }
  for (const way of [(k) => at(0, 4 - k), (k) => at(5 - k, 1), (k) => at(k - 5, 1)]) {
    let [last, climbs] = [0, 0]
    for (let k = 0; k <= 3.2; k += 0.05) {
      const now = way(k)
      assert.ok(now - last > -1e-9 && now - last < 0.17, `a step of ${now - last} m`)
      if (now > last + 0.01) climbs++
      last = now
    }
    assert.equal(climbs, 6)
    assert.ok(Math.abs(last - 0.9) < 1e-9)
  }
  assert.equal(at(4.2, 1), 0)
  assert.equal(at(0, -1), 0)
})

test('six flagpoles, two lanterns and two lamps with six lanterns stand before the front', () => {
  const round = ctx.colliders.filter((c) => c.r).map((c) => ({ ...c, s: across(c), d: before(c) }))
  const [poles, single, large] = [0.1, 0.25, 0.38].map((r) => round.filter((c) => c.r === r))
  assert.deepEqual([poles.length, single.length, large.length], [6, 2, 2])
  for (const list of [poles, single, large]) assert.ok(Math.abs(list.reduce((sum, c) => sum + c.s, 0)) < 0.5, 'the same on both sides')
  const flags = corners(ctx.builders.fabric)
  for (const pole of poles) {
    assert.ok(Math.max(...paint.filter((p) => Math.hypot(p.x - pole.x, p.z - pole.z) < 0.2).map((p) => p.y)) > 8)
    assert.ok(flags.some((p) => Math.hypot(p.x - pole.x, p.z - pole.z) < 0.6))
  }
  const glass = corners(ctx.builders.glow)
  const lamps = (c) => new Set(glass.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < 1.5).map((p) => Math.round((Math.atan2(p.x - c.x, p.z - c.z) * 5) / (Math.PI * 2)) + (p.y > 4.4 ? 10 : 0))).size
  for (const c of large) assert.ok(lamps(c) >= 6)
  assert.ok(glass.filter((p) => before(p) > 3).every((p) => p.y > 3))
})

test('the lamps before the front are not brighter than the two lanterns and the two door lamps that stood there', () => {
  const sum = ctx.field.lights.filter((l) => before(l) > 3).reduce((total, l) => total + l.c[0], 0)
  assert.ok(sum > 0 && sum <= 2 * 44 + 2 * 7, `${sum}`)
})

test('from afar and on a tablet the same lamps and obstacles have fewer triangles', () => {
  const count = (context, far) => {
    townHall.build(context, { id: townHall.ids[0], ring, ground: () => 0, far })
    return { triangles: Object.values(context.builders).reduce((sum, b) => sum + b.index.length / 3, 0), lights: context.field.lights, colliders: context.colliders }
  }
  const [full, tablet, far] = [count(createContext()), count(createContext({ plain: true })), count(createContext({ merged: true }), true)]
  for (const simple of [tablet, far]) {
    assert.ok(simple.triangles < full.triangles * 0.6, `${simple.triangles} of ${full.triangles}`)
    assert.deepEqual([simple.lights, simple.colliders], [full.lights, full.colliders])
  }
  assert.ok(full.triangles < 35_000, `${full.triangles}`)
})
