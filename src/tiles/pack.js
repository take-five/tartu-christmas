import { DataUtils } from 'three'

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

/** Half floats, because lamps are brighter than 1. The fourth number is empty, as graphics cards want 4 bytes or a multiple of it. */
function packColours(color) {
  const out = new Uint16Array((color.length / 3) * 4)
  // A wall has the same colour at many corners.
  let [last, half] = [NaN, 0]
  for (let i = 0; i < color.length; i++) {
    if (color[i] !== last) [last, half] = [color[i], DataUtils.toHalfFloat(color[i])]
    out[Math.floor(i / 3) * 4 + (i % 3)] = half
  }
  return out
}

/** The arrays of the mesh `name` of a tile in smaller number types, for Upload.js. The other arrays stay as they are. */
export function packed(name, { normal, color, index, ...arrays }) {
  const out = { ...arrays }
  if (WITHOUT_UV.has(name)) delete out.uv
  if (normal) out.normal = packNormals(normal)
  if (color) out.color = packColours(color)
  if (index) out.index = arrays.position.length / 3 <= SMALL ? new Uint16Array(index) : index
  return out
}
