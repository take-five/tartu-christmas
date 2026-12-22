import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lit } from '../light/LightField.js'
import { rng } from '../random.js'
import { locate } from '../square/layout.js'
import { inside } from '../geo/polygon.js'

/** Bare winter tree of unit scale, about 8 m high, as one low-poly mesh. */
function bareTree(seed) {
  const random = rng(seed)
  const position = []
  const normal = []
  const index = []
  const limb = (from, dir, length, radius, depth) => {
    const to = from.clone().addScaledVector(dir, length)
    const sides = depth === 0 ? 7 : depth < 3 ? 4 : 3
    const x = new THREE.Vector3(1, 0, 0.3).cross(dir).normalize()
    const z = dir.clone().cross(x)
    const base = position.length / 3
    for (const [p, r] of [[from, radius], [to, radius * 0.62]]) {
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2
        const n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a))
        position.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r)
        normal.push(n.x, n.y, n.z)
      }
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      index.push(base + i, base + sides + i, base + j, base + j, base + sides + i, base + sides + j)
    }
    if (depth >= 6) return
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
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setIndex(index)
  return g
}

export function addTrees(ctx, scene, trees, buildings) {
  const material = lit(new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.95, side: THREE.DoubleSide }), ctx.field, {
    surface: /* glsl */ `
      float up = inverseTransformDirection( normal, viewMatrix ).y;
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.79, 0.88 ), smoothstep( 0.25, 0.7, up ) );
    `,
  })
  const random = rng(31)
  const spots = trees.filter(([x, z]) => {
    const [u, v] = locate(x, z)
    const onSquare = u > -36 && u < 118 && Math.abs(v) < 17
    return !onSquare && Math.hypot(x - 20, z) < 235 && !buildings.some((b) => inside(b.ring, x, z))
  })
  const variants = [3, 8, 21].map(bareTree)
  const dummy = new THREE.Object3D()
  variants.forEach((geometry, k) => {
    const own = spots.filter((_, i) => i % 3 === k)
    const mesh = new THREE.InstancedMesh(geometry, material, own.length)
    own.forEach(([x, z], i) => {
      dummy.position.set(x, 0, z)
      dummy.rotation.y = random() * 6.3
      dummy.scale.setScalar(random.range(0.8, 1.45))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.castShadow = false
    mesh.receiveShadow = true
    scene.add(mesh)
  })
  for (const [x, z] of spots) ctx.colliders.push({ x, z, r: 0.35 })
}

/** The Emajõgi and the arch bridge (Kaarsild) at the end of the square. */
export function addRiver(ctx, scene, iceMaterial) {
  const [a, b] = [new THREE.Vector2(169, -62), new THREE.Vector2(224, -88)]
  const dir = b.clone().sub(a).normalize()
  const river = new THREE.Mesh(new THREE.PlaneGeometry(46, 700).rotateX(-Math.PI / 2), iceMaterial)
  river.position.set((a.x + b.x) / 2, 0.03, (a.y + b.y) / 2)
  river.rotation.y = Math.atan2(-dir.y, dir.x)
  scene.add(river)

  const length = a.distanceTo(b)
  const concrete = rgb('#c8c6bf')
  const deck = (t) => 0.4 + 3.4 * Math.sin(t * Math.PI)
  const arch = (t) => -1 + 9.2 * Math.sin(t * Math.PI) ** 0.9
  const n = [-dir.y, dir.x]
  const at = (t, y, side) => [a.x + dir.x * length * t + n[0] * side, y, a.y + dir.y * length * t + n[1] * side]
  const count = 36
  for (let k = 0; k < count; k++) {
    const [t0, t1] = [k / count, (k + 1) / count]
    ctx.snow.poly([at(t0, deck(t0), -2.4), at(t1, deck(t1), -2.4), at(t1, deck(t1), 2.4), at(t0, deck(t0), 2.4)], [0, 1, 0], rgb('#aeb6c4'))
    for (const s of [-1, 1]) {
      const face = [n[0] * s, 0, n[1] * s]
      ctx.plaster.poly([at(t0, deck(t0) - 0.5, 2.4 * s), at(t1, deck(t1) - 0.5, 2.4 * s), at(t1, deck(t1), 2.4 * s), at(t0, deck(t0), 2.4 * s)], face, concrete)
      for (const [w, sign] of [[2.75, 1], [2.45, -1]]) {
        ctx.plaster.poly([at(t0, arch(t0) - 0.45, w * s), at(t1, arch(t1) - 0.45, w * s), at(t1, arch(t1) + 0.35, w * s), at(t0, arch(t0) + 0.35, w * s)], face.map((c) => c * sign), concrete)
      }
      ctx.snow.poly([at(t0, arch(t0) + 0.35, 2.45 * s), at(t1, arch(t1) + 0.35, 2.45 * s), at(t1, arch(t1) + 0.35, 2.75 * s), at(t0, arch(t0) + 0.35, 2.75 * s)], [0, 1, 0], rgb('#c9d2e0'))
      ctx.bulbs.line([at(t0, arch(t0) + 0.45, 2.7 * s), at(t1, arch(t1) + 0.45, 2.7 * s)], 0.45, [3.6, 4.4, 6], 0.045)
      if (k % 6 === 3) ctx.metal.poly([at(t0, deck(t0), 2.5 * s), at(t0 + 0.004, deck(t0), 2.5 * s), at(t0 + 0.004, arch(t0), 2.6 * s), at(t0, arch(t0), 2.6 * s)], face, rgb('#8b8f94'))
    }
  }
}
