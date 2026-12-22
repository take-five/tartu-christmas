import * as THREE from 'three'
import { rng } from '../random.js'

export const NEAR = 40
/** Fog leaves less than 2% of a tree visible at this distance. */
export const FAR = 384

const DEPTH = 6
const FAR_DEPTH = 4

/** Bare winter tree of unit scale, about 8 m high, at two levels of detail. */
export function bareTree(seed) {
  const random = rng(seed)
  const position = []
  const normal = []
  const toFar = []
  const index = []
  const farIndex = []
  const limb = (from, dir, length, radius, depth) => {
    const to = from.clone().addScaledVector(dir, length)
    const sides = depth === 0 ? 7 : depth < 3 ? 4 : 3
    const x = new THREE.Vector3(1, 0, 0.3).cross(dir).normalize()
    const z = dir.clone().cross(x)
    const base = position.length / 3
    // Twigs shrink to nothing before the switch. The last branches that stay
    // become longer and thicker, so the crown keeps its outline and density.
    const growth = depth > FAR_DEPTH ? -1 : depth > 2 ? 0.18 : 0
    for (const [p, r] of [[from, radius], [to, radius * 0.62]]) {
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2
        const n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a))
        position.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r)
        normal.push(n.x, n.y, n.z)
        const reach = depth === FAR_DEPTH && p === to ? length : 0
        toFar.push(n.x * r * growth + dir.x * reach, n.y * r * growth + dir.y * reach, n.z * r * growth + dir.z * reach)
      }
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      const faces = [base + i, base + sides + i, base + j, base + j, base + sides + i, base + sides + j]
      index.push(...faces)
      if (depth <= FAR_DEPTH) farIndex.push(...faces)
    }
    if (depth >= DEPTH) return
    const children = depth === 0 ? 5 : depth < 3 ? 3 : 2
    for (let k = 0; k < children; k++) {
      const spread = depth === 0 ? random.range(0.35, 0.75) : random.range(0.25, 0.7)
      const a = (k / children) * Math.PI * 2 + random.range(-0.6, 0.6)
      const next = dir.clone().addScaledVector(x, Math.cos(a) * spread).addScaledVector(z, Math.sin(a) * spread).normalize()
      next.y += 0.1
      const start = from.clone().lerp(to, k === 0 ? 1 : random.range(0.72, 1))
      limb(start, next.normalize(), length * random.range(0.62, 0.8), radius * 0.6, depth + 1)
    }
  }
  limb(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 2.4, 0.17, 0)
  const near = new THREE.BufferGeometry()
  near.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  near.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  near.setAttribute('toFar', new THREE.Float32BufferAttribute(toFar, 3))
  const far = near.clone()
  near.setIndex(index)
  far.setIndex(farIndex)
  return { near, far }
}

/** Inserts for `lit`. A near tree has the shape of a far tree when it reaches the switch. */
export const TREE_SHAPE = {
  vertexPars: 'attribute vec3 toFar;',
  vertex: /* glsl */ `
    float treeFar = smoothstep( ${(NEAR * 0.6).toFixed(1)}, ${NEAR.toFixed(1)}, distance( cameraPosition, instanceMatrix[ 3 ].xyz ) );
    transformed += toFar * treeFar;
    vWPos = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
    mvPosition = viewMatrix * vec4( vWPos, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
  `,
}

const levelAt = (distance) => (distance < NEAR ? 0 : distance < FAR ? 1 : -1)

/** The seed is the position, so a tree does not depend on the order in which tiles load. */
function plant([x, y, z]) {
  const random = rng(Math.imul(Math.round(x * 100), 73856093) ^ Math.imul(Math.round(z * 100), 19349663))
  const dummy = new THREE.Object3D()
  const variant = Math.floor(random() * 3)
  dummy.position.set(x, y, z)
  dummy.rotation.y = random() * 6.3
  dummy.scale.setScalar(random.range(0.8, 1.45))
  dummy.updateMatrix()
  return { variant, position: dummy.position, matrix: dummy.matrix, level: -1 }
}

/** Trees in groups that can be loaded and removed, for example one group per map tile. */
export class Trees {
  variants = [3, 8, 21].map(bareTree)
  groups = new Map()

  constructor(scene, material) {
    this.scene = scene
    this.material = material
  }

  /** Each position is [x, y, z]. The trees appear at the next `update`. */
  add(key, positions) {
    this.remove(key)
    const planted = positions.map(plant)
    const stands = this.variants.map(({ near, far }, k) => {
      const trees = planted.filter((t) => t.variant === k)
      return { trees, meshes: [near, far].map((geometry) => this.mesh(geometry, trees)) }
    })
    this.groups.set(key, stands.filter((s) => s.trees.length))
    for (const { meshes } of this.groups.get(key)) this.scene.add(...meshes)
  }

  mesh(geometry, trees) {
    const mesh = new THREE.InstancedMesh(geometry, this.material, trees.length)
    trees.forEach((t, i) => mesh.setMatrixAt(i, t.matrix))
    // The sphere holds all trees of the group, so it stays valid when levels change.
    mesh.computeBoundingSphere()
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.receiveShadow = true
    mesh.visible = false
    return mesh
  }

  remove(key) {
    for (const { meshes } of this.groups.get(key) ?? []) {
      for (const mesh of meshes) {
        mesh.removeFromParent()
        mesh.dispose()
      }
    }
    this.groups.delete(key)
  }

  update(cameraPosition) {
    for (const stands of this.groups.values()) for (const stand of stands) this.sort(stand, cameraPosition)
  }

  /** Puts each tree in the mesh of its level. Most frames change no level and write nothing. */
  sort({ trees, meshes }, cameraPosition) {
    let changed = false
    for (const t of trees) {
      const level = levelAt(t.position.distanceTo(cameraPosition))
      changed ||= level !== t.level
      t.level = level
    }
    if (!changed) return
    meshes.forEach((mesh, level) => {
      mesh.count = 0
      for (const t of trees) if (t.level === level) mesh.setMatrixAt(mesh.count++, t.matrix)
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
    })
  }
}
