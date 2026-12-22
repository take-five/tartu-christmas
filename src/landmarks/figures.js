import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'

const SNOW = rgb('#c9d2e0')
const UP = new THREE.Vector3(0, 1, 0)

/** Smooth tube through ellipses [x, y, z, rx, rz]. `fold` gives cloth its vertical folds. */
export function loft(builder, m, rings, colour, { segments = 12, fold = 0 } = {}) {
  const position = []
  const index = []
  rings.forEach(([x, y, z, rx, rz]) => {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2
      const k = 1 + fold * (Math.sin(a * 5) + 0.6 * Math.sin(a * 3 + 1))
      position.push(x + Math.sin(a) * rx * k, y, z + Math.cos(a) * rz * k)
    }
  })
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < segments; i++) {
    const [a, b] = [j * segments + i, j * segments + ((i + 1) % segments)]
    index.push(a, b, b + segments, a, b + segments, a + segments)
  }
  for (const [j, flip] of [[0, true], [rings.length - 1, false]]) {
    const o = j * segments
    for (let i = 1; i < segments - 1; i++) index.push(o, ...(flip ? [o + i + 1, o + i] : [o + i, o + i + 1]))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  builder.add(g, m, colour)
}

/** Limb through points [x, y, z, radius]. */
export function limb(builder, m, points, colour, segments = 7) {
  for (let k = 1; k < points.length; k++) {
    const [a, b] = [points[k - 1], points[k]].map((p) => new THREE.Vector3(...p))
    const way = b.clone().sub(a)
    const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize()))
    turn.setPosition(a.add(b).multiplyScalar(0.5))
    builder.add(new THREE.CylinderGeometry(points[k][3], points[k - 1][3], way.length(), segments), m.clone().multiply(turn), colour)
    ball(builder, m, [points[k][0], points[k][1], points[k][2], points[k][3]], colour, segments)
  }
}

export function ball(builder, m, [x, y, z, r], colour, segments = 8, [sx, sy, sz] = [1, 1, 1]) {
  builder.add(new THREE.SphereGeometry(r, segments, Math.max(4, Math.round(segments * 0.7))), m.clone().multiply(new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)), colour)
}

/** Position, height, direction and scale of a figure. `angle` 0 looks to +z, and it grows towards +x. */
export const place = (x, y, z, angle, scale = 1) => new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z)

/** Head without a likeness: only the outline of hair, beard and nose. */
export function head(ctx, m, [x, y, z], colour, { beard = false, hair = 1, hat = false } = {}) {
  const b = ctx.metal
  ball(b, m, [x, y, z, 0.115], colour, 10, [0.86, 1.18, 1])
  ball(b, m, [x, y + 0.03, z - 0.03, 0.12], colour, 9, [0.98, 1.02 * hair, 1])
  ball(b, m, [x, y - 0.01, z + 0.115, 0.022], colour, 5, [0.8, 1.6, 1])
  if (beard) ball(b, m, [x, y - 0.12, z + 0.06, 0.075], colour, 7, [0.95, 1.2, 0.8])
  if (hat) {
    loft(b, m, [[x, y + 0.08, z, 0.25, 0.27], [x, y + 0.1, z, 0.25, 0.27], [x, y + 0.11, z, 0.13, 0.14], [x, y + 0.22, z, 0.1, 0.11]], colour, { segments: 12 })
    ball(ctx.snow, m, [x, y + 0.13, z, 0.2], SNOW, 8, [1, 0.5, 1])
  } else ball(ctx.snow, m, [x, y + 0.1, z - 0.02, 0.09], SNOW, 7, [1, 0.55, 1.1])
}

/** Standing person of 1.8 m. Arms are elbow and hand positions. */
export function standing(ctx, m, colour, { coat = 0.5, cape = false, left, right, stride = 0.12, ...look }) {
  const b = ctx.metal
  for (const [s, z] of [[1, stride], [-1, -stride]]) {
    limb(b, m, [[0.1 * s, 0.92, 0, 0.1], [0.115 * s, 0.5, z * 0.5, 0.075], [0.12 * s, 0.09, z * 0.8, 0.055]], colour)
    ball(b, m, [0.13 * s, 0.05, z * 0.8 + 0.07, 0.07], colour, 7, [0.75, 0.75, 1.9])
  }
  loft(b, m, [[0, coat, 0, 0.27, 0.2], [0, 0.8, 0, 0.215, 0.16], [0, 1.05, 0, 0.18, 0.13], [0, 1.3, 0.01, 0.225, 0.145], [0, 1.43, 0, 0.21, 0.12], [0, 1.5, 0, 0.09, 0.08], [0, 1.58, 0.01, 0.06, 0.065]], colour, { segments: 14, fold: 0.045 })
  if (cape) loft(b, m, [[0, 0.72, -0.05, 0.38, 0.24], [0, 1, -0.05, 0.34, 0.23], [0, 1.3, -0.02, 0.29, 0.2], [0, 1.45, -0.01, 0.2, 0.15], [0, 1.52, 0, 0.11, 0.1]], colour, { segments: 14, fold: 0.06 })
  for (const [s, arm] of [[1, left], [-1, right]]) limb(b, m, [[0.21 * s, 1.4, 0, 0.075], [...arm[0], 0.06], [...arm[1], 0.045]], colour)
  head(ctx, m, [0, 1.68, 0.02], colour, look)
  for (const s of [1, -1]) ball(ctx.snow, m, [0.17 * s, 1.46, 0, 0.08], SNOW, 6, [1.1, 0.4, 0.9])
}

