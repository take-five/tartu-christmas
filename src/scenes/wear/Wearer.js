import * as THREE from 'three'
import { PARTS, REACH } from '../../people/material.js'
import { rows } from '../../people/playback.js'

const ARM = /^[LR](UpperArm|Forearm|Hand|Finger)/
const LEVEL = 1
const KNUCKLES = ['Finger1', 'Finger11', 'Finger12', 'Finger3', 'Finger31', 'Finger32']
const { fromHalfFloat } = THREE.DataUtils
const at = new THREE.Vector3()

/** Adds a share of one stored pose of a bone to the 16 numbers of a matrix. */
function addRow({ data, width }, row, bone, share, e) {
  let i = (row * width + bone * 3) * 4
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) e[c * 4 + r] += share * fromHalfFloat(data[i++])
}

/** Reads the shape and the pose of a drawn person, so that other things can lie on their body and in their hands. */
export class Wearer {
  constructor(person) {
    this.person = person
    this.place = new THREE.Matrix4()
    this.posed = new Map()
    const { names, rest } = person.character.skeleton
    /** The place of each bone in the list of the character, and its joint in the rest pose. */
    this.joints = Object.fromEntries(names.map((name, index) => [name, { index, origin: new THREE.Vector3().setFromMatrixPosition(rest[index]) }]))
  }

  /** Call once in each frame, after the person has moved. */
  follow() {
    const { x, y, z, heading, scale, width } = this.person
    this.place.makeRotationY(heading).scale(at.set(scale * width, scale, scale)).setPosition(x, y, z)
    this.posed.clear()
  }

  /** The matrix that moves a bone from the rest pose to the present pose, in the frame of the person. */
  pose(name) {
    if (this.posed.has(name)) return this.posed.get(name)
    const { person: { character: { bake, clips }, motion }, joints } = this
    const [a, b, share] = rows(motion, clips)
    const m = new THREE.Matrix4()
    m.elements.fill(0)
    m.elements[15] = 1
    for (const [row, part] of [[a, 1 - share], [b, share]]) {
      if (!part) continue
      const low = Math.floor(row)
      addRow(bake, low, joints[name].index, part * (1 - (row - low)), m.elements)
      if (row > low) addRow(bake, low + 1, joints[name].index, part * (row - low), m.elements)
    }
    this.posed.set(name, m)
    return m
  }

  /** The place of a joint in the frame of the person. */
  joint(name) {
    return this.joints[name].origin.clone().applyMatrix4(this.pose(name))
  }

  /** The middle of a closed hand in the world. `side` is L or R. */
  grip(side) {
    const sum = new THREE.Vector3()
    for (const name of KNUCKLES) sum.add(this.joint(side + name))
    return sum.divideScalar(KNUCKLES.length).applyMatrix4(this.place)
  }

  /** The points of the body in the rest pose: { p, part, isArm, bones: [[name, weight], ...] }. */
  get body() {
    if (this.points) return this.points
    const { person: { character: { levels } }, joints } = this
    const names = Object.keys(joints)
    const byIndex = Object.fromEntries(names.map((name) => [joints[name].index, name]))
    const { position, part, skinIndex, skinWeight } = levels[LEVEL].attributes
    this.points = Array.from({ length: position.count }, (_, i) => {
      const bones = [0, 1, 2, 3].map((k) => [byIndex[skinIndex.getComponent(i, k)], skinWeight.getComponent(i, k)]).filter(([, w]) => w > 0)
      return {
        p: new THREE.Vector3().fromBufferAttribute(position, i).multiplyScalar(REACH),
        part: PARTS[part.getX(i)],
        isArm: bones.some(([name, w]) => w > 0.4 && ARM.test(name)),
        bones,
      }
    })
    return this.points
  }

  /** Frees the points, which only the tailor needs. */
  forget() {
    this.points = null
  }
}

/** The largest distance of points from an upright axis in each of `count` directions. The first direction is forward, the next ones go to the left. */
export function girth(points, { x = 0, z = 0 }, count = 24) {
  const radii = new Float32Array(count)
  for (const p of points) {
    const at = Math.round((Math.atan2(p.x - x, p.z - z) / (Math.PI * 2)) * count + count) % count
    radii[at] = Math.max(radii[at], Math.hypot(p.x - x, p.z - z))
  }
  // Directions without a point take the value of the points around them.
  for (let k = 0; k < count && radii.some((r) => !r); k++) radii.set(radii.map((r, i) => r || Math.max(radii.at(i - 1), radii[(i + 1) % count])))
  return radii
}

/** The value of a ring of numbers at an angle. */
export function around(radii, angle) {
  const n = radii.length
  const f = ((((angle / (Math.PI * 2)) * n) % n) + n) % n
  const i = Math.floor(f)
  return radii[i % n] + (radii[(i + 1) % n] - radii[i % n]) * (f - i)
}

export const smooth = (radii, times = 1) => {
  let r = radii
  for (let k = 0; k < times; k++) r = r.map((v, i) => (r.at(i - 1) + 2 * v + r[(i + 1) % r.length]) / 4)
  return r
}
