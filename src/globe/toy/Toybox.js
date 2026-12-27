import * as THREE from 'three'

const [point, direction] = [new THREE.Vector3(), new THREE.Vector3()]
const colours = new Map()

function colourOf(hex) {
  if (!colours.has(hex)) colours.set(hex, new THREE.Color(hex).toArray())
  return colours.get(hex)
}

/**
 * Collects many small pieces in one mesh, because each mesh is a draw call. All pieces have the same material,
 * and the number `finish` of each point tells the shader what it is made of.
 */
export class Toybox {
  position = []
  normal = []
  colour = []
  uv = []
  finish = []
  index = []
  skinIndex = []
  skinWeight = []
  /** For toys that move: gives the bones of a point as [bone, bone, weight of the second]. */
  hold = null
  #places = []

  /** All pieces that `build` adds stand at `at` and are turned about y. `warp` first bends their points. */
  place(at, turn, build, warp = null) {
    this.#places.push({ matrix: new THREE.Matrix4().makeRotationY(turn).setPosition(...at), warp })
    build(this)
    this.#places.pop()
    return this
  }

  /** `colour` is a hex text, or two of them for the bottom and the top of the piece. `turn` is in radians about x, y and z. */
  add(finish, colour, geometry, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...(Array.isArray(size) ? size : [size, size, size])))
    const { position, normal, uv } = geometry.attributes
    const start = this.position.length / 3
    const isMixed = Array.isArray(colour)
    const [low, high] = (isMixed ? colour : [colour, colour]).map(colourOf)
    if (isMixed) geometry.computeBoundingBox()
    const turns = [matrix, ...this.#places.map((p) => p.matrix).toReversed()].map((m) => new THREE.Matrix3().getNormalMatrix(m))
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i)
      const k = isMixed ? (point.y - geometry.boundingBox.min.y) / (geometry.boundingBox.max.y - geometry.boundingBox.min.y) : 0
      this.colour.push(...low.map((v, c) => v + (high[c] - v) * k))
      point.applyMatrix4(matrix)
      direction.fromBufferAttribute(normal, i).applyMatrix3(turns[0]).normalize()
      this.#places.toReversed().forEach((p, level) => {
        p.warp?.(point)
        point.applyMatrix4(p.matrix)
        direction.applyMatrix3(turns[level + 1]).normalize()
      })
      this.position.push(point.x, point.y, point.z)
      this.normal.push(direction.x, direction.y, direction.z)
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0)
      this.finish.push(finish)
      if (this.hold) {
        const [a, b, weight] = this.hold(point)
        this.skinIndex.push(a, b, 0, 0)
        this.skinWeight.push(1 - weight, weight, 0, 0)
      }
    }
    if (geometry.index) for (const i of geometry.index.array) this.index.push(start + i)
    else for (let i = 0; i < position.count; i++) this.index.push(start + i)
    geometry.dispose()
    return this
  }

  /** `warmAt(position, normal)` gives the light of the lamps at a point, because real lamps would cost work in each picture. */
  build(warmAt = null) {
    const geometry = new THREE.BufferGeometry()
    const set = (name, list, size) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
    set('position', this.position, 3)
    set('normal', this.normal, 3)
    set('color', this.colour, 3)
    set('uv', this.uv, 2)
    set('finish', this.finish, 1)
    if (this.hold) {
      geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndex, 4))
      set('skinWeight', this.skinWeight, 4)
    } else {
      const warm = []
      for (let i = 0; i < this.position.length; i += 3) warm.push(...(warmAt?.(this.position.slice(i, i + 3), this.normal.slice(i, i + 3)) ?? [0, 0, 0]))
      set('warm', warm, 3)
    }
    geometry.setIndex(this.index)
    return geometry
  }
}
