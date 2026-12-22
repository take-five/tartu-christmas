import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lit } from '../light/LightField.js'
import { rng } from '../random.js'

export const NEAR = 40
/** Fog leaves less than 2% of a tree visible at this distance. */
export const FAR = 384

const BARK = rgb('#2b2420')
const NEEDLES = rgb('#1c3226')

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
  limb(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 2.4, 0.14, 0)
  const near = new THREE.BufferGeometry()
  near.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  near.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  near.setAttribute('toFar', new THREE.Float32BufferAttribute(toFar, 3))
  paint(near, BARK)
  const far = near.clone()
  near.setIndex(index)
  far.setIndex(farIndex)
  return { near, far, ...sizeOf(near) }
}

function paint(geometry, colour) {
  const { count } = geometry.attributes.position
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => colour[i % 3]), 3))
}

function sizeOf(geometry) {
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  return { height: max.y, crown: (max.x - min.x + max.z - min.z) / 2 }
}

/** Spruce of unit scale: whorls of drooping boughs around a dark core. The material puts snow on what looks up. */
export function conifer(seed) {
  const shape = (whorls, count) => {
    const random = rng(seed)
    const position = []
    const radiusAt = (y) => 0.5 * ((1 - y) / 0.94) ** 0.9 + 0.012
    for (let k = 0; k < whorls; k++) {
      const y = 0.08 + 0.9 * (k / whorls) ** 0.92
      const turn = random() * 6
      for (let i = 0; i < count; i++) {
        const a = ((i + random.range(-0.3, 0.3)) / count) * Math.PI * 2 + turn
        const r = radiusAt(y) * random.range(0.78, 1.12)
        const half = (r * Math.PI * 0.95) / count + 0.012
        const drop = r * random.range(0.28, 0.42)
        const at = (out, side, down) => [Math.sin(a) * r * out + Math.cos(a) * side, y + 0.03 - down, Math.cos(a) * r * out - Math.sin(a) * side]
        const [root, tip, middle] = [at(0, 0, 0), at(1, 0, drop), at(0.62, 0, drop * 0.42)]
        const [left, right] = [at(0.6, -half, drop * 0.75), at(0.6, half, drop * 0.75)]
        position.push(...root, ...left, ...middle, ...root, ...middle, ...right, ...left, ...tip, ...middle, ...middle, ...tip, ...right)
      }
    }
    // The core stops the view through the gaps between the boughs.
    const cone = (radius, y0, y1) => {
      for (let i = 0; i < 6; i++) {
        const [a, b] = [(i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2]
        position.push(Math.sin(a) * radius, y0, Math.cos(a) * radius, Math.sin(b) * radius, y0, Math.cos(b) * radius, 0, y1, 0)
      }
    }
    cone(0.27, 0.1, 0.94)
    const boughs = position.length
    cone(0.03, -0.02, 0.5)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geometry.computeVertexNormals()
    paint(geometry, NEEDLES)
    for (let i = boughs; i < position.length; i++) geometry.attributes.color.array[i] = BARK[i % 3]
    geometry.setAttribute('toFar', new THREE.Float32BufferAttribute(new Float32Array(position.length), 3))
    return geometry
  }
  return { near: shape(24, 11), far: shape(9, 7), height: 1, crown: 1 }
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

const BARE = 3

/** The seed is the position, so a tree does not depend on the order in which tiles load. */
function plant({ x, y, z, height, crown, conifer }, variants) {
  const random = rng(Math.imul(Math.round(x * 100), 73856093) ^ Math.imul(Math.round(z * 100), 19349663))
  const dummy = new THREE.Object3D()
  const variant = conifer ? BARE : Math.floor(random() * BARE)
  const unit = variants[variant]
  dummy.position.set(x, y, z)
  dummy.rotation.y = random() * 6.3
  // The laser scan often joins the crowns of neighbours, so the width stays near the usual shape.
  const tall = height / unit.height
  const wide = Math.max(tall * 0.7, Math.min(tall * 1.25, crown / unit.crown))
  const spruce = Math.max(height * 0.24, Math.min(height * 0.45, crown))
  if (conifer) dummy.scale.set(spruce, height, spruce)
  else dummy.scale.set(wide, tall, wide)
  dummy.updateMatrix()
  return { variant, position: dummy.position, matrix: dummy.matrix, level: -1 }
}

export const createTreeMaterial = (field) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), field, {
  ...TREE_SHAPE,
  surface: /* glsl */ `
    float up = inverseTransformDirection( normal, viewMatrix ).y;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.79, 0.88 ), smoothstep( 0.25, 0.7, up + 0.5 * ( fbm( vWPos.xz * 4.0 + vWPos.y * vec2( 3.1, -2.3 ) ) - 0.5 ) ) );
  `,
})

/**
 * Trees in groups that can be loaded and removed, for example one group per map tile.
 * All groups share one mesh for each kind of tree and level, because a mesh for every
 * tile took an eighth of the draw calls. Only trees of the groups in view are drawn.
 */
export class Trees {
  variants = [...[3, 8, 21].map(bareTree), conifer(5)]
  groups = new Map()
  frustum = new THREE.Frustum()
  projection = new THREE.Matrix4()

  constructor(scene, material, capacity = 6000) {
    this.meshes = this.variants.map(({ near, far }) => [near, far].map((geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, capacity)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.count = 0
      mesh.visible = false
      return mesh
    }))
    scene.add(...this.meshes.flat())
  }

  /** Each tree is { x, y, z, height, crown, conifer }. The trees appear at the next `update`. */
  add(key, spots) {
    const trees = spots.map((spot) => plant(spot, this.variants))
    const sphere = new THREE.Sphere().setFromPoints(trees.map((t) => t.position))
    sphere.radius += Math.max(0, ...spots.map((s) => Math.max(s.height, s.crown)))
    this.groups.set(key, { trees, sphere, inView: false })
    this.changed = true
  }

  remove(key) {
    this.changed = this.groups.delete(key) || this.changed
  }

  /** Without a camera the trees on all sides are drawn. */
  update(eye, camera) {
    if (camera) {
      camera.updateMatrixWorld()
      this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    }
    for (const group of this.groups.values()) {
      const inView = !camera || this.frustum.intersectsSphere(group.sphere)
      this.changed ||= inView !== group.inView
      group.inView = inView
      if (!inView) continue
      for (const t of group.trees) {
        const level = levelAt(t.position.distanceTo(eye))
        this.changed ||= level !== t.level
        t.level = level
      }
    }
    if (this.changed) this.write()
    this.changed = false
  }

  write() {
    const meshes = this.meshes.flat()
    for (const mesh of meshes) mesh.count = 0
    for (const { trees, inView } of this.groups.values()) {
      if (inView) for (const { variant, level, matrix } of trees) if (level >= 0) {
        const mesh = this.meshes[variant][level]
        mesh.setMatrixAt(mesh.count++, matrix)
      }
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
      mesh.instanceMatrix.needsUpdate = mesh.visible
    }
  }
}
