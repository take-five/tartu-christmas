// node tools/rooms/export.mjs <work folder> [room]
// Writes the mesh of a room for bake.py, with the place of each corner on the light texture. x is along the front wall, y into the house, z up.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { BRIGHTEST, KIND } from '../../src/rooms/baked.js'
import { rgb } from '../../src/geo/MeshBuilder.js'
import { kindsOf } from '../../src/rooms/models.js'
import { LAMP, lampHeight } from '../../src/rooms/lamps.js'
import { ROOMS } from '../../src/rooms/list.js'
import { flatten, layOut, partsOf } from './charts.mjs'
import { loadModels, markOf, meshOf } from './mesh.mjs'

const [work, name = 'cruffin'] = process.argv.slice(2)
const SIDE = 1024
/** The inner side of a shade has a colour above 1, and it still keeps the light in. */
const SHADE = 1.5
/** Lamps that are long strips give light themselves. Bulbs and paper shades do not, because bake.py puts a lamp in their place. */
const STRIP = 0.5
/** Models of cloth that light shines through. */
const THIN = new Set(['paper', 'cream'])

const room = ROOMS.find((r) => r.name === name)
const mesh = meshOf(room, await loadModels())
const kinds = kindsOf(mesh)

const own = mesh.position.length / 3
const mark = markOf(room, mesh, kinds)
// The corners of all pieces come after those of the mesh, in the order of their light in the file.
for (const { geometry, matrices } of kinds) for (const matrix of matrices) {
  mesh.add(geometry, matrix, [0, 0, 0])
  geometry.attributes.color.array.forEach((v, i, { length }) => { mesh.color[mesh.color.length - length + i] = v })
}
const count = mesh.position.length / 3
const { frame } = room
const turn = (x, z) => [x * frame.right[0] + z * frame.right[1], x * frame.into[0] + z * frame.into[1]]
const position = new Float32Array(count * 3)
const normal = new Float32Array(count * 3)
for (let i = 0; i < count; i++) {
  const [x, y, z] = mesh.position.slice(i * 3, i * 3 + 3)
  position.set([...frame.local(x, z), y], i * 3)
  const [nx, ny, nz] = mesh.normal.slice(i * 3, i * 3 + 3)
  normal.set([...turn(nx, nz), ny], i * 3)
}

const flats = []
/** 0 for a thing, 1 for a strip of light, 2 for a thing that only looks like light. The page lights 1 and 2 as before. */
const glow = new Uint8Array(count)
for (const corners of partsOf(count, mesh.index)) {
  if (corners[0] >= own) continue
  const [first] = corners
  const colour = mesh.color.slice(first * 3, first * 3 + 3)
  const flat = flatten(corners, mesh, mesh.surf[first * 2] > 0)
  const brightest = Math.max(...colour)
  if (brightest > 1) {
    const size = flat ? Math.max(...flat.flat()) : 0
    const kind = size > STRIP ? 1 : brightest === SHADE ? 0 : 2
    for (const i of corners) glow[i] = kind
  } else if (flat) flats.push({ corners, flat })
}
// Light shines through the cloth of a lamp, and bake.py puts the lamp inside.
for (const { name: model, start, geometry, matrices } of kinds) if (THIN.has(model)) glow.fill(2, own + start, own + start + matrices.length * geometry.attributes.position.count)
const { density, uvs } = layOut(flats.map(({ flat }) => flat), SIDE)
const uv = new Float32Array(count * 2).fill(-1)
flats.forEach(({ corners }, k) => corners.forEach((i, j) => uv.set(uvs[k][j], i * 2)))

await mkdir(work, { recursive: true })
const write = (file, data) => writeFile(join(work, file), data)
await write('position.bin', position)
await write('normal.bin', normal)
await write('colour.bin', new Float32Array(mesh.color))
await write('uv.bin', uv)
await write('glow.bin', glow)
await write('index.bin', new Uint32Array(mesh.index))
const lamps = room.lamps.map((lamp) => {
  const { at, power, colour, shade } = { ...LAMP, ...lamp }
  return { at: [...at, lampHeight(room, lamp)], power, colour: rgb(colour), shade }
})
const plan = [Math.min, Math.max].map((most) => [0, 1].map((k) => most(...room.plan.map((p) => p[k]))))
await write('room.json', JSON.stringify({ name, own, mark, plan, side: SIDE, brightest: BRIGHTEST, kind: KIND, lamps }))
console.log(`${name}: ${own} corners in the mesh and ${count - own} in ${kinds.length} kinds of pieces, ${flats.length} parts on the texture, ${density.toFixed(0)} texels for each metre`)
