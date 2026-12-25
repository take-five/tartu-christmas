import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { placed } from './models.js'
import { lathe, leg, put } from './shapes.js'

/** What a lamp has when the room does not say it. The reach is in metres. */
export const LAMP = { power: 7, reach: 9, colour: '#ffc988' }
/** Lamps with these shades shine down. */
export const DOWNWARD = new Set(['spot', 'cone', 'disc', 'cup'])
/** Colours above 1 are light, as in the tiles far away. */
const BULB = [5, 3.8, 2.4]
const INSIDE = [1.5, 1.2, 0.75]
const [PAPER, FOLD] = [[1.62, 1.22, 0.8], [1.44, 1.1, 0.7]]
/** The lower side of a white disc is a large and soft lamp. */
const GLOW = [2.5, 2.1, 1.6]
const CORD = rgb('#1c1a18')
const BRASS = rgb('#b08a45')
const RIBS = 32

/** Metres above the floor. */
export const lampHeight = (room, { y }) => y ?? Math.min(2.2, room.height - 0.45)

/** `shade` is 'paper', 'cone', 'cup', 'spot', 'disc', 'sconce' or nothing. A disc and a sconce have an arm to the wall behind them. The cord goes up to the height `top`. */
export function drawLamp(builder, f, y, shade, top) {
  const at = (geometry, height, colour) => put(builder, f, geometry, [0, height, 0], colour)
  if (shade === 'spot') {
    // It hangs on the rail of a `track`.
    at(new THREE.CylinderGeometry(0.035, 0.035, 0.17, 12), y + 0.09, CORD)
    return at(new THREE.CylinderGeometry(0.028, 0.028, 0.004, 12), y, BULB)
  }
  if (shade === 'disc') {
    if (!placed(builder, f, 'disc', [0, y, 0])) {
      at(new THREE.CylinderGeometry(0.03, 0.23, 0.03, 24), y + 0.017, rgb('#e6e3dc'))
      leg(builder, f, [0, y + 0.03, 0], [0, y + 0.26, -0.1], 0.009, CORD)
      leg(builder, f, [0, y + 0.26, -0.1], [0, y + 0.2, -0.45], 0.009, CORD)
    }
    return at(new THREE.CylinderGeometry(0.195, 0.195, 0.004, 32), y, GLOW)
  }
  if (shade === 'sconce') {
    if (!placed(builder, f, 'sconce', [0, y, 0])) for (const s of [-0.15, 0.15]) lathe(builder, f, [[0.02, -0.075], [0.066, -0.035], [0.082, 0.05], [0, 0]], [s, y, 0], CORD, 20)
    for (const s of [-0.15, 0.15]) put(builder, f, new THREE.SphereGeometry(0.032, 10, 8), [s, y + 0.022, 0], BULB)
    return
  }
  builder.box(f, -0.004, 0.004, y + 0.1, top, -0.004, 0.004, CORD, { back: true })
  if (shade === 'paper') {
    // Cloth over ribs of wire, and each second strip is darker.
    if (!placed(builder, f, 'paper', [0, y + 0.05, 0])) for (let k = 0; k < RIBS; k++) at(new THREE.SphereGeometry(0.42, 1, 16, (k / RIBS) * Math.PI * 2, (Math.PI * 2) / RIBS).scale(1, 0.42, 1), y + 0.05, k % 2 ? PAPER : FOLD)
    return at(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 16), y - 0.12, BULB)
  }
  if (shade === 'cup') {
    if (!placed(builder, f, 'cupLamp', [0, y, 0])) lathe(builder, f, [[0.11, 0], [0.1, 0.09], [0.05, 0.16], [0.15, 0.17], [0.15, 0.18], [0.01, 0.19]], [0, y, 0], CORD, 24)
    return at(new THREE.SphereGeometry(0.035, 10, 8), y + 0.05, BULB)
  }
  const isCone = shade === 'cone'
  at(new THREE.SphereGeometry(isCone ? 0.04 : 0.06, 10, 8), y + 0.05, BULB)
  if (!isCone || placed(builder, f, 'cone', [0, y, 0])) return
  at(new THREE.CylinderGeometry(0.02, 0.15, 0.2, 20, 1, true), y + 0.14, BRASS)
  const inner = new THREE.CylinderGeometry(0.018, 0.146, 0.196, 20, 1, true)
  inner.index.array.reverse()
  at(inner, y + 0.14, INSIDE)
}
