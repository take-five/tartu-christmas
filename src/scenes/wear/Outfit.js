import * as THREE from 'three'
import { lastOf } from '../../pieces.js'
import { Wearer } from './Wearer.js'
import { colour, layer } from './cloth.js'

const PLAIN = [0, 0, layer('wool')]
const WOOL_REPEAT = 0.12
/** Rows of a large sheet in one step of the work. */
const ROWS = 3

/**
 * The extra clothes of a group and the things in their hands, in one mesh and one draw call.
 * A bone of the mesh is a bone of a person, or a thing that a function moves in each frame.
 */
export class Outfit {
  #position = []
  #colour = []
  #motif = []
  #shine = []
  #skinIndex = []
  #skinWeight = []
  #index = []
  #bones = []
  #ofBody = new Map()
  #steps = []

  constructor(people) {
    this.wearers = people.map((p) => new Wearer(p))
    for (const wearer of this.wearers) wearer.follow()
  }

  /** A new bone. Something has to set its matrix, which leads into the world. */
  bone() {
    const bone = new THREE.Bone()
    bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false
    return this.#bones.push(bone) - 1
  }

  /** The bone for a body part of a person. */
  bodyBone(wearer, name) {
    if (!this.#ofBody.has(wearer)) this.#ofBody.set(wearer, new Map())
    const own = this.#ofBody.get(wearer)
    if (!own.has(name)) own.set(name, this.bone())
    return own.get(name)
  }

  matrixOf(bone) {
    return this.#bones[bone].matrixWorld
  }

  /** `step(dt)` runs in each frame after the people have moved. */
  each(step) {
    this.#steps.push(step)
  }

  /**
   * Adds a sheet of points. `point(i, k)` returns { p: [x, y, z], bones: [[bone, weight], ...] } and can have `colour`, `motif` and `shine`.
   * With `closed` the last column joins the first one, which has to be the same place.
   */
  sheet(rows, columns, point) {
    lastOf(this.sheetInSteps(rows, columns, point))
  }

  /** The same in small steps, for a sheet whose points take long to find. */
  *sheetInSteps(rows, columns, point) {
    const base = this.#position.length / 3
    for (let i = 0; i < rows; i++) {
      if (i && i % ROWS === 0) yield
      for (let k = 0; k < columns; k++) this.#add(point(i, k))
    }
    for (let i = 0; i < rows - 1; i++) for (let k = 0; k < columns - 1; k++) {
      const a = base + i * columns + k
      this.#index.push(a, a + 1, a + columns, a + 1, a + columns + 1, a + columns)
    }
  }

  /** Adds a shape of three.js. With `isSmooth` it has no threads, for example polished metal. */
  shape(geometry, { bones, colour: c, shine = 0, isSmooth = false }) {
    const base = this.#position.length / 3
    const { position } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)]
      this.#add({ p, bones: typeof bones === 'function' ? bones(p) : bones, colour: typeof c === 'function' ? c(p) : c, shine, motif: isSmooth ? PLAIN : [(p[0] + p[2]) / WOOL_REPEAT, p[1] / WOOL_REPEAT, layer('wool')] })
    }
    for (const i of geometry.index?.array ?? Array.from({ length: position.count }, (_, n) => n)) this.#index.push(base + i)
  }

  #add({ p, bones, colour: c = '#ffffff', motif = PLAIN, shine = 0 }) {
    this.#position.push(...p)
    this.#colour.push(...colour(c))
    this.#motif.push(...motif)
    this.#shine.push(shine)
    const four = bones.toSorted((a, b) => b[1] - a[1]).slice(0, 4)
    const total = four.reduce((sum, [, w]) => sum + w, 0)
    for (let i = 0; i < 4; i++) {
      this.#skinIndex.push(four[i]?.[0] ?? 0)
      this.#skinWeight.push((four[i]?.[1] ?? 0) / total)
    }
  }

  mesh(material) {
    const geometry = new THREE.BufferGeometry().setIndex(this.#index)
    const add = (name, list, size, Type = THREE.Float32BufferAttribute) => geometry.setAttribute(name, new Type(list, size))
    add('position', this.#position, 3)
    add('color', this.#colour, 3)
    add('motif', this.#motif, 3)
    add('shine', this.#shine, 1)
    add('skinIndex', this.#skinIndex, 4, THREE.Uint16BufferAttribute)
    add('skinWeight', this.#skinWeight, 4)
    geometry.computeVertexNormals()
    joinNormals(geometry)
    const mesh = new THREE.SkinnedMesh(geometry, material)
    mesh.bind(new THREE.Skeleton(this.#bones, this.#bones.map(() => new THREE.Matrix4())), new THREE.Matrix4())
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    for (const wearer of this.wearers) wearer.forget()
    return mesh
  }

  /** Moves everything to the present pose of the people. */
  update(dt) {
    for (const wearer of this.wearers) wearer.follow()
    for (const [wearer, bones] of this.#ofBody) for (const [name, bone] of bones) this.matrixOf(bone).multiplyMatrices(wearer.place, wearer.pose(name))
    for (const step of this.#steps) step(dt)
  }
}

/** A sheet that is closed to a tube has two points at its seam. They need one normal, or the seam is a line. */
function joinNormals({ attributes: { position, normal } }) {
  const at = new Map()
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e4)).join()
    if (at.has(key)) at.get(key).push(i)
    else at.set(key, [i])
  }
  const sum = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (const same of at.values()) {
    if (same.length < 2) continue
    sum.set(0, 0, 0)
    for (const i of same) if (sum.dot(n.fromBufferAttribute(normal, i)) >= 0) sum.add(n)
    sum.normalize()
    for (const i of same) if (sum.dot(n.fromBufferAttribute(normal, i)) > 0.5) normal.setXYZ(i, sum.x, sum.y, sum.z)
  }
}
