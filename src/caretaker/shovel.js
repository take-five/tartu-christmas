import * as THREE from 'three'
import { shovelAt } from '../people/moves/shovelling.js'

const [BLADE, WOOD, GRIP, SNOW] = ['#2f4f86', '#b08a55', '#22242a', '#dfe4ec']
/** The blade lies flatter than the shaft. It is this long and wide, in metres. */
const [LONG, WIDE, FLATTER] = [0.36, 0.48, 0.3]
const [y, z] = [-Math.sin(FLATTER) * LONG, Math.cos(FLATTER) * LONG]
const at = new THREE.Vector3()

/** The blade as a bent sheet with a thickness. x goes across, and the edge is at z = 0. */
function blade() {
  const [rows, columns] = [6, 8]
  const g = new THREE.BoxGeometry(WIDE, 0.006, LONG, columns, 1, rows).translate(0, 0, LONG / 2)
  const { position } = g.attributes
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i)
    const [across, back] = [(at.x / WIDE) * 2, at.z / LONG]
    // The sides and the rear are raised, so that the snow stays on it.
    position.setY(i, at.y + 0.045 * Math.abs(across) ** 3 + 0.07 * back ** 3)
    position.setX(i, at.x * (1 - 0.12 * back ** 2))
  }
  g.computeVertexNormals()
  return g.rotateX(FLATTER)
}

/** Puts a shovel into the hands of a person. `colour` is for the blade. */
export function addShovel(outfit, wearer, colour = BLADE) {
  const [tool, load] = [outfit.bone(), outfit.bone()]
  const part = (geometry, colour, shine = 0) => outfit.shape(geometry, { bones: [[tool, 1]], colour, shine })
  part(blade(), colour, 0.25)
  // The shaft is bent below the lower hand.
  const way = new THREE.CatmullRomCurve3([[0, y + 0.075, z - 0.1], [0, y + 0.085, z + 0.05], [0, -0.012, 0.66], [0, 0, 0.82], [0, 0, 1.34]].map((p) => new THREE.Vector3(...p)))
  part(new THREE.TubeGeometry(way, 14, 0.0155, 8), WOOD)
  part(new THREE.CylinderGeometry(0.017, 0.017, 0.15, 8).rotateZ(Math.PI / 2).translate(0, 0, 1.38), GRIP)
  part(new THREE.CylinderGeometry(0.02, 0.018, 0.09, 8).rotateX(Math.PI / 2).translate(0, 0, 1.33), GRIP)
  const heap = new THREE.IcosahedronGeometry(1, 2)
  const { position } = heap.attributes
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i)
    // The heap is as wide as the blade, flat below and lumpy above.
    const lumpy = 1 + 0.16 * Math.sin(at.x * 9 + at.z * 5) * Math.sin(at.z * 8 + at.x * 3)
    const square = Math.max(Math.abs(at.x), Math.abs(at.z), 0.75)
    position.setXYZ(i, (at.x / square) * 0.17 * lumpy, Math.max(-0.2, at.y) * 0.075 * lumpy, (at.z / square) * 0.115 * lumpy)
  }
  outfit.shape(heap, { bones: [[load, 1]], colour: SNOW })

  const { person } = wearer
  const [edge, handle, x, up, along] = Array.from({ length: 5 }, () => new THREE.Vector3())
  outfit.each(() => {
    const { motion, character: { clips } } = person
    const state = (clip, time) => shovelAt(clip, time / clips[clip].duration)
    const [from, to] = [state(motion.from, motion.fromTime), state(motion.clip, motion.time)]
    const mix = (name) => from[name] + (to[name] - from[name]) * motion.fade
    edge.set(...from.edge).lerp(at.set(...to.edge), motion.fade).applyMatrix4(wearer.place)
    // The shaft goes from the edge through the closed hands, so it stays in them.
    handle.copy(wearer.grip('L')).add(wearer.grip('R')).multiplyScalar(0.5)
    along.copy(handle).sub(edge).normalize()
    x.set(0, 1, 0).cross(along).normalize()
    up.copy(along).cross(x)
    const matrix = outfit.matrixOf(tool).makeBasis(x, up, along)
    const roll = new THREE.Matrix4().makeRotationZ(mix('roll'))
    matrix.multiply(roll).setPosition(edge)
    const size = Math.max(1e-3, mix('load'))
    outfit.matrixOf(load).copy(matrix).multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, -0.012 + 0.05 * size, LONG * 0.55), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), FLATTER), new THREE.Vector3(size, size, size)))
  })
}
