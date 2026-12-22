import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lit } from '../light/LightField.js'
import { locate } from '../square/layout.js'
import { inside } from '../geo/polygon.js'
import { TREE_SHAPE, Trees } from './trees.js'

const TILE = 128

export function addTrees(ctx, scene, trees, buildings) {
  const material = lit(new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.95, side: THREE.DoubleSide }), ctx.field, {
    ...TREE_SHAPE,
    surface: /* glsl */ `
      float up = inverseTransformDirection( normal, viewMatrix ).y;
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.79, 0.88 ), smoothstep( 0.25, 0.7, up ) );
    `,
  })
  const spots = trees.filter(([x, z]) => {
    const [u, v] = locate(x, z)
    const onSquare = u > -36 && u < 118 && Math.abs(v) < 17
    return !onSquare && Math.hypot(x - 20, z) < 235 && !buildings.some((b) => inside(b.ring, x, z))
  })
  const forest = new Trees(scene, material)
  const tiles = Map.groupBy(spots, ([x, z]) => `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`)
  for (const [key, own] of tiles) forest.add(key, own.map(([x, z]) => [x, 0, z]))
  for (const [x, z] of spots) ctx.colliders.push({ x, z, r: 0.35 })
  return forest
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
