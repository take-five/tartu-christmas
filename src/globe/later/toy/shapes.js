import * as THREE from 'three'
import { rng } from '../../../random.js'

/** Lines of a grid along one side of a box. The two outer strips become the round edge. */
function lines(half, r, parts) {
  const inner = half - r
  return [-half, ...Array.from({ length: parts + 1 }, (_, k) => -inner + (2 * inner * k) / parts), half]
}

const FACES = [[0, 1, 2], [0, 1, 2], [1, 2, 0], [1, 2, 0], [2, 0, 1], [2, 0, 1]]

/**
 * A box with thick round edges, like a wooden block. `parts` divides its sides, because a wall must have points to bend.
 * The `uv` is the place on the top face in metres, for the tiles of a roof.
 */
export function softBox(w, h, d, r = 0.08, parts = [1, 1, 1], isOnWall = false) {
  const half = [w / 2, h / 2, d / 2]
  const round = Math.min(r, ...half.map((v) => v * 0.98))
  const grid = half.map((v, k) => lines(v, round, parts[k]))
  // Behind a piece on a wall there is no round edge and no face.
  const back = isOnWall ? -half[2] : -half[2] + round
  if (isOnWall) grid[2] = [-half[2], half[2] - round, half[2]]
  const [position, normal, uv, index] = [[], [], [], []]
  FACES.forEach(([a, b, c], face) => {
    if (isOnWall && face === 1) return
    const sign = face % 2 ? -1 : 1
    const start = position.length / 3
    for (const q of grid[b]) for (const p of grid[a]) {
      const point = []
      ;[point[a], point[b], point[c]] = [p, q, half[c] * sign]
      const core = point.map((v, k) => Math.max(k === 2 ? back : -half[k] + round, Math.min(half[k] - round, v)))
      const n = point.map((v, k) => v - core[k])
      const size = Math.hypot(...n)
      normal.push(...n.map((v) => v / size))
      position.push(...core.map((v, k) => v + (n[k] / size) * round))
      uv.push(point[0], point[2])
    }
    const across = grid[a].length
    for (let j = 0; j + 1 < grid[b].length; j++) for (let i = 0; i + 1 < across; i++) {
      const k = start + j * across + i
      const quad = [k, k + 1, k + across + 1, k, k + across + 1, k + across]
      index.push(...(sign > 0 ? quad : quad.toReversed()))
    }
  })
  return geometryOf(position, index, uv, normal)
}

/** A box that touches a wall behind it, with half the triangles. */
export const plate = (w, h, d, r, parts) => softBox(w, h, d, r, parts, true)

export function geometryOf(position, index, uv, normal) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  if (uv) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  if (normal) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  else geometry.computeVertexNormals()
  return geometry
}

/** A turned piece of wood. `profile` is a list of [radius, height] from the bottom to the top. */
export const turned = (profile, around = 16) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), around)

export const ball = (r, around = 14) => new THREE.SphereGeometry(r, around, Math.max(6, Math.round(around * 0.6)))

/** A rod between two points. A thin one has no round ends, because nobody sees them. */
export function rod(from, to, r, around = 7) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
  const along = b.clone().sub(a)
  const length = along.length()
  const geometry = around < 6 ? new THREE.CylinderGeometry(r, r, length, around, 1, true) : new THREE.CapsuleGeometry(r, length, 2, around)
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.divideScalar(length)))
  return geometry.translate(...a.add(b).multiplyScalar(0.5))
}

/** A soft cord through some points, with round ends. */
export function cord(points, r, parts = 16, around = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const geometry = new THREE.TubeGeometry(curve, parts, r, around)
  const { position } = geometry.attributes
  for (let i = 0; i <= parts; i++) {
    const middle = curve.getPointAt(i / parts)
    const thick = Math.sqrt(1 - Math.abs((2 * i) / parts - 1) ** 5)
    for (let j = 0; j <= around; j++) {
      const k = i * (around + 1) + j
      const p = new THREE.Vector3().fromBufferAttribute(position, k).lerp(middle, 1 - thick)
      position.setXYZ(k, ...p)
    }
  }
  return geometry
}

/** A small lamp of few triangles, because there are hundreds. */
export const bulb = (r) => new THREE.OctahedronGeometry(r, 1)

/** A flat piece with an outline in the plane of the front, and round edges. */
export function cookie(outline, depth, bevel = 0.05) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 })
  geometry.deleteAttribute('uv')
  return geometry.translate(0, 0, bevel)
}

export const arch = (w, h, parts = 8) => [[-w / 2, 0], [w / 2, 0], ...Array.from({ length: parts + 1 }, (_, k) => {
  const a = (k / parts) * Math.PI
  return [(Math.cos(a) * w) / 2, h - w / 2 + (Math.sin(a) * w) / 2]
})]

/**
 * A sheet over four corners: bottom left, bottom right, top right, top left as seen from outside. Two top corners may be one point.
 * With `wave` its lower edge hangs in soft tongues, like snow on a roof. The `uv` is in metres along and up the slope.
 */
export function quilt(corners, { nu = 10, nv = 5, thick = 0.3, wave = 0, seed = 1 } = {}) {
  const [bl, br, tr, tl] = corners.map((c) => new THREE.Vector3(...c))
  const out = br.clone().sub(bl).cross(tl.clone().add(tr).multiplyScalar(0.5).sub(bl)).normalize()
  const [wide, high] = [bl.distanceTo(br), bl.clone().add(br).distanceTo(tl.clone().add(tr)) / 2]
  const random = rng(seed)
  const phase = [random() * 6, random() * 6]
  const [position, uv, index] = [[], [], []]
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu
    const hang = wave * (0.55 + 0.3 * Math.sin(u * wide * 1.3 + phase[0]) + 0.25 * Math.sin(u * wide * 2.7 + phase[1]))
    const v = -hang / high + (j / nv) * (1 + hang / high)
    const edge = Math.min(1, Math.min(i, nu - i) * 1.2, j * 1.4)
    const p = bl.clone().lerp(br, u).lerp(tl.clone().lerp(tr, u), v)
    const lump = 1 + (wave ? 0.35 * Math.sin(u * 9 + phase[1]) * Math.sin(v * 5 + phase[0]) : 0)
    p.addScaledVector(out, thick * (edge ? 1 : 0) * lump)
    position.push(p.x, p.y, p.z)
    uv.push(u * wide, v * high)
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * (nu + 1) + i
    index.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1)
  }
  return geometryOf(position, index, uv)
}

const HEART = Array.from({ length: 18 }, (_, k) => {
  const a = (k / 18) * Math.PI * 2
  return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]
})
export const heart = (size, depth, bevel = 0.04) => cookie(HEART.map(([x, y]) => [x * size, y * size]), depth, bevel)
