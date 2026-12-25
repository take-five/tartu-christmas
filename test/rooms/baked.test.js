import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { MeshBuilder } from '../../src/geo/MeshBuilder.js'
import { drawFurniture } from '../../src/rooms/furniture.js'
import { ROOMS } from '../../src/rooms/list.js'
import { KIND, splitLight } from '../../src/rooms/baked.js'
import { cornersOf, kindsOf } from '../../src/rooms/models.js'
import { layOut, partsOf } from '../../tools/rooms/charts.mjs'
import { loadModels, markOf, meshOf } from '../../tools/rooms/mesh.mjs'

const file = (path) => readFile(new URL(`../../${path}`, import.meta.url))

test('triangles that share corners are one part', () => {
  assert.deepEqual(partsOf(7, [0, 1, 2, 4, 5, 6, 2, 1, 3]), [[0, 1, 2, 3], [4, 5, 6]])
})

test('the parts of a light texture do not share texels', () => {
  const side = 64
  const flats = [[3, 1], [0.5, 4], [1, 1], [0.02, 2], [2, 2]].map(([w, h]) => [[0, 0], [w, 0], [w, h], [0, h]])
  const boxes = layOut(flats, side).uvs.map((uvs) => [0, 1].map((k) => [Math.min, Math.max].map((most) => most(...uvs.map((p) => p[k])) * side)))
  for (const [i, a] of boxes.entries()) {
    assert.ok(a.flat().every((v) => v >= 1 && v <= side - 1), `${a}`)
    // Two texels lie between the outer lines, because the page mixes each texel with the next one.
    for (const b of boxes.slice(i + 1)) assert.ok([0, 1].some((k) => a[k][0] >= b[k][1] + 2 || b[k][0] >= a[k][1] + 2), `${a} ${b}`)
  }
})

test('the computed light belongs to the present form of its room', async () => {
  const marks = JSON.parse(await file('tools/rooms/marks.json'))
  const baked = ROOMS.filter((room) => room.isBaked)
  assert.ok(baked.length)
  const models = await loadModels()
  for (const room of baked) {
    const mesh = meshOf(room, models)
    const kinds = kindsOf(mesh)
    assert.equal(markOf(room, mesh, kinds), marks[room.name], `${room.name} has changed. tools/rooms/README.md tells how to compute its light again`)
    const bytes = gunzipSync(await file(`public/rooms/${room.name}.bin.gz`))
    const light = splitLight(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), mesh.position.length / 3)
    const found = new Set(light.mesh.filter((_, i) => i % 4 === 3))
    assert.deepEqual([...found].sort((a, b) => a - b), Object.values(KIND).map((kind) => Math.round(kind * 65535)))
    assert.equal(light.pieces.length, cornersOf(kinds) * 4)
  }
})

test('the models stand where the simple forms of the furniture stand, and have their size', async () => {
  const models = await loadModels()
  const room = ROOMS.find(({ name }) => name === 'cruffin')
  const box = ({ position }) => [0, 1, 2].map((k) => position.filter((_, i) => i % 3 === k)).map((v) => [Math.min(...v), Math.max(...v)])
  for (const piece of [{ kind: 'chair' }, { kind: 'stool' }, { kind: 'table' }, { kind: 'table', r: 0.55 }, { kind: 'oakStool' }, { kind: 'oakStool', low: true }, { kind: 'oakTable' }, { kind: 'shellChair' }, { kind: 'leatherChair' }, { kind: 'bentChair' }, { kind: 'mirrorCabinet' }, { kind: 'cord' }, { kind: 'cafeTable' }, { kind: 'coffee', y: 1 }].map((p) => ({ ...p, at: [12, 3], turn: 40 }))) {
    const [simple, holder, full] = [new MeshBuilder(), Object.assign(new MeshBuilder(), { models }), new MeshBuilder()]
    drawFurniture(simple, room, 2, [piece])
    drawFurniture(holder, room, 2, [piece])
    assert.equal(holder.index.length, 0)
    for (const { geometry, matrices } of kindsOf(holder)) full.add(geometry, matrices[0], [1, 1, 1])
    const [a, b] = [box(simple), box(full)]
    for (const k of [0, 1, 2]) for (const end of [0, 1]) assert.ok(Math.abs(a[k][end] - b[k][end]) < 0.06, `${piece.kind} ${a} ${b}`)
  }
})
