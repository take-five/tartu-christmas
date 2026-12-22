import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding } from '../../src/city/building.js'
import { TEXT_V, packNames } from '../../src/city/facade/labels.js'
import { createContext } from '../../src/tiles/buildTile.js'

// The south wall looks along +z at a street. Its left end for a viewer is the point 3 of the ring, at x = 500.
const ring = [[500, 500], [512, 500], [512, 510], [500, 510]]
const [SOUTH, SOUTH_EDGE] = [3, 2]
const roads = [{ kind: 'pedestrian', line: [[450, 516], [560, 516]] }]
function build(front, { near = true, signs = [] } = {}) {
  const ctx = createContext()
  const building = { id: 12, levels: 2, street: 'Uus', number: '1', ring, front: front && { id: 12, roof: { eave: 8 }, ...front } }
  const texts = packNames([], ['KOHVIK']).signs
  addBuilding(ctx, building, { buildings: [building], roads, near, signs, texts })
  return ctx
}
const south = (walls) => ({ walls: [{ ringPoint: SOUTH, ...walls }] })
/** Boxes [x0, x1, y0, y1] of the panes of glass in the south wall. */
const panes = ({ builders: { window: { position, normal } } }) => {
  const found = []
  for (let i = 0; i < position.length; i += 12) {
    if (normal[i + 2] < 0.9) continue
    const at = (k) => [0, 1, 2, 3].map((c) => position[i + c * 3 + k])
    found.push([Math.min(...at(0)), Math.max(...at(0)), Math.min(...at(1)), Math.max(...at(1))].map((v) => Math.round(v * 100) / 100))
  }
  return found.sort((a, b) => a[2] - b[2] || a[0] - b[0])
}
const count = (ctx) => Object.values(ctx.builders).reduce((n, b) => n + b.index.length / 3, 0)
const near = (list, [x, y, z], reach) => list.position.some((_, i) => i % 3 === 0 && Math.hypot(list.position[i] - x, list.position[i + 1] - y, list.position[i + 2] - z) < reach)

test('windows stand where the file says, counted from the left end of the wall', () => {
  const windows = [{ x: [2, 6], y: 1, w: 1, h: 2 }, { x: [6], y: 5, w: 1.2, h: 1.5 }, { x: [9], y: 5, w: 1, h: 1.5, kind: 'blind' }]
  for (const level of [true, false]) assert.deepEqual(panes(build(south({ windows }), { near: level })), [[501.5, 502.5, 1, 3], [505.5, 506.5, 1, 3], [505.4, 506.6, 5, 6.5]])
})

test('a regular row has windows at equal distances', () => {
  const windows = [{ x: { from: 2, to: 10, count: 3 }, y: 1, w: 1, h: 2 }]
  assert.deepEqual(panes(build(south({ windows }))), [[501.5, 502.5, 1, 3], [505.5, 506.5, 1, 3], [509.5, 510.5, 1, 3]])
})

test('near and far have the same glass, lights and colliders', () => {
  const front = south({ windows: [{ x: [2, 6], y: 1, w: 1, h: 2 }, { x: [9.5], y: 0.5, w: 2.5, h: 2.5, kind: 'shop', awning: '#33201f' }], doors: [{ x: 4, y: 0, w: 1, h: 2.4, light: 0.4 }], lamps: [{ x: 3, y: 2.6 }], gable: { x: 6, w: 5, rise: 1.4, lunette: 1.2 } })
  const [a, b] = [true, false].map((level) => build(front, { near: level }))
  assert.deepEqual([a.builders.window.position, a.builders.window.win, a.field.lights, a.colliders], [b.builders.window.position, b.builders.window.win, b.field.lights, b.colliders])
  assert.ok(count(b) < count(a) / 2, `${count(b)} far and ${count(a)} near`)
})

test('a wall without an entry keeps its look when another wall gets one', () => {
  const others = (ctx) => {
    const { position, normal, win } = ctx.builders.window
    return Array.from({ length: position.length / 3 }, (_, i) => i).filter((i) => normal[i * 3 + 2] < 0.9).map((i) => [...position.slice(i * 3, i * 3 + 3), ...win.slice(i * 4, i * 4 + 4)])
  }
  const some = others(build({}))
  assert.ok(some.length > 0)
  // The light and the place of a window come from one row of random values.
  assert.equal(others(build(south({ windows: [] }))).length, some.length)
})

test('a passage is open, and no glass or door closes it', () => {
  const ctx = build(south({ passages: [{ x: 3, y: 0, w: 2.6, h: 3, arch: true }] }))
  assert.deepEqual(panes(ctx), [])
  const { position } = ctx.builders.wood
  assert.equal(position.filter((v, i) => i % 3 === 2 && v > 509).length, 0)
  // Its dark end stands 3 m behind the wall.
  assert.ok(near(ctx.builders.plaster, [501.7, 0, 507], 0.02))
})

