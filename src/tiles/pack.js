import { DataUtils } from 'three'
import { SIZE } from '../geo/MeshBuilder.js'

/** A buffer with 16-bit indices can name this many corners. The last number tells WebGL to start a new shape. */
const SMALL = 65535
/** The materials of these meshes do not read `uv`, see materials.js. */
const WITHOUT_UV = new Set(['snow', 'metal', 'fabric', 'glow', 'pane'])

/** Three signed numbers of 10 bits in 4 bytes. This turns a normal by less than 0.1 degrees. */
function packNormals(normal) {
  const out = new Uint32Array(normal.length / 3)
  const bits = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 511) & 1023
  for (let i = 0; i < out.length; i++) out[i] = (bits(normal[i * 3]) | (bits(normal[i * 3 + 1]) << 10) | (bits(normal[i * 3 + 2]) << 20)) >>> 0
  return out
}

/**
 * Half floats, because lamps are brighter than 1. Graphics cards want 4 bytes or a multiple of it, so there is place for a fourth
 * number. It is how wet the wall is, the second number of `surf`.
 */
function packColours(color, surf) {
  const out = new Uint16Array((color.length / 3) * 4)
  // A wall has the same colour at many corners.
  let [last, half] = [NaN, 0]
  for (let i = 0; i < color.length; i++) {
    if (color[i] !== last) [last, half] = [color[i], DataUtils.toHalfFloat(color[i])]
    out[Math.floor(i / 3) * 4 + (i % 3)] = half
  }
  if (surf) for (let i = 0; i * 2 < surf.length; i++) out[i * 4 + 3] = DataUtils.toHalfFloat(surf[i * 2 + 1])
  return out
}

/** Numbers for each corner in a packed mesh, for the arrays that have the same type as before. */
export const PACKED_SIZE = { ...SIZE, surf: 1 }

/** The arrays of the mesh `name` of a tile in smaller number types, for Upload.js. The other arrays stay as they are. */
export function packed(name, { normal, color, surf, index, ...arrays }) {
  const out = { ...arrays }
  if (WITHOUT_UV.has(name)) delete out.uv
  if (normal) out.normal = packNormals(normal)
  if (color) out.color = packColours(color, surf)
  if (surf) out.surf = surf.filter((_, i) => i % 2 === 0)
  if (index) out.index = arrays.position.length / 3 <= SMALL ? new Uint16Array(index) : index
  return out
}
