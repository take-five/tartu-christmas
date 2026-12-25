import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding } from '../src/city/building.js'
import { SHEET, TEXT_V, packNames } from '../src/city/facade/labels.js'
import { signText, signTexts } from '../src/city/signs/names.js'
import { placeSigns } from '../src/city/signs/placeSigns.js'
import { Lookup, boxOf } from '../src/geo/Lookup.js'
import { inside } from '../src/geo/polygon.js'
import { baseOf, createContext } from '../src/tiles/buildTile.js'
import { loadCity } from './centre.js'
import { lettersIn } from './letters.js'
import { index, loadTown } from './town/town.js'

const city = loadCity()
const { ground } = city.terrain

const quads = ({ position }) => Array.from({ length: position.length / 12 }, (_, i) => position.slice(i * 12, i * 12 + 12))
/** Corners of each triangle. Round windows have more than four corners in one polygon. */
const triangles = ({ position, index }) => Array.from({ length: index.length / 3 }, (_, i) => index.slice(i * 3, i * 3 + 3).flatMap((k) => position.slice(k * 3, k * 3 + 3)))
const range = (values) => [Math.min(...values), Math.max(...values)]
const heights = (points) => range(points.filter((_, i) => i % 3 === 1))

/** The street signs in the paint mesh, read back from the text sheet: { text, quad, normal }. */
function signsIn({ paint }) {
  return quads(paint).flatMap((quad, i) => {
    const uv = paint.uv.slice(i * 8, i * 8 + 8)
    const [u, v] = [Math.min(...[0, 2, 4, 6].map((k) => uv[k])), Math.max(...[1, 3, 5, 7].map((k) => uv[k]))]
    if (v < TEXT_V) return []
    const [x, y] = [Math.round(u * SHEET.width), Math.round((TEXT_V + 1 - v) * SHEET.height)]
    const text = [...city.labels.streets].find(([, c]) => c.x === x && c.y === y)?.[0]
    return text ? [{ text, quad, normal: paint.normal.slice(i * 12, i * 12 + 3) }] : []
  })
}

function build(house, near = true) {
  const base = baseOf(house, ground)
  const ctx = createContext()
  addBuilding(ctx, house, { ...city.around(house.ring), near, signs: near ? city.signsOf(house) : [], ground: (x, z) => ground(x, z) - base })
  return { ...ctx, base }
}
const withSigns = city.buildings.filter((b) => city.signsOf(b).length)
const built = withSigns.map((house) => {
  const ctx = build(house)
  return { house, ctx, signs: signsIn(ctx.builders) }
})

test('the text of a sign has initials for given names and no word for street', () => {
  const names = { 'Juhan Liivi': 'J.Liivi', 'J. Kuperjanovi': 'J.Kuperjanovi', 'Karl Ernst von Baeri': 'K.E. von Baeri', Ülikooli: 'Ülikooli', 'Narva mnt': 'Narva mnt', 'Raekoja plats': 'Raekoja plats' }
  for (const [name, text] of Object.entries(names)) assert.equal(signText(name), text)
})

test('a short text fills the room at the end of an earlier row', () => {
  const [long, wide, short] = ['M'.repeat(40), 'M'.repeat(30), 'Uus']
  const { signs } = packNames([], [long, wide, short])
  assert.notEqual(signs.get(long).y, signs.get(wide).y)
  assert.equal(signs.get(short).y, signs.get(long).y)
  assert.equal(signs.get(short).x, signs.get(long).w)
})

test('each street name has its own place on the text sheet', () => {
  const cells = [...city.labels.streets.values()]
  assert.equal(cells.length, signTexts(city.roads).length)
  cells.forEach((a, i) => {
    assert.ok(a.x >= 0 && a.x + a.w <= SHEET.width && a.y + SHEET.row <= SHEET.height)
    assert.ok(cells.every((b, k) => k === i || a.y !== b.y || a.x + a.w <= b.x || b.x + b.w <= a.x))
  })
  assert.throws(() => packNames(Array.from({ length: 200 }, (_, i) => `Pikk tänavanimi ${i}`)), /no room/)
})

// A house in the corner between two streets, with a shed beside it.
const corner = { id: 1, kind: 'yes', height: 9, levels: 2, ring: [[0, 0], [14, 0], [14, 10], [0, 10]] }
const shed = { id: 2, kind: 'shed', height: 5, ring: [[-9, 0], [-3, 0], [-3, 10], [-9, 10]] }
const roads = [{ kind: 'residential', name: 'Lai', line: [[-60, 16], [80, 16]] }, { kind: 'residential', name: 'Munga', line: [[20, -60], [20, 80]] }]
function town(buildings, lamps = []) {
  const lookup = new Lookup(buildings)
  return { buildings, roads, lamps, around: (ring) => ({ roads, buildings: lookup.near(boxOf(ring, 26)) }) }
}

test('a corner house has the names of both streets, each on the wall that faces that street', () => {
  const signs = placeSigns(town([corner])).get(1)
  assert.deepEqual(signs.map(({ wall, text }) => [wall, text]).sort(), [[1, 'Munga'], [2, 'Lai']])
})