test('a wall changes its colour at the height of a zone', () => {
  const { position, color, normal } = build({ colour: '#ffffff', ...south({ zones: [{ to: 3, colour: '#ff0000' }], windows: [{ x: [6], y: 2, w: 1, h: 2 }] }) }).builders.plaster
  const flat = Array.from({ length: position.length / 3 }, (_, i) => i).filter((i) => normal[i * 3 + 2] > 0.99 && Math.abs(position[i * 3 + 2] - 510) < 1e-6 && position[i * 3 + 1] < 7.9)
  const red = flat.filter((i) => color[i * 3 + 1] < 0.01)
  assert.ok(red.length && red.length < flat.length)
  for (const i of red) assert.ok(position[i * 3 + 1] <= 3)
})

test('a sign has its text, and a street sign avoids the windows of the file', () => {
  const text = (ctx) => ctx.builders.paint.uv.filter((v, i) => i % 2 && v >= TEXT_V).length
  const plain = build(south({}))
  for (const kind of ['board', 'hanging']) assert.ok(text(build(south({ signs: [{ text: 'KOHVIK', kind, x: 5, y: 3, w: 2, h: 0.5, colour: '#111111' }] }))) > text(plain), kind)
  const signs = [{ wall: SOUTH_EDGE, name: { text: 'Uus', x: 0, y: 64, w: 90 }, end: false }]
  assert.ok(text(build(south({ windows: [] }), { signs })) > text(plain))
  const glassy = south({ windows: [{ x: [6], y: 0.3, w: 11.8, h: 7.4, kind: 'shop' }] })
  assert.equal(text(build(glassy, { signs })), text(build(glassy)))
})

test('a band stops at a door, and the roof has an edge below it', () => {
  const { position } = build({ trim: '#ffffff', ...south({ doors: [{ x: 6, y: 0, w: 1, h: 2.4 }], bands: [{ y: 1, h: 0.1, d: 0.1 }] }) }).builders.plaster
  const points = Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3))
  const band = points.filter(([, y, z]) => Math.abs(y - 1.1) < 1e-6 && Math.abs(z - 510.1) < 1e-6).map(([x]) => x).sort((a, b) => a - b)
  assert.deepEqual([...new Set(band.map((x) => Math.round(x * 10) / 10))], [499.9, 505.5, 506.5, 512.1])
  // The roof ends 0.5 m in front of the wall and 0.36 m above it. Without a cornice its edge closes the gap.
  const edge = points.filter(([, , z]) => z > 510.5).map(([, y]) => y)
  assert.deepEqual([Math.min(...edge), Math.max(...edge)], [8, 8.36])
})

test('no text of a sign is mirrored', () => {
  for (const kind of ['board', 'hanging']) {
    const { position, normal, uv, index } = build(south({ signs: [{ text: 'KOHVIK', kind, x: 5, y: 3, w: 2, h: 0.5, colour: '#111111' }] })).builders.paint
    const at = (list, i, n) => list.slice(i * n, i * n + n)
    const minus = (a, b) => a.map((v, k) => v - b[k])
    let letters = 0
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = index.slice(t, t + 3)
      if (uv[a * 2 + 1] < TEXT_V) continue
      const [e, f, [eu, ev], [fu, fv]] = [minus(at(position, b, 3), at(position, a, 3)), minus(at(position, c, 3), at(position, a, 3)), minus(at(uv, b, 2), at(uv, a, 2)), minus(at(uv, c, 2), at(uv, a, 2))]
      // From the front, the cross product of the reading direction and the up direction points at the viewer.
      const turn = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
      const front = turn.reduce((sum, v, k) => sum + v * normal[a * 3 + k], 0)
      assert.ok(front * (eu * fv - ev * fu) > 0, kind)
      letters++
    }
    assert.ok(letters >= 2, kind)
  }
})

test('the file sets the eave and the chimneys of a roof without survey data', () => {
  const at = [506, 505]
  const ctx = build({ roof: { eave: 5, chimneys: [{ at, h: 1.5, colour: '#ffffff' }] } })
  const top = Math.max(...ctx.builders.plaster.position.filter((_, i) => i % 3 === 1))
  const ridge = Math.max(...ctx.builders.roof.position.filter((_, i) => i % 3 === 1))
  assert.ok(top > ridge && top < ridge + 2, `chimney to ${top}, ridge at ${ridge}`)
  assert.ok(near(ctx.builders.plaster, [at[0], top, at[1]], 0.8))
  assert.equal(build({ roof: { eave: 5, chimneys: [] } }).builders.plaster.position.filter((v, i) => i % 3 === 1 && v > ridge).length, 0)
})
