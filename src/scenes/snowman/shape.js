import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { BASE, HEAD, HEIGHTS, MIDDLE } from './sizes.js'

/** The parts of the mesh that move by themselves. The last ones are the things on the snowman, see THINGS in plan.js. */
export const BONES = ['base', 'middle', 'head', 'lowerJoint', 'upperJoint', 'stones', 'carrot', 'buttons', 'scarf', 'twigs']
/** The share of dirt and grass in the snow of a ball. The large ball rolls the farthest. */
const DIRT = { base: 1, middle: 0.7, head: 0.35, lowerJoint: 0.5, upperJoint: 0.3 }
const [STONE, CARROT, WOOL, WOOL2, BARK] = ['#1d1c1c', '#c8601c', '#8c2430', '#c9b48a', '#3b2a1e'].map(rgb)
const SIZE = 24

/** Smooth random numbers from -1 to 1 in space. */
function createNoise(seed) {
  const random = rng(seed)
  const grid = Float32Array.from({ length: SIZE ** 3 }, () => random() * 2 - 1)
  const at = (x, y, z) => grid[(((x % SIZE) + SIZE) % SIZE) * SIZE * SIZE + (((y % SIZE) + SIZE) % SIZE) * SIZE + (((z % SIZE) + SIZE) % SIZE)]
  const ease = (t) => t * t * (3 - 2 * t)
  const mix = (a, b, t) => a + (b - a) * t
  return (x, y, z) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
    const [u, v, w] = [ease(x - i), ease(y - j), ease(z - k)]
    const row = (b, c) => mix(at(i, j + b, k + c), at(i + 1, j + b, k + c), u)
    return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w)
  }
}

/** Packed snow is uneven: it has flat places from the hands, lumps that stick out, and small holes. */
const uneven = (noise) => (x, y, z, k) => 0.075 * noise(x * 1.7 + k, y * 1.7, z * 1.7) + 0.05 * noise(x * 3.6, y * 3.6 + k, z * 3.6) + 0.028 * noise(x * 8, y * 8, z * 8 + k) + 0.02 * Math.max(0, noise(x * 15 + k, y * 15, z * 15)) ** 2

/** A ball with a radius of about 1 m around the origin. */
function ball(noise, k, detail) {
  // Each point is in six triangles, and the noise is the slowest part of the work.
  const { points, index } = welded(new THREE.IcosahedronGeometry(1, detail))
  const position = new THREE.Float32BufferAttribute(points.flat(), 3)
  const g = new THREE.BufferGeometry().setAttribute('position', position).setIndex(index)
  const rough = uneven(noise)
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    const r = 0.985 + rough(x, y, z, k)
    position.setXYZ(i, x * r, y * r, z * r)
  }
  return g
}

/** The ring of snow that somebody presses into the joint of two balls. */
function joint(noise, k, { y, radius, high }) {
  const [rows, columns] = [7, 40]
  const g = new THREE.PlaneGeometry(1, 1, columns, rows)
  const { position } = g.attributes
  const rough = uneven(noise)
  for (let i = 0; i < position.count; i++) {
    const [u, v] = [position.getX(i) + 0.5, position.getY(i)]
    // The last column is at the place of the first one.
    const a = (u % 1) * Math.PI * 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const thick = radius * (1 - 0.32 * (2 * v) ** 2) * (1 + 1.5 * rough(c * 1.4, v * 1.5, s * 1.4, k))
    position.setXYZ(i, -c * thick, y + v * high, s * thick)
  }
  return g
}

const lump = (radius, [x, y, z], noise, k) => {
  const g = new THREE.IcosahedronGeometry(radius, 1)
  const { position } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)]
    const r = 1 + 0.3 * noise(p[0] * 90 + k, p[1] * 90, p[2] * 90)
    position.setXYZ(i, p[0] * r + x, p[1] * r + y, p[2] * r + z)
  }
  return g
}

/** A place on the front of a ball: `aside` to its left, `up` from its middle, in metres. The snowman looks along +z. */
const onFront = ({ y, radius }, aside, up, out = 0) => [aside, y + up, Math.sqrt(radius ** 2 - aside ** 2 - up ** 2) + out]

function branch(points, radius) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 2, radius, 5)
}

/** An arm of the snowman: a twig with two side twigs. */
function twig(side) {
  const [x, y] = [MIDDLE.full, HEIGHTS.middle + 0.06]
  const at = (list) => list.map(([out, up, ahead]) => [side * (x + out), y + up, ahead])
  return [
    branch(at([[-0.08, -0.01, 0], [0.08, 0.05, 0.02], [0.2, 0.13, 0.03], [0.31, 0.24, 0.07]]), 0.0085),
    branch(at([[0.17, 0.11, 0.028], [0.27, 0.12, 0.06], [0.34, 0.15, 0.08]]), 0.0055),
    branch(at([[0.21, 0.14, 0.032], [0.23, 0.22, 0.02], [0.27, 0.3, 0.01]]), 0.005),
  ]
}

