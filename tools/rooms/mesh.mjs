import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { MeshBuilder } from '../../src/geo/MeshBuilder.js'
import { readModels } from '../../src/rooms/models.js'
import { drawPanes, drawShell } from '../../src/rooms/shell.js'

export async function loadModels() {
  const bytes = gunzipSync(await readFile(new URL('../../public/rooms/models.glb.gz', import.meta.url)))
  return readModels(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
}

/** The mesh of a room as Rooms.js draws it, with the floor at the height 0. The places of its models are in `placed`. */
export function meshOf(room, models) {
  const mesh = Object.assign(new MeshBuilder({ surfaces: true }), { models })
  drawShell(mesh, room, 0)
  drawPanes(mesh, new MeshBuilder(), room, 0)
  return mesh
}

const whole = (numbers) => Int32Array.from(numbers, (v) => Math.round(v * 500))
/** A short text that changes when a corner, a model or a lamp of the room moves. Its light is out of date then. */
export function markOf(room, { position }, kinds) {
  const hash = createHash('sha256').update(whole(position)).update(JSON.stringify(room.lamps))
  for (const { geometry, matrices } of kinds) for (const { elements } of matrices) hash.update(whole(elements)).update(whole(geometry.attributes.position.array))
  return hash.digest('hex').slice(0, 12)
}
