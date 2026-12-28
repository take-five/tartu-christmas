import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { readLevels } from '../../../src/globe/felt/figures/load.js'
import { shapeOf, waysOf } from '../../../src/globe/path/Fish.js'
import { KINDS } from '../../../src/globe/path/fishKinds.js'

const file = gunzipSync(await readFile(new URL('../../../public/globe/figures/fish.bin.gz', import.meta.url)))
const [model] = readLevels(file.buffer.slice(file.byteOffset, file.byteOffset + file.length))
const river = { level: 0, bed: (x) => (Math.abs(x) < 30 ? -4 : 1) }

test('all fish together have at most 60,000 triangles', () => {
  const ways = waysOf(river, [0, 0])
  const total = Object.keys(KINDS).reduce((sum, kind) => sum + (shapeOf(model, kind).index.count / 3) * ways[kind].length, 0)
  assert.ok(total > 10000 && total <= 60000, `${total}`)
})

test('each kind is one fish around its middle, about 1 m long, with the highest triangles first and the glow last', () => {
  for (const kind of Object.keys(KINDS)) {
    const { index, attributes: { position, ink } } = shapeOf(model, kind)
    const bodies = Array.from({ length: position.count }, (_, i) => i).filter((i) => ink.getW(i) === 0)
    const long = bodies.map((i) => position.getZ(i))
    assert.ok(Math.min(...long) > -0.85 && Math.max(...long) < 0.85 && Math.max(...long) - Math.min(...long) > 0.9, kind)
    const high = Array.from({ length: index.count / 3 - 2 }, (_, k) => [0, 1, 2].reduce((sum, j) => sum + position.getY(index.getX(k * 3 + j)), 0))
    assert.ok(high.every((y, k) => k === 0 || y <= high[k - 1] + 1e-5), kind)
    for (let k = index.count - 6; k < index.count; k++) assert.equal(ink.getW(index.getX(k)), 1)
  }
})

test('the fish swim where the water is deep and stay below the ice', () => {
  const ways = waysOf(river, [0, 0])
  for (const [kind, { count }] of Object.entries(KINDS)) {
    assert.equal(ways[kind].length, count, kind)
    const high = Math.max(...Array.from(shapeOf(model, kind).attributes.position.array).filter((_, i) => i % 3 === 1))
    for (const { home: [x, deep, z], swim: [a, b, turn], size } of ways[kind]) {
      assert.ok(deep - 0.12 > high * size * 0.8, `${kind}: ${deep} m deep, ${high * size} m high`)
      for (let k = 0; k < 6.28; k += 0.1) assert.ok(river.bed(x + Math.cos(k) * a * Math.cos(turn) - Math.sin(k) * b * Math.sin(turn), z) < -1, kind)
    }
  }
})
