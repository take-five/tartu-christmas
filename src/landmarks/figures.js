import * as THREE from 'three'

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