/** A knitted scarf around the neck with one end on the chest. Its two sides are the same colour, and it has light stripes. */
function scarf(noise) {
  const neck = HEIGHTS.head - HEAD.full + 0.045
  const [around, across] = [44, 5]
  const ring = new THREE.PlaneGeometry(1, 1, around, across * 2)
  const place = ring.attributes.position
  for (let i = 0; i < place.count; i++) {
    const [u, v] = [place.getX(i) + 0.5, (place.getY(i) + 0.5) * Math.PI * 2]
    const a = (u % 1) * Math.PI * 2
    const r = 0.158 + 0.012 * Math.sin(a * 3) + Math.cos(v) * 0.022
    place.setXYZ(i, Math.sin(a) * r, neck + Math.sin(v) * 0.036 + 0.012 * noise(Math.cos(a) * 3, 2, Math.sin(a) * 3) + 0.012 * Math.cos(a), -Math.cos(a) * r)
  }
  const chest = { y: HEIGHTS.middle, radius: MIDDLE.full }
  const end = new THREE.PlaneGeometry(1, 1, 4, 14)
  const hang = end.attributes.position
  for (let i = 0; i < hang.count; i++) {
    const t = 0.5 - hang.getY(i)
    const up = neck - 0.02 - t * 0.27 - chest.y
    const aside = 0.07 + 0.035 * t + hang.getX(i) * 0.075
    const inside = chest.radius ** 2 - aside ** 2 - up ** 2
    hang.setXYZ(i, aside, chest.y + up, Math.max(0.168, Math.sqrt(Math.max(0, inside)) + 0.03))
  }
  return [ring, end]
}

/**
 * The whole snowman in one geometry, which looks along +z. The three balls lie around the origin with a radius of 1 m, and everything else is at
 * its place in the finished snowman. `dirt` is -1 on things that are not snow. `pause` runs between the parts, because all of them at once would
 * take longer than one picture.
 */
export async function snowmanGeometry({ isPlain = false, pause = () => {} } = {}) {
  const noise = createNoise(91)
  const numbers = { position: [], normal: [], color: [], dirt: [], skinIndex: [], index: [] }
  const add = (bone, geometry, colour = [1, 1, 1]) => {
    const first = numbers.dirt.length
    const { points, normals, index } = welded(geometry)
    for (const [i, p] of points.entries()) {
      numbers.position.push(...p)
      numbers.normal.push(...normals[i])
      numbers.color.push(...(typeof colour === 'function' ? colour(p) : colour))
      numbers.dirt.push(DIRT[bone] ?? -1)
      numbers.skinIndex.push(BONES.indexOf(bone), 0, 0, 0)
    }
    for (const i of index) numbers.index.push(first + i)
  }
  const detail = isPlain ? 8 : 15
  add('base', ball(noise, 3, detail))
  await pause()
  add('middle', ball(noise, 11, detail))
  await pause()
  add('head', ball(noise, 17, isPlain ? 7 : 12))
  await pause()
  add('lowerJoint', joint(noise, 5, { y: 0.635, radius: 0.225, high: 0.17 }))
  add('upperJoint', joint(noise, 9, { y: 1.082, radius: 0.142, high: 0.11 }))
  const face = { y: HEIGHTS.head, radius: HEAD.full }
  const chest = { y: HEIGHTS.middle, radius: MIDDLE.full }
  for (const side of [-1, 1]) add('stones', lump(0.017, onFront(face, side * 0.058, 0.045), noise, side), STONE)
  for (let k = -2; k <= 2; k++) add('stones', lump(0.0105, onFront(face, k * 0.029 + 0.004, -0.075 + 0.011 * k * k), noise, k), STONE)
  const [cx, cy, cz] = onFront(face, 0.003, 0)
  add('carrot', new THREE.ConeGeometry(0.018, 0.12, 9, 4).rotateX(Math.PI / 2 + 0.08).translate(cx, cy - 0.004, cz + 0.045), CARROT)
  for (let k = 0; k < 3; k++) add('buttons', lump(0.0145, onFront(chest, 0.006 * (k - 1), 0.1 - k * 0.085), noise, k + 7), STONE)
  for (const part of scarf(noise)) add('scarf', part, ([, y, z]) => (z > 0.166 && y < 1.03 && Math.floor(y * 28) % 3 === 0 ? WOOL2 : WOOL))
  for (const side of [-1, 1]) for (const part of twig(side)) add('twigs', part, BARK)

  const g = new THREE.BufferGeometry()
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['dirt', 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(numbers[name], size))
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(numbers.skinIndex, 4))
  g.setIndex(numbers.index)
  g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(numbers.dirt.flatMap(() => [255, 0, 0, 0]), 4, true))
  return g
}

/** The points of a geometry without copies at one place, each with one normal, or each triangle would show. */
function welded({ index: corners, attributes: { position } }) {
  const [points, sums, index] = [[], [], []]
  const known = new Map()
  const numberOf = (i) => {
    const p = [position.getX(i), position.getY(i), position.getZ(i)]
    // 0.2 mm is one step of the grid, and 16 bits are enough for 6 m. A number is a faster key than a text.
    const key = p.reduce((sum, v) => sum * 65536 + Math.round(v * 5000) + 32768, 0)
    if (!known.has(key)) {
      known.set(key, points.length)
      points.push(p)
      sums.push(new THREE.Vector3())
    }
    return known.get(key)
  }
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const count = corners?.count ?? position.count
  for (let i = 0; i < count; i += 3) {
    const triangle = [0, 1, 2].map((k) => numberOf(corners ? corners.getX(i + k) : i + k))
    ;[a, b, c].forEach((v, k) => v.set(...points[triangle[k]]))
    const n = b.sub(a).cross(c.sub(a))
    for (const k of triangle) sums[k].add(n)
    index.push(...triangle)
  }
  return { points, index, normals: sums.map((n) => n.normalize().toArray()) }
}