/** Person in a chair, 1.45 m high, with one hand at the chin. */
export function seated(ctx, m, colour) {
  const b = ctx.metal
  // Chair with cloth over its back.
  loft(b, m, [[0, 0, -0.28, 0.36, 0.3], [0, 0.45, -0.26, 0.33, 0.26], [0, 0.95, -0.34, 0.3, 0.12], [0, 1.02, -0.35, 0.26, 0.08]], colour, { segments: 12, fold: 0.06 })
  loft(b, m, [[0, 0, 0.12, 0.34, 0.34], [0, 0.25, 0.12, 0.29, 0.32], [0, 0.48, 0.1, 0.27, 0.34], [0, 0.56, 0.02, 0.24, 0.28]], colour, { segments: 14, fold: 0.05 })
  for (const s of [1, -1]) {
    limb(b, m, [[0.11 * s, 0.52, 0, 0.11], [0.14 * s, 0.53, 0.42, 0.095], [0.13 * s, 0.08, 0.44 + 0.06 * s, 0.06]], colour)
    ball(b, m, [0.13 * s, 0.05, 0.54 + 0.06 * s, 0.065], colour, 7, [0.8, 0.7, 1.8])
  }
  loft(b, m, [[0, 0.5, -0.08, 0.22, 0.17], [0, 0.75, -0.06, 0.19, 0.14], [0, 0.98, -0.02, 0.23, 0.15], [0, 1.1, 0, 0.2, 0.12], [0, 1.17, 0.02, 0.09, 0.08], [0, 1.25, 0.05, 0.06, 0.06]], colour, { segments: 12, fold: 0.03 })
  limb(b, m, [[-0.2, 1.05, 0, 0.075], [-0.2, 0.74, 0.24, 0.06], [-0.06, 1.17, 0.17, 0.045]], colour)
  limb(b, m, [[0.2, 1.05, 0, 0.075], [0.27, 0.76, 0.12, 0.06], [0.12, 0.62, 0.36, 0.045]], colour)
  head(ctx, m, [0, 1.34, 0.08], colour, { beard: true })
}

/** Head and shoulders on a round foot. The unit is a life-size bust, 0.75 m high. */
export function bust(ctx, m, colour, { cloak = false, square = false, ...look } = {}) {
  const b = ctx.metal
  if (square) loft(b, m, [[0, 0, 0, 0.27, 0.15], [0, 0.18, 0, 0.27, 0.16], [0, 0.32, 0, 0.2, 0.13], [0, 0.4, 0, 0.08, 0.08], [0, 0.48, 0.01, 0.065, 0.07]], colour, { segments: 14 })
  else {
    loft(b, m, [[0, 0, 0, 0.13, 0.13], [0, 0.04, 0, 0.13, 0.13], [0, 0.07, 0, 0.06, 0.06], [0, 0.12, 0, 0.07, 0.07]], colour)
    loft(b, m, [[0, 0.1, 0, 0.07, 0.06], [0, 0.2, 0.01, 0.2, 0.13], [0, 0.32, 0, 0.27, 0.15], [0, 0.4, 0, 0.22, 0.13], [0, 0.47, 0, 0.08, 0.08], [0, 0.55, 0.01, 0.065, 0.07]], colour, { segments: 14, fold: 0.03 })
  }
  const y = square ? 0 : 0.07
  if (cloak) {
    loft(b, m, [[0, 0.2, 0.02, 0.21, 0.15], [0, 0.3, 0.02, 0.31, 0.19], [0.02, 0.38, 0.01, 0.3, 0.17], [0.02, 0.41, 0, 0.18, 0.12]], colour, { segments: 14, fold: 0.07 })
    loft(b, m, [[0, 0.44, 0.01, 0.085, 0.085], [0, 0.55, 0.01, 0.08, 0.085]], colour)
  }
  head(ctx, m, [0, 0.58 + y, 0.02], colour, look)
  for (const s of [1, -1]) ball(ctx.snow, m, [0.17 * s, 0.33 + y, 0, 0.08], SNOW, 6, [1.1, 0.35, 0.9])
}

/** Far version of any figure. */
export function blob(builder, m, rings, colour) {
  loft(builder, m, rings, colour, { segments: 6 })
}
