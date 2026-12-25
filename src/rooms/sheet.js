import * as THREE from 'three'

const STAY = new THREE.Matrix4()
const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

/**
 * A surface with a net of corners, so that it can be bent, and its corners can be darker than its middle, see shade.js.
 * `at(i, j)` gives the place and `uv(i, j)` the metres on it, with i and j from 0 to 1. It is seen from the side of `n`.
 * Without `isFlat` the light follows the bend.
 */
export function sheet(builder, columns, rows, { at, uv, n, isFlat = true }, colour) {
  const geometry = new THREE.BufferGeometry()
  const [position, normal, uvs, index] = [[], [], [], []]
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    position.push(...at(i / columns, j / rows))
    normal.push(...n)
    uvs.push(...uv(i / columns, j / rows))
  }
  // The edge of a bent sheet can be one point, so this looks at places inside it.
  a.set(...at(0.25, 0.25))
  b.set(...at(0.75, 0.25)).sub(a)
  c.set(...at(0.25, 0.75)).sub(a)
  const isTurned = b.cross(c).dot(a.fromArray(n)) < 0
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const p = j * (columns + 1) + i
    const [q, r, s] = [p + 1, p + columns + 2, p + columns + 1]
    index.push(...(isTurned ? [p, r, q, p, s, r] : [p, q, r, p, r, s]))
  }
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uvs, 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
  geometry.setIndex(index)
  if (!isFlat) {
    geometry.computeVertexNormals()
    const { normal: bent } = geometry.attributes
    for (let i = 0; i < bent.count; i++) if (a.fromBufferAttribute(bent, i).lengthSq() < 0.5) bent.setXYZ(i, ...n)
  }
  builder.add(geometry, STAY, colour)
}
