import { createHash } from 'node:crypto'
import { MeshBuilder } from '../../src/geo/MeshBuilder.js'
import { drawPanes, drawShell } from '../../src/rooms/shell.js'

/** The mesh of a room as Rooms.js draws it, with the floor at the height 0. */
export function meshOf(room) {
  const mesh = new MeshBuilder({ surfaces: true })
  drawShell(mesh, room, 0)
  drawPanes(mesh, new MeshBuilder(), room, 0)
  return mesh
}

/** A short text that changes when a corner or a lamp of the room moves. Its light is out of date then. */
export const markOf = (room, { position }) => createHash('sha256').update(Int32Array.from(position, (v) => Math.round(v * 500))).update(JSON.stringify(room.lamps)).digest('hex').slice(0, 12)
