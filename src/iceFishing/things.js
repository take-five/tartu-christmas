import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { KIND } from './iceMesh.js'
import { RISE, SEATS, SPARE, toMap } from './sheet.js'

/** The top of the cushion on a box, above the ice. The pose `fish` sits at this height. */
export const SEAT = 0.4
const BOXES = [{ body: '#5b6b4a', lid: '#43503a' }, { body: '#9a6a3c', lid: '#8a5a30' }, { body: '#2f5f8a', lid: '#d8dbe0' }]
const [STEEL, RED, WOOD, BLACK, CUSHION, GLOW] = ['#8d959c', '#a32a24', '#a9793f', '#2a2b2e', '#4a4038', '#ffb45e'].map(rgb)
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const rod = (r, long, x, y, z, sides = 8) => new THREE.CylinderGeometry(r, r, long, sides).translate(x, y, z)
const lathe = (rows, sides = 14) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), sides)

/** A fishing box with a lid, a cushion and a strap at the side. Its long side is across. */
const fishingBox = ({ body, lid }) => [
  [box(0.42, 0.29, 0.28, 0, 0.145, 0), rgb(body)],
  [box(0.44, 0.045, 0.3, 0, 0.3125, 0), rgb(lid)],
  [box(0.4, 0.065, 0.27, 0, 0.3675, 0), CUSHION],
  [box(0.05, 0.05, 0.012, 0, 0.27, 0.156), STEEL],
  [new THREE.TorusGeometry(0.12, 0.009, 5, 12, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI).translate(0.215, 0.27, 0), BLACK],
]

/** The screw of a hand drill: a blade that winds around the shaft. */
function screw(radius, from, to, turns) {
  const [position, index, steps] = [[], [], Math.round(turns * 14)]
  for (let i = 0; i <= steps; i++) {
    const [t, a] = [i / steps, (i / 14) * Math.PI * 2]
    const y = from + (to - from) * t
    for (const r of [0.012, radius]) position.push(Math.cos(a) * r, y, Math.sin(a) * r)
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2)
  }
  return new THREE.BufferGeometry().setIndex(index).setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
}

/** The drill stands with its tip in the ice. A crank in its shaft has two handles of wood. */
const drill = () => [
  [screw(0.068, -0.03, 0.5, 6), RED],
  [rod(0.013, 0.82, 0, 0.38, 0), RED],
  [box(0.16, 0.022, 0.022, 0.07, 0.79, 0), STEEL],
  [rod(0.011, 0.24, 0.145, 0.9, 0), STEEL],
  [rod(0.02, 0.13, 0.145, 0.91, 0), WOOD],
  [box(0.16, 0.022, 0.022, 0.07, 1.02, 0), STEEL],
  [rod(0.011, 0.1, 0, 1.07, 0), STEEL],
  [new THREE.SphereGeometry(0.036, 10, 7).scale(1, 0.7, 1).translate(0, 1.13, 0), WOOD],
]

const lantern = () => [
  [lathe([[0.001, 0], [0.075, 0], [0.078, 0.03], [0.05, 0.055], [0.046, 0.07]]), BLACK],
  [lathe([[0.044, 0.07], [0.056, 0.1], [0.054, 0.15], [0.036, 0.185]]), GLOW, KIND.glow],
  [lathe([[0.038, 0.185], [0.045, 0.19], [0.032, 0.225], [0.03, 0.245], [0.001, 0.25]]), BLACK],
  ...[-1, 1].map((side) => [rod(0.0045, 0.16, side * 0.064, 0.125, 0, 5), BLACK]),
  [new THREE.TorusGeometry(0.066, 0.0035, 4, 14, Math.PI).translate(0, 0.205, 0), STEEL],
]

const flask = () => [
  [lathe([[0.001, 0], [0.04, 0], [0.041, 0.015], [0.041, 0.2], [0.03, 0.225]]), STEEL],
  [lathe([[0.034, 0.215], [0.034, 0.28], [0.03, 0.287], [0.001, 0.288]]), BLACK],
]

const bucket = () => [
  [lathe([[0.001, 0.006], [0.105, 0.006], [0.135, 0.24], [0.142, 0.24], [0.142, 0.252], [0.128, 0.252], [0.1, 0.03], [0.001, 0.03]], 18), rgb('#c9ced2')],
  [new THREE.TorusGeometry(0.135, 0.003, 4, 16, Math.PI).rotateX(-1.25).translate(0, 0.235, 0), STEEL],
]

/** Beside the second fisher, where nobody steps. */
const [LANTERN, FLASK, BUCKET] = [toMap(25.6, 5.5), toMap(22.85, 4.45), toMap(32.2, 3.75)]
export const LIGHT = { at: LANTERN, height: 0.3 }

/** Places that the player walks around. */
export const obstacles = () => [
  ...SEATS.map(({ x, z, heading }) => ({ x: x + Math.sin(heading) * 0.15, z: z + Math.cos(heading) * 0.15, r: 0.42 })),
  ...[SPARE, LANTERN, BUCKET].map(([x, z]) => ({ x, z, r: 0.12 })),
]

/** Adds the things of the fishers to the pieces of the ice. The boxes sink into it by `lower`. */
export function addThings(pieces, lower = 0) {
  const put = (parts, [x, z], heading, tilt = 0, y = RISE) => {
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, heading, tilt * 0.6, 'YXZ')).setPosition(x, y, z)
    for (const [geometry, colour, kind = KIND.thing] of parts) pieces.shape(geometry, matrix, { colour, kind })
  }
  SEATS.forEach(({ x, z, heading }, i) => put(fishingBox(BOXES[i]), [x, z], heading, 0, RISE - lower))
  put(drill(), SPARE, 0.7, 0.05)
  put(lantern(), LANTERN, 0.4)
  put(flask(), FLASK, 0)
  put(bucket(), BUCKET, 1.1)
}
