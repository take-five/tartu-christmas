import * as THREE from 'three'
import { MeshBuilder, rgb } from '../geo/MeshBuilder.js'

/** Old houses have thick walls, so there is a deep board between the glass and the room. In metres. */
export const DEPTH = 0.46
/** The board is this much above the lower edge of the glass, behind the frame. */
export const BOARD = 0.07
/** The glass of the house is this far behind the lower edge of the frame, and the boards begin behind it. */
const GAP = 0.012

const [WHITE, SHADE, WAX, WICK, BRASS] = ['#cfc8ba', '#b9b09f', '#d9cbb0', '#17120e', '#8a6428'].map(rgb)

/** Three plain candles on small brass plates: { at: [x, height] }. The heights are those of the wax. */
function addCandle(builder, x, height, z) {
  const put = (geometry, y, colour) => builder.add(geometry, new THREE.Matrix4().makeTranslation(x, BOARD + y, z), colour)
  const plate = [[0, 0], [0.034, 0], [0.04, 0.008], [0.037, 0.009], [0.03, 0.004], [0.014, 0.004], [0.0145, 0.02], [0.0122, 0.02]].map((p) => new THREE.Vector2(...p))
  put(new THREE.LatheGeometry(plate, 20), 0.001, BRASS)
  // The edge of the wax is a little higher than the pool around the wick.
  const wax = [[0.0115, 0.005], [0.011, height - 0.004], [0.0098, height], [0.0075, height - 0.002], [0.0045, height - 0.005], [0, height - 0.0055]].map((p) => new THREE.Vector2(...p))
  put(new THREE.LatheGeometry(wax, 14), 0, WAX)
  put(new THREE.CylinderGeometry(0.0009, 0.0011, 0.012, 5), height, WICK)
}

/** The boards around the opening and the candles, in the directions of the window: x to the right, y up from the glass edge, z out. */
export function nicheMesh({ size: [w, h], candles }, material) {
  const builder = new MeshBuilder()
  const [l, r, back] = [-w / 2, w / 2, -DEPTH]
  builder.poly([[l, BOARD, -GAP], [r, BOARD, -GAP], [r, BOARD, back], [l, BOARD, back]], [0, 1, 0], WHITE)
  builder.poly([[l, BOARD, back], [r, BOARD, back], [r, BOARD - 0.04, back], [l, BOARD - 0.04, back]], [0, 0, 1], WHITE)
  builder.poly([[l, h, -GAP], [r, h, -GAP], [r, h, back], [l, h, back]], [0, -1, 0], SHADE)
  for (const [x, n] of [[l, 1], [r, -1]]) builder.poly([[x, 0, -GAP], [x, h, -GAP], [x, h, back], [x, 0, back]], [n, 0, 0], SHADE)
  for (const [x, height] of candles) addCandle(builder, x, height, candleZ(x))
  return builder.mesh(material, { cast: false, receive: false })
}

/** The candles stand a little nearer to the glass than the cat, so that they light its face. */
export const candleZ = (x) => -0.13 - 0.05 * Math.abs(Math.sin(x * 40))

/** The view into the room, drawn with the material of all windows. */
export function roomMesh({ size: [w, h], room }, material) {
  const geometry = new THREE.PlaneGeometry(w, h).translate(0, h / 2, -DEPTH)
  geometry.setAttribute('win', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [w, h, room, 0.9]), 4))
  return new THREE.Mesh(geometry, material)
}
