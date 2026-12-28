import * as THREE from 'three'
import { REACH } from '../../../people/material.js'
import { loadFigure } from '../../felt/figures/load.js'
import { dyesOf, figureMaterial } from '../../felt/figures/material.js'
import { sender } from '../../felt/heroes/sender.js'
import { GIFT_DYES } from '../../felt/things/place.js'

/**
 * The presents that lie in two piles in the file: the middle of the foot [x, y, z] of each one in metres, and `to`, the height where its snow and its bow end.
 * The tower has them in this order from the ground up, and `high` is where the next one stands.
 */
const PRESENTS = [
  { at: [1.27, -0.03, -0.15], to: 0.5, high: 0.45 },
  { at: [-1.65, -0.03, -0.05], to: 0.2, high: 0.25 },
  { at: [1.72, -0.03, 0.1], to: 0.4, high: 0.27 },
  { at: [-1.65, 0.23, -0.06], to: 0.6, high: 0.2 },
  { at: [1.27, 0.44, -0.17], to: 0.95, high: 0.3 },
  { at: [1.42, -0.03, 0.4], to: 0.35, high: 0.2 },
]
/** What lies beside them and stays at home: the sack, the tall box, the cube and the cracker. */
const OTHERS = [{ at: [1, -0.03, 0.34], to: 0.4 }, { at: [-1.2, -0.03, -0.19], to: 0.9 }, { at: [-1.09, -0.03, 0.31], to: 0.35 }, { at: [-1.54, -0.03, 0.42], to: 0.2 }]
export const TOWER = PRESENTS.length

/** For each point of the geometry the number of its present, or -1. Points of one piece belong together, and a piece belongs to the present around its middle. */
export function sorted(geometry) {
  const { position } = geometry.attributes
  const index = geometry.index.array
  const first = new Map()
  const parent = Int32Array.from({ length: position.count }, (_, i) => i)
  const root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  // The points at a seam of the picture are double, so the same place joins them.
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * REACH * 1000)).join()
    if (first.has(key)) parent[root(i)] = root(first.get(key))
    else first.set(key, i)
  }
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) parent[root(index[i + k])] = root(index[i])
  const boxes = new Map()
  for (let i = 0; i < position.count; i++) {
    const r = root(i)
    if (!boxes.has(r)) boxes.set(r, new THREE.Box3())
    boxes.get(r).expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i).multiplyScalar(REACH))
  }
  const all = [...PRESENTS, ...OTHERS]
  const middle = new THREE.Vector3()
  const owners = new Map([...boxes].map(([r, box]) => {
    box.getCenter(middle)
    const far = ({ at: [x, y, z], to }) => Math.hypot(middle.x - x, middle.z - z) + 4 * Math.max(0, y - middle.y, middle.y - to)
    const best = all.reduce((a, b) => (far(b) < far(a) ? b : a))
    // The small fir stands between the two piles.
    return [r, far(best) < 0.4 ? all.indexOf(best) : -1]
  }))
  return Array.from({ length: position.count }, (_, i) => { const k = owners.get(root(i)); return k < TOWER ? k : -1 })
}

/** A tower of the felt presents from Blender. Each one has its own bone, so that the tower can lean like a rod that bends. One draw call. */
export class Tower {
  bones = PRESENTS.map(() => Object.assign(new THREE.Bone(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false }))
  group = new THREE.Group()

  constructor(world) {
    this.ready = this.#load(world).catch((error) => console.warn('The presents are missing:', error))
  }

  async #load(world) {
    const { levels: [level], colour, relief } = await loadFigure('gifts')
    const owner = sorted(level)
    const geometry = new THREE.BufferGeometry()
    for (const name of ['position', 'part', 'normal', 'uv', 'ink', 'skinWeight']) geometry.setAttribute(name, level.attributes[name])
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from({ length: owner.length * 4 }, (_, i) => (i % 4 ? 0 : Math.max(0, owner[i >> 2]))), 4))
    const all = level.index.array
    const kept = []
    for (let i = 0; i < all.length; i += 3) if (owner[all[i]] >= 0) kept.push(all[i], all[i + 1], all[i + 2])
    geometry.setIndex(kept)
    // A mesh with bones has one colour for each slot, and it is the first one.
    const dyes = dyesOf(GIFT_DYES)
    for (let slot = 0; slot < 4; slot++) dyes[slot * 4] = dyes[slot * 4 + 1]
    const inverses = PRESENTS.map(({ at }) => new THREE.Matrix4().makeTranslation(...at.map((v) => -v)).scale(new THREE.Vector3(REACH, REACH, REACH)))
    const mesh = new THREE.SkinnedMesh(geometry, figureMaterial(world.field, { colour, relief, dyes }))
    mesh.bind(new THREE.Skeleton(this.bones, inverses), new THREE.Matrix4())
    mesh.bindMode = THREE.DetachedBindMode
    Object.assign(mesh, { frustumCulled: false, receiveShadow: true, castShadow: true })
    const group = new THREE.Group().add(mesh)
    await sender(world)(group, [colour, relief])
    this.group.add(group)
  }

  /** `foot` is the place of the lowest present, `lean` the angle of the whole tower to `way`, a direction on the map, and `size` its size. */
  put(foot, heading, lean, way, size) {
    const at = foot.clone()
    const axis = new THREE.Vector3(Math.cos(way), 0, -Math.sin(way))
    const turn = new THREE.Quaternion()
    PRESENTS.forEach(({ high }, k) => {
      // The upper ones lean more.
      turn.setFromAxisAngle(axis, (lean * (k + 1)) / 3.5)
      const own = turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading + 0.35 * Math.sin(k * 2.3)))
      this.bones[k].matrixWorld.compose(at, own, new THREE.Vector3(size, size, size))
      at.add(new THREE.Vector3(0, high * size, 0).applyQuaternion(turn))
    })
    this.top = at
  }
}
