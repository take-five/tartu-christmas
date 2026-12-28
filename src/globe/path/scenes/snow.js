import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { rng } from '../../../random.js'
import { heap } from '../../magic/drifts.js'
import { noise } from '../../magic/noise.js'

const SNOW = [0.82, 0.84, 0.93]
const TWIGS = ['#4a3423', '#6a4a2c', '#1f4a30', '#2c6a40'].map(rgb)

/** A ball of snow with the radius 1. The twigs in it show how it turns, because white snow on white snow hides that. */
export function snowBall(twigs = 34) {
  const builder = new MeshBuilder()
  const ball = new THREE.SphereGeometry(1, 22, 15)
  const { position } = ball.attributes
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    p.multiplyScalar(0.93 + 0.12 * noise(p.x * 2.3 + p.y * 1.7 + 9, p.z * 2.3 - p.y * 1.3 + 4))
    position.setXYZ(i, p.x, p.y, p.z)
  }
  ball.computeVertexNormals()
  builder.add(ball, new THREE.Matrix4(), SNOW)
  const random = rng(41)
  for (let k = 0; k < twigs; k++) {
    const out = new THREE.Vector3().setFromSphericalCoords(1, Math.acos(random.range(-1, 1)), random() * Math.PI * 2)
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * 6))
    builder.add(new THREE.BoxGeometry(random.range(0.14, 0.34), 0.035, 0.035), new THREE.Matrix4().compose(out.multiplyScalar(0.99), turn, new THREE.Vector3(1, 1, 1)), random.pick(TWIGS))
  }
  return builder
}

/** A heap of snow around [0, 0, 0], for a mesh that the scene moves and scales. */
export function mound(radius, high) {
  const builder = new MeshBuilder()
  heap(builder, [0, 0], () => 0, radius, high)
  return builder
}

/** Throws lumps of a broken ball or a heap to all sides. */
export function burst(balls, { x, y, z }, ground, count = 9, far = 2) {
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2 + 0.3
    const away = far * (0.6 + 0.4 * ((k * 7) % 5) / 4)
    const to = [x + Math.sin(a) * away, z + Math.cos(a) * away]
    balls.throw({ x: x + Math.sin(a) * 0.4, y, z: z + Math.cos(a) * 0.4 }, { x: to[0], y: ground(...to), z: to[1] }, ground, () => false)
  }
}