test('a wall end behind a lamp post has no sign', () => {
  const lamps = [{ x: 12.8, z: 11.5 }]
  const signs = placeSigns(town([corner], lamps)).get(1)
  assert.ok(signs.every(({ wall, at }) => wall !== 2 || Math.hypot(at[0] - 12.8, at[1] - 11.5) > 2.5))
  assert.ok(signs.some((s) => s.text === 'Lai'))
})

test('a shed has no sign, and a wall behind another house has none', () => {
  assert.equal(placeSigns(town([shed])).size, 0)
  const front = { ...corner, id: 3, ring: [[-5, 11], [18, 11], [18, 14], [-5, 14]] }
  const texts = (placeSigns(town([corner, front])).get(1) ?? []).map((s) => s.text)
  assert.ok(!texts.includes('Lai'))
})

test('no street name, house number or word of a shop is mirrored', () => {
  const mirrored = built.filter(({ ctx }) => lettersIn(ctx.builders.paint).some((l) => !l.readable)).map(({ house }) => `${house.street} ${house.number}`)
  assert.deepEqual(mirrored, [])
})

test('almost every chosen wall has room for its sign', () => {
  const lost = built.flatMap(({ house, signs }) => {
    const [wanted, found] = [city.signsOf(house).map((s) => s.text).sort(), signs.map((s) => s.text).sort()]
    return wanted.join() === found.join() ? [] : [`${house.street} ${house.number}: ${wanted} / ${found}`]
  })
  assert.ok(lost.length <= 5, lost.join('\n'))
})

test('every street with houses beside it has a sign', () => {
  const found = new Set(built.flatMap(({ signs }) => signs.map((s) => s.text)))
  // The landmarks at Kaluri 2 and Riia 4 have plates of their own. Beside these streets the map has only sheds, landmarks, or houses that stand low or far away.
  assert.deepEqual(signTexts(city.roads).filter((t) => !found.has(t)), ['J.W.F.Hezeli', 'K.A.Hermanni', 'Kaluri', 'Riia', 'Sauna', 'Taara pst', 'Turu', 'Väike-Turu'])
})

test('no sign covers a window or a door, and each hangs at a height that people can read', () => {
  for (const { house, ctx, signs } of built) {
    const openings = [...triangles(ctx.builders.window), ...triangles(ctx.builders.wood)]
    for (const { text, quad, normal: [nx, , nz] } of signs) {
      const along = (q) => range(Array.from({ length: q.length / 3 }, (_, i) => q[i * 3] * nz - q[i * 3 + 2] * nx))
      const depth = (q) => q[0] * nx + q[2] * nz
      const [s, y] = [along(quad), heights(quad)]
      const hit = openings.some((o) => {
        const [os, oy] = [along(o), heights(o)]
        return Math.abs(depth(o) - depth(quad)) < 0.4 && os[0] < s[1] && s[0] < os[1] && oy[0] < y[1] && y[0] < oy[1]
      })
      assert.ok(!hit, `${text} on ${house.street} ${house.number}`)
      const height = y[0] + ctx.base - ground(quad[0] + nx * 0.4, quad[2] + nz * 0.4)
      assert.ok(height > 1.9 && height < 5.9, `${text} on ${house.street} ${house.number}: ${height.toFixed(1)} m`)
    }
  }
})

test('no sign is behind the plinth or the masonry below it', () => {
  for (const { house, ctx, signs } of built) {
    for (const { text, quad, normal: [nx, , nz] } of signs) {
      const middle = [0, 1, 2].map((k) => (quad[k] + quad[k + 6]) / 2)
      const covered = triangles(ctx.builders.plaster).some((t) => {
        const corners = [0, 3, 6].map((k) => [(t[k] - middle[0]) * nz - (t[k + 2] - middle[2]) * nx, t[k + 1] - middle[1]])
        const front = (t[0] - middle[0]) * nx + (t[2] - middle[2]) * nz
        const flat = [3, 6].every((k) => Math.abs((t[k] - t[0]) * nx + (t[k + 2] - t[2]) * nz) < 0.01)
        return flat && front > 0 && front < 0.3 && inside(corners, 0, 0)
      })
      assert.ok(!covered, `${text} on ${house.street} ${house.number}`)
    }
  }
})

test('a far house has no signs, and signs change nothing else of a house', () => {
  for (const { house, ctx } of built.slice(0, 20)) {
    assert.deepEqual(signsIn(build(house, false).builders), [])
    const base = baseOf(house, ground)
    const plain = createContext()
    addBuilding(plain, house, { ...city.around(house.ring), near: true, ground: (x, z) => ground(x, z) - base })
    for (const name of ['window', 'wood', 'plaster', 'snow']) assert.deepEqual(ctx.builders[name].position, plain.builders[name].position)
    assert.deepEqual(ctx.field.lights, plain.field.lights)
  }
})

test('the loaded part of the town does not change the signs of the centre', () => {
  const whole = loadTown(...index.chunks.filter(([cx, cz]) => Math.abs(cx) < 2 && Math.abs(cz) < 2))
  for (const house of withSigns) assert.deepEqual(whole.signsOf(house), city.signsOf(house))
})
