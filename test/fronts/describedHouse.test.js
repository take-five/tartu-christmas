import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding } from '../../src/city/building.js'
import { TEXT_V, packNames } from '../../src/city/facade/labels.js'
import { shopSeed } from '../../src/city/facade/shopKinds.js'
import { textsOf } from '../../src/city/fronts/format.js'
import { SURFACE } from '../../src/city/wallSurfaces.js'
import { createContext } from '../../src/tiles/buildTile.js'
import { lettersIn } from '../letters.js'

// The south wall looks along +z at a street. Its left end for a viewer is the point 3 of the ring, at x = 500.
const ring = [[500, 500], [512, 500], [512, 510], [500, 510]]
const [SOUTH, SOUTH_EDGE] = [3, 2]
const roads = [{ kind: 'pedestrian', line: [[450, 516], [560, 516]] }]
function build(front, { near = true, signs = [], plainRest } = {}) {
  const ctx = createContext()
  const building = { id: 12, levels: 2, street: 'Uus', number: '1', ring, front: front && { id: 12, roof: { eave: 8 }, ...front } }
  const texts = packNames([], ['KOHVIK', 'E–R 10–18', 'L 10–16']).signs
  addBuilding(ctx, building, { buildings: [building], roads, near, signs, texts, plainRest })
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

test('in the town a wall without an entry has windows but no frames', () => {
  const front = south({ windows: [{ x: [2], y: 1, w: 1, h: 2 }] })
  const [full, bare] = [false, true].map((plainRest) => build(front, { plainRest }))
  assert.equal(bare.builders.window.index.length, full.builders.window.index.length)
  const behind = (ctx) => points(ctx.builders.paint).filter(([, , z]) => z < 509).length
  assert.ok(behind(full) > 100)
  assert.equal(behind(bare), 0)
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
  const band = points.filter(([, y, z]) => Math.abs(y - 1.1) < 1e-6 && Math.abs(z - 510.108) < 1e-6).map(([x]) => x).sort((a, b) => a - b)
  assert.deepEqual([...new Set(band.map((x) => Math.round(x * 10) / 10))], [499.9, 505.5, 506.5, 512.1])
  // The roof ends 0.5 m in front of the wall and 0.36 m above it. Without a cornice its edge closes the gap.
  const edge = points.filter(([, , z]) => z > 510.5).map(([, y]) => y)
  assert.deepEqual([Math.min(...edge), Math.max(...edge)], [8, 8.36])
})

test('no text of a sign is mirrored', () => {
  for (const [kind, turned] of [['board'], ['hanging'], ['board', true], ['hanging', true]]) {
    const letters = lettersIn(build(south({ signs: [{ text: 'KOHVIK', kind, ...(turned ? { turned, w: 0.5, h: 2 } : { w: 2, h: 0.5 }), x: 5, y: 3, colour: '#111111' }] })).builders.paint)
    assert.ok(letters.length >= 2 && letters.every((l) => l.readable), kind)
  }
})

test('a stacked sign has its letters below each other in front of a column', () => {
  const sign = { text: 'AB C', kind: 'stacked', x: 5, y: 1, w: 0.5, h: 4, out: 0.3, colour: '#ffffff', ink: '#ff0000' }
  const pilasters = { x: [5], w: 0.75, d: 0.25 }
  const { paint, plaster } = build(south({ signs: [sign], pilasters })).builders
  const red = points(paint).filter((_, i) => paint.color[i * 3] > paint.color[i * 3 + 1] + 0.5)
  // A, B and C have a quarter of the banner each, and the space between B and C stays empty.
  const levels = [0, 1, 2, 3].map((k) => red.filter(([, y]) => y > 4.94 - (k + 1) * 0.94 && y < 4.94 - k * 0.94).length)
  assert.deepEqual(levels.map((n) => n > 0), [true, true, false, true])
  assert.ok(red.every(([x]) => x > 504.75 && x < 505.25))
  const column = Math.max(...points(plaster).filter(([x, y]) => Math.abs(x - 505) < 0.4 && y > 1 && y < 5).map(([, , z]) => z))
  assert.ok(Math.min(...red.map(([, , z]) => z)) > column)
  assert.deepEqual(textsOf([south({ signs: [sign] })]), [])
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

const points = ({ position }) => Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3))
const both = (check) => [true, false].forEach(check)

test('a part of a wall stands forward and has its own colour and windows', () => {
  const windows = (x) => [{ x: [x], y: 1, w: 1, h: 2 }]
  const parts = [{ from: 0, to: 4, windows: windows(2) }, { from: 4, to: 12, out: 0.5, colour: '#ff0000', windows: windows(9) }]
  both((level) => {
    const ctx = build({ colour: '#ffffff', ...south({ parts }) }, { near: level })
    assert.deepEqual(panes(ctx), [[501.5, 502.5, 1, 3], [508.5, 509.5, 1, 3]])
    const depths = ctx.builders.window.position.filter((v, i) => i % 3 === 2 && ctx.builders.window.normal[i] > 0.9)
    assert.deepEqual([...new Set(depths.map((z) => z.toFixed(1)))].sort(), ['509.8', '510.3'])
    const { position, color } = ctx.builders.plaster
    const red = points(ctx.builders.plaster).filter((_, i) => color[i * 3] > 0.5 && color[i * 3 + 1] < 0.01 && position[i * 3 + 2] > 510.4)
    assert.deepEqual([Math.min(...red.map(([x]) => x)), Math.max(...red.map(([x]) => x))], [504, 512])
  })
})

test('a flat arch is as high as the file says', () => {
  const { position, normal } = build(south({ windows: [{ x: [6], y: 1, w: 2, h: 2, arch: 0.3, surround: 'flat' }] })).builders.window
  const tops = position.filter((v, i) => i % 3 === 1 && normal[i + 1] > 0.9)
  assert.equal(Math.max(...tops).toFixed(2), '3.30')
})

test('joints cross the wall beside the openings, near the player only', () => {
  const front = (courses) => south({ doors: [{ x: 6, y: 0, w: 2, h: 2.5 }], courses })
  const joints = (level) => count(build(front([{ from: 0.5, to: 2.5, step: 0.5 }]), { near: level })) - count(build(front([]), { near: level }))
  // Four joints at each side of the door, and one more above it would need y = 2.5.
  assert.deepEqual([joints(true), joints(false)], [16, 0])
})

test('painted stripes run up the wall and leave the openings free, near the player only', () => {
  const front = (stripes) => south({ colour: '#aa8888', doors: [{ x: 6, y: 0, w: 2, h: 2.5 }], stripes })
  const striped = (level) => build(front([{ from: 1, to: 5, x0: 0.5, x1: 11.5, step: 2, w: 0.4, colour: '#00ff00' }]), { near: level })
  // Six stripes stand at 0.7, 2.7, 4.7, 6.7, 8.7 and 10.7 m. The one at 6.7 m goes on above the door only.
  assert.equal(count(striped(true)) - count(build(front([]))), 12)
  assert.equal(count(striped(false)), count(build(front([]), { near: false })))
  const { position, color } = striped(true).builders.plaster
  const green = Array.from({ length: position.length / 3 }, (_, i) => i).filter((i) => color[i * 3 + 1] > 0.9 && color[i * 3] < 0.1).map((i) => position.slice(i * 3, i * 3 + 2))
  assert.equal(green.length, 24)
  assert.deepEqual(green.filter(([x, y]) => x > 505 && x < 507 && y < 2.5), [])
})

test('metal slats go across the wall in front of the windows, near the player only', () => {
  const front = (slats) => south({ windows: [{ x: [6], y: 2, w: 2, h: 1.5 }], slats })
  const covered = (level) => build(front([{ from: 1, to: 5, step: 0.5, h: 0.1, d: 0.2, colour: '#00ff00' }]), { near: level })
  // The rows start at 1, 1.5, ... and 4.5 m.
  assert.equal(count(covered(true)) - count(build(front([]))), 16)
  assert.equal(count(covered(false)), count(build(front([]), { near: false })))
  assert.equal(points(covered(true).builders.plaster).filter(([, y, z]) => y > 1.9 && y < 3.4 && Math.abs(z - 510.2) < 1e-3).length, 12)
})

test('a column is round and stands between the heights of the file', () => {
  both((level) => {
    const column = (more) => points(build({ ...south({ pilasters: [{ x: [6], w: 0.6, d: 0.1, from: 3, to: 7, colour: '#00ff00', ...more }] }) }, { near: level }).builders.plaster).filter(([x, y, z]) => Math.abs(x - 506) < 0.5 && y > 2.9 && y < 7.1 && z > 510.09)
    const deepest = (list) => Math.max(...list.map(([, , z]) => z))
    assert.ok(deepest(column({ round: true })) > deepest(column({})) + 0.2)
    assert.deepEqual([Math.min(...column({}).map(([, y]) => y)), Math.max(...column({}).map(([, y]) => y))], [3, 7])
  })
})

test('an attic stands on the wall, solid or as a railing', () => {
  for (const kind of ['wall', 'rail']) both((level) => {
    const top = (attics) => Math.max(...points(build(south({ attics }), { near: level }).builders.plaster).filter(([, , z]) => z > 509.5).map(([, y]) => y))
    assert.ok(Math.abs(top([{ kind, x: 6, w: 6, h: 1.5 }]) - 9.5) < 0.1, `${top([{ kind, x: 6, w: 6, h: 1.5 }])}`)
  })
})

test('a dormer has a window above the eave, equal near and far', () => {
  for (const kind of ['box', 'arch', 'eye', 'tri']) {
    const [a, b] = [true, false].map((level) => build(south({ dormers: [{ kind, x: [3, 9], back: 1, w: 1.4, h: 1.2 }] }), { near: level }).builders)
    assert.deepEqual([a.window.position, a.window.win], [b.window.position, b.window.win])
    const glass = points(a.window).filter(([, y, z]) => y > 8.2 && z > 508.5)
    assert.ok(glass.length >= 6, kind)
    assert.ok(glass.every(([x]) => Math.abs(x - 503) < 0.7 || Math.abs(x - 509) < 0.7), kind)
  }
})

test('the steep part of a mansard roof has the roof material and leans back', () => {
  // A measured roof whose edge is 2 m above the end of the masonry.
  const roof = { points: [[500, 10, 510], [512, 10, 510], [512, 10, 500], [500, 10, 500]], faces: [[0, 1, 2, 3]] }
  const ctx = createContext()
  const building = { id: 12, levels: 2, street: 'Uus', number: '1', ring, roof, front: { id: 12, walls: [{ ringPoint: SOUTH, eave: 8, mansard: { colour: '#0000ff', out: 0.4 } }] } }
  addBuilding(ctx, building, { buildings: [building], roads, near: true })
  const steep = points(ctx.builders.roof).filter(([, y]) => y < 10.01)
  assert.ok(steep.some(([, y, z]) => Math.abs(y - 8) < 0.1 && Math.abs(z - 510.4) < 0.01))
  assert.ok(steep.some(([, y, z]) => Math.abs(y - 10) < 0.01 && z < 510.1))
  const plain = points(ctx.builders.plaster).filter(([x, y, z]) => x > 500.5 && x < 511.5 && y > 9 && Math.abs(z - 510) < 1e-6)
  assert.equal(plain.length, 0)
})

test('a gable has the material of its wall', () => {
  // The south wall ends at 8 m in its corners and at 12 m in its middle.
  const roof = { points: [[500, 8, 510], [506, 12, 510], [506, 12, 500], [500, 8, 500], [512, 8, 510], [512, 8, 500]], faces: [[0, 1, 2, 3], [1, 4, 5, 2]] }
  const ctx = createContext()
  addBuilding(ctx, { id: 12, levels: 2, street: 'Uus', number: '1', ring, roof, front: { id: 12, surface: 'boards', walls: [{ ringPoint: SOUTH, surface: 'brick' }] } }, { buildings: [], roads, near: true })
  const { surf } = ctx.builders.plaster
  const top = points(ctx.builders.plaster).map(([, y, z], i) => [y, z, Math.floor(surf[i * 2])]).filter(([y, z]) => y > 11.9 && Math.abs(z - 510) < 1e-6)
  assert.deepEqual([...new Set(top.map(([, , kind]) => kind))], [SURFACE.brick])
})

test('a side against another house has the surface that the file gives', () => {
  const next = { id: 13, ring: [[512, 500], [520, 500], [520, 510], [512, 510]] }
  const kinds = (front) => {
    const ctx = createContext()
    const house = { id: 12, levels: 2, street: 'Uus', number: '1', ring, front: { id: 12, roof: { eave: 8 }, ...front } }
    addBuilding(ctx, house, { buildings: [house, next], roads, near: true })
    const { surf } = ctx.builders.plaster
    return new Set(points(ctx.builders.plaster).flatMap(([x, y, z], i) => (Math.abs(x - 512) < 1e-6 && y > 3 && y < 8.01 && z > 499 && z < 511 ? [Math.floor(surf[i * 2])] : [])))
  }
  assert.ok(kinds({ surface: 'plaster' }).has(SURFACE.brick))
  const said = kinds({ surface: 'plaster', sideSurface: 'plaster' })
  assert.ok(said.has(SURFACE.plaster) && !said.has(SURFACE.brick))
})

test('a mansard goes up to the height of the file where the measured roof has a hole', () => {
  // The survey found the ground in the first 2 m behind the wall.
  const roof = { points: [[500, 0.2, 510], [512, 0.2, 510], [512, 0.2, 508], [500, 0.2, 508], [500, 12, 508], [512, 12, 508], [512, 12, 500], [500, 12, 500]], faces: [[0, 1, 2, 3], [4, 5, 6, 7]] }
  const ctx = createContext()
  addBuilding(ctx, { id: 12, levels: 2, street: 'Uus', number: '1', ring, roof, front: { id: 12, walls: [{ ringPoint: SOUTH, eave: 8, mansard: { colour: '#0000ff', to: 11 } }] } }, { buildings: [], roads, near: true })
  const own = points(ctx.builders.roof).filter((_, i) => ctx.builders.roof.color[i * 3 + 2] > 0.9)
  assert.ok(own.some(([, y, z]) => y === 11 && z === 510))
  assert.ok(own.some(([, y, z]) => y === 12 && z < 508), 'a lid closes the hole behind it')
})

test('the walls that stand on a measured roof can have their own colour', () => {
  // A low roof with a higher block on its west half.
  const box = ([x0, x1], y) => [[x0, y, 500], [x0, y, 510], [x1, y, 510], [x1, y, 500]]
  const roof = { points: [...box([500, 506], 9), ...box([506, 512], 5)], faces: [[0, 1, 2, 3], [4, 5, 6, 7]] }
  const reds = (steps) => {
    const ctx = createContext()
    const building = { id: 12, levels: 2, ring, roof, front: { id: 12, colour: '#00ff00', roof: { steps }, walls: [] } }
    addBuilding(ctx, building, { buildings: [building], roads, near: true })
    const { position, color } = ctx.builders.plaster
    return points({ position }).filter((_, i) => color[i * 3] > 0.5 && color[i * 3 + 1] < 0.1)
  }
  const step = reds({ colour: '#ff0000', surface: 'boards' })
  assert.ok(step.length > 0)
  for (const [x, y] of step) assert.ok(Math.abs(x - 506) < 0.01 && y >= 4.99 && y <= 9.01, `${x}, ${y}`)
  assert.equal(reds(undefined).length, 0)
})

test('a corner of a measured roof can get another height', () => {
  const roof = { points: [[500, 9, 500], [500, 5, 510], [512, 5, 510], [512, 5, 500]], faces: [[0, 1, 2, 3]] }
  const top = (corners) => {
    const ctx = createContext()
    const building = { id: 12, levels: 2, ring, roof, front: { id: 12, roof: { corners, chimneys: [] }, walls: [] } }
    addBuilding(ctx, building, { buildings: [building], roads, near: true })
    return Math.max(...points(ctx.builders.plaster).map(([, y]) => y))
  }
  assert.ok(top(undefined) > 8.9)
  assert.ok(top([{ at: [500, 500], y: 5 }]) < 5.2)
})

test('panels, statues and steps stand in front of the wall', () => {
  const plain = build(south({ doors: [{ x: 3, y: 1, w: 1, h: 2.4 }] }))
  const some = build(south({ doors: [{ x: 3, y: 1, w: 1, h: 2.4, steps: 3 }], panels: [{ x: { from: 5, to: 9, count: 3 }, y: 4, w: 1, h: 0.5, colour: '#00ff00' }], statues: [{ x: 11, y: 5, h: 2 }] }))
  const more = points(some.builders.plaster).length - points(plain.builders.plaster).length
  assert.ok(more > 3 * 20)
  assert.ok(near(some.builders.plaster, [504.22, 0.33, 510.94], 0.05))
  assert.ok(near(some.builders.plaster, [511, 7, 510.4], 0.4))
  assert.ok(!near(plain.builders.plaster, [511, 7, 510.4], 0.4))
})

test('a panel can be a deep box in the surface of a wall', () => {
  const front = south({ panels: [{ x: [6], y: 4, w: 4, h: 3, d: 1.2, surface: 'uprightBoards', colour: '#00ff00' }] })
  for (const level of [true, false]) {
    const { plaster } = build(front, { near: level }).builders
    const box = points(plaster).flatMap(([, , z], i) => (z > 511.1 ? [Math.floor(plaster.surf[i * 2])] : []))
    assert.ok(box.length > 0)
    assert.ok(box.every((id) => id === SURFACE.uprightBoards))
  }
})

test('a round plate can stand in front of a gable', () => {
  const deepest = (out) => Math.max(...points(build(south({ signs: [{ text: 'LUS', kind: 'round', x: 6, y: 5, w: 0.8, h: 0.8, colour: '#222222', out }] })).builders.paint).filter(([x, y]) => Math.abs(x - 506) < 0.5 && y > 4.9 && y < 5.9).map(([, , z]) => z))
  assert.ok(Math.abs(deepest(0.4) - deepest(0) - 0.4) < 0.01)
})

test('a door on an upper floor has no steps, and the plinth goes on below it', () => {
  const stone = (door) => points(build(south({ plinth: { to: 0.8, colour: '#808080' }, doors: [{ x: 6, w: 1, h: 2.4, ...door }] })).builders.plaster).filter(([x, y, z]) => x > 505.3 && x < 506.7 && y < 3.9 && z > 510.05)
  assert.ok(stone({ y: 0.3 }).some(([, , z]) => z > 510.3))
  assert.equal(stone({ y: 4 }).filter(([, , z]) => z > 510.12).length, 0)
  const joint = points(build(south({ plinth: { to: 0.8, colour: '#808080' }, doors: [{ x: 6, y: 4, w: 1, h: 2.4 }] })).builders.plaster)
  assert.equal(joint.filter(([x, y, z]) => Math.abs(x - 505.4) < 0.01 && y < 0.9 && z > 510.05).length, 0)
})

test('far mouldings and pilasters are cheaper and reach as far as near ones', () => {
  const front = south({ bands: [{ y: 4, h: 0.3, d: 0.2 }], cornice: { h: 0.6, d: 0.5 }, pilasters: { x: [3, 9], w: 0.8, d: 0.2, round: true } })
  const [a, b] = [true, false].map((level) => build(front, { near: level }).builders.plaster)
  assert.ok(b.index.length < a.index.length * 0.7, `${b.index.length / 3} far and ${a.index.length / 3} near`)
  both((level) => {
    const drawn = points(level ? a : b)
    assert.ok(drawn.some(([x, y, z]) => Math.abs(x - 503) < 0.5 && y > 4.5 && y < 7.6 && Math.abs(z - 510.6) < 0.02))
    assert.ok(drawn.some(([, y, z]) => Math.abs(y - 4) < 0.01 && Math.abs(z - 510.2) < 0.01))
  })
})

test('a wide surround makes a wider arch trim', () => {
  const widest = (surround) => Math.max(...points(build(south({ colour: '#ffffff', windows: [{ x: [6], y: 1, w: 2, h: 2, arch: true, surround }] })).builders.plaster).filter(([, y, z]) => y > 0.95 && y < 3.05 && Math.abs(z - 510.06) < 0.005).map(([x]) => x))
  assert.ok(Math.abs(widest('flat') - 507.2) < 0.01)
  assert.ok(Math.abs(widest('wide') - 507.42) < 0.01)
})

/** The seed and light of each pane: [seed, light]. */
const rooms = ({ win }) => Array.from({ length: win.length / 4 }, (_, i) => [win[i * 4 + 2], win[i * 4 + 3]])

test('a large pane of an office shows a room and not the goods of a shop', () => {
  const row = (more) => rooms(build(south({ windows: [{ x: { from: 2, to: 10, count: 3 }, y: 4, w: 2.4, h: 2, kind: 'shop', ...more }] })).builders.window)
  const offices = (list) => list.filter(([seed, light]) => seed >= 1 && seed < 2 && light >= 0 && light <= 1).length
  // Four corners for each of the three panes.
  assert.equal(offices(row({ behind: 'office' })), 12)
  assert.equal(offices(row({})), 0)
})

test('an office gives no light to the street, and the other windows keep theirs', () => {
  const front = (behind) => build(south({ windows: [{ x: [2, 6], y: 0.5, w: 2.4, h: 2, kind: 'shop', ...behind }, { x: [10], y: 4, w: 1, h: 1.5 }] }))
  const [shop, office] = [front({}), front({ behind: 'office' })]
  assert.ok(office.field.lights.length < shop.field.lights.length)
  assert.deepEqual(rooms(office.builders.window).slice(-4), rooms(shop.builders.window).slice(-4))
})

test('a named kind gives all windows of a shop one room and light, and an empty room stays dark', () => {
  const row = (behind) => rooms(build(south({ windows: [{ x: { from: 1.5, to: 10.5, count: 8 }, y: 0.5, w: 0.8, h: 2, behind }] })).builders.window)
  // The other walls of the house have windows of homes, with seeds below 1.
  const kinds = (list) => new Set(list.filter(([seed]) => seed >= 1).map(([seed, light]) => `${Math.floor(seed)} ${light > 1.1 ? 'open' : 'dark'}`))
  assert.deepEqual([...kinds(row('books'))], [`${Math.floor(shopSeed('books', 0))} open`])
  assert.deepEqual([...kinds(row('empty'))], [`${Math.floor(shopSeed('empty', 0))} dark`])
})

test('a gable has an oval window in front of its face', () => {
  const [a, b] = [true, false].map((level) => build(south({ gable: { x: 6, w: 9, rise: 3, oval: 1.2 } }), { near: level }).builders.window)
  assert.deepEqual([a.position, a.win], [b.position, b.win])
  const glass = points(a).filter(([, y]) => y > 8.2)
  const size = (k) => Math.max(...glass.map((p) => p[k])) - Math.min(...glass.map((p) => p[k]))
  assert.ok(Math.abs(size(1) - 1.2) < 0.05 && size(0) < size(1), `${size(0)} by ${size(1)} m`)
})

test('a bay hangs in front of the wall between its heights, with glass on each floor', () => {
  both((level) => {
    const { builders } = build(south({ bays: [{ x: 6, w: 2.4, d: 1, y: 3, h: 4.5, floors: 2 }] }), { near: level })
    const body = points(builders.plaster).filter(([, , z]) => z > 510.9)
    assert.deepEqual([Math.min(...body.map(([, y]) => y)), Math.max(...body.map(([, y]) => y))], [3, 7.5])
    const glass = points(builders.window).filter(([, , z]) => z > 510.15)
    // A front pane and two side panes on each floor.
    assert.equal(glass.length, 2 * 3 * 4)
    assert.ok(glass.some(([, y]) => y < 5) && glass.some(([, y]) => y > 5.5))
  })
})

test('a tower stands above the eave and its roof becomes narrower', () => {
  both((level) => {
    const { builders } = build(south({ tower: { x: 6, w: 3, d: 3, h: 2.5, roof: 3, top: 0.5 } }), { near: level })
    const width = (y) => {
      const xs = points(builders.roof).filter((p) => Math.abs(p[1] - y) < 0.01 && Math.abs(p[0] - 506) < 2).map(([x]) => x)
      return Math.max(...xs) - Math.min(...xs)
    }
    assert.ok(width(10.5) > 3 && Math.abs(width(13.5) - 1.5) < 0.1, `${width(10.5)} and ${width(13.5)} m`)
  })
})

test('a tower can start below the eave behind the wall', () => {
  const { builders } = build(south({ tower: { x: 6, y: 5, back: 0.5, w: 3, d: 3, h: 5, roof: 3 } }))
  const body = points(builders.plaster).filter(([x, y, z]) => Math.abs(x - 504.5) < 0.01 && y === 5 && z > 506)
  assert.ok(body.length > 0 && body.every(([, , z]) => z <= 509.51))
})

test('a turret is round, hangs between its heights and has a cone on top', () => {
  both((level) => {
    const { builders } = build(south({ turret: { x: 6, back: 1, w: 4, y: 3, h: 6, roof: 4, console: 1, floors: 2 } }), { near: level })
    const from = ([x, , z]) => Math.hypot(x - 506, z - 509)
    const body = points(builders.plaster).filter((p) => p[1] > 2.99 && p[1] < 9.01 && Math.abs(from(p) - 2) < 0.02)
    // More than a square has, and the front reaches in front of the wall.
    assert.ok(new Set(body.map(([x]) => x.toFixed(2))).size > 6)
    assert.ok(body.some(([, , z]) => z > 510.9))
    assert.ok(points(builders.roof).some((p) => Math.abs(p[1] - 13) < 0.01 && from(p) < 0.01))
    // The console is narrower at its foot.
    assert.ok(points(builders.plaster).some((p) => Math.abs(p[1] - 2) < 0.01 && from(p) < 1.8))
    const glass = points(builders.window).filter((p) => p[2] > 510.05)
    assert.ok(glass.some(([, y]) => y < 6) && glass.some(([, y]) => y > 6))
  })
})

test('a canopy and the columns of a balcony stand in front of the wall', () => {
  both((level) => {
    const { builders } = build(south({ canopies: [{ x: 3, y: 3, w: 3, d: 2, rise: 0.8, posts: true, colour: '#803020' }], balconies: [{ x: 9, y: 4, w: 4, d: 1.5, columns: [8, 10] }] }), { near: level })
    assert.ok(points(builders.roof).some(([x, y, z]) => Math.abs(x - 503) < 0.01 && Math.abs(y - 3.8) < 0.01 && z > 511.9))
    const post = points(builders.metal).filter(([, y, z]) => y < 2 && z > 511)
    assert.ok(post.some(([x]) => x < 503) && post.some(([x]) => x > 503))
    for (const x of [508, 510]) assert.ok(points(builders.plaster).some((p) => Math.abs(p[0] - x) < 0.35 && p[1] < 0.5 && p[2] > 511), `column at ${x}`)
  })
})

test('a parapet closes the front of a balcony near and far', () => {
  both((level) => {
    const { builders } = build(south({ balconies: [{ x: 6, y: 4, w: 4, d: 1.5, parapet: '#9fc4bb' }] }), { near: level })
    const front = points(builders.paint).filter(([, y, z]) => y > 4.9 && z > 511.4)
    assert.deepEqual([Math.min(...front.map(([x]) => x)), Math.max(...front.map(([x]) => x))], [504, 508])
  })
})

test('an empty house has no light in any window', () => {
  const windows = [{ x: { from: 1, to: 11, count: 6 }, y: 1, w: 1, h: 2 }, { x: { from: 1, to: 11, count: 6 }, y: 5, w: 1, h: 2 }]
  const lights = (front) => build(front).builders.window.win.filter((_, i) => i % 4 === 3)
  assert.ok(lights(south({ windows })).some((v) => v > 0.1))
  const dark = lights({ empty: true, ...south({ windows }) })
  assert.ok(dark.length > 0)
  assert.deepEqual(dark.filter((v) => v > 0.02), [])
})

test('a painting covers the wall between its openings', () => {
  both((level) => {
    const plain = { windows: [{ x: [6], y: 2, w: 1, h: 2 }] }
    const [without, painted] = [plain, { ...plain, mural: { x: 6, y: 0.5, w: 10, h: 6 } }].map((wall) => build(south(wall), { near: level }))
    const added = points(painted.builders.plaster).length - points(without.builders.plaster).length
    assert.ok(added > 100, `${added} points`)
    assert.deepEqual(panes(painted), panes(without))
  })
})

test('a curved gable has a round upper edge', () => {
  const { builders } = build(south({ gable: { x: 6, w: 6, rise: 2, curved: true } }))
  const top = points(builders.snow).filter(([x, y]) => y > 8.5 && x > 502 && x < 510)
  // A straight gable would be 9 m high in the middle between its end and its top.
  assert.ok(top.some(([x, y]) => Math.abs(x - 504) < 0.5 && y > 9.5))
})

test('a floodlight lights the ground near and far', () => {
  for (const near of [true, false]) {
    const [lit, dark] = [[{ x: 5, y: 5 }], []].map((floodlights) => build(south({ floodlights }), { near }))
    assert.equal(lit.field.lights.length - dark.field.lights.length, 1)
    assert.ok(lit.builders.glow.index.length > dark.builders.glow.index.length)
  }
})

test('letters that shine have no text on the sheet, and a round sign keeps its size', () => {
  const signs = [{ text: 'PUB', x: 6, y: 3, w: 4, h: 0.5, colour: '#101010', glow: '#30ff50' }, { text: 'HOPP DISAIN', kind: 'round', x: 2, y: 3, w: 0.8, h: 0.8, colour: '#1f9d4d' }]
  const front = south({ signs })
  assert.deepEqual(textsOf([front]), [])
  const [glow, paint] = ['glow', 'paint'].map((name) => build(front).builders[name].position)
  const spread = (list, k) => { const v = list.filter((_, i) => i % 3 === k); return [Math.min(...v), Math.max(...v)] }
  assert.ok(glow.length > 0 && spread(glow, 0)[0] > 504 && spread(glow, 0)[1] < 508)
  assert.ok(near({ position: paint }, [501.6, 3.4, 510.05], 0.02), 'the left edge of the plate')
  assert.equal(build(front, { near: false }).builders.glow.position.length, 0)
})

test('a flag hangs above the pavement in front of the wall, with upright or level bands', () => {
  for (const flag of [{ colours: ['#169b62', '#ffffff', '#ff883e'], upright: true }, { colours: ['#2a6fc0', '#16171a', '#eef0f2'] }, { colours: ['#ffffff'], text: 'W&R|WILLY' }]) {
    const { position, color } = build(south({ flags: [{ x: 4, y: 3.5, ...flag }] })).builders.fabric
    const [z, y] = [2, 1].map((k) => position.filter((_, i) => i % 3 === k))
    assert.ok(Math.min(...z) > 510.3 && Math.max(...z) < 512.5, `${Math.min(...z)} to ${Math.max(...z)}`)
    assert.ok(Math.min(...y) > 2.4)
    if (!flag.text) assert.equal(new Set(Array.from({ length: color.length / 3 }, (_, i) => color.slice(i * 3, i * 3 + 3).join())).size, 3)
  }
})

test('an open shop door has a sheet with its hours at the height of the eyes, one line below the other', () => {
  const door = { x: 6, y: 0.2, w: 1.6, h: 2.6, kind: 'glass', behind: 'books' }
  const hours = ['E–R 10–18', 'L 10–16']
  const shopDoor = (more) => build(south({ doors: [{ ...door, ...more }] }))
  const [plain, printed] = [shopDoor({}), shopDoor({ hours })]
  // A line of text is one quad that reads the text sheet. "AVATUD" is on both doors. The house number is beside them.
  const lines = ({ paint: { position, uv } }) => Array.from({ length: uv.length / 8 }, (_, i) => i).filter((i) => uv[i * 8 + 1] > TEXT_V - 1).map((i) => position.slice(i * 12, i * 12 + 12)).filter(([x]) => Math.abs(x - 506) < 0.8)
  assert.equal(lines(plain).length, 1)
  const [, first, second] = lines(printed)
  assert.equal(lines(printed).length, 3)
  const [top, low] = [first, second].map((p) => p.filter((_, k) => k % 3 === 1))
  assert.ok(Math.max(...low) <= Math.min(...top) + 1e-6 && Math.max(...top) < 1.75 && Math.min(...low) > 1.2, `${top} ${low}`)
  const xs = [first, second].flatMap((p) => p.filter((_, k) => k % 3 === 0))
  assert.ok(Math.min(...xs) > 505.2 && Math.max(...xs) < 505.9, `${xs}`)
  // The door of an empty room has none.
  assert.equal(lines(shopDoor({ hours, behind: 'empty' })).length, 0)
})
