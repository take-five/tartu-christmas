import * as THREE from 'three'
import { rng } from '../../random.js'
import { lit } from '../../light/LightField.js'
import { twigGeometry, twigTexture } from '../../square/twigs.js'

const [right, up, ahead] = Array.from({ length: 3 }, () => new THREE.Vector3())
const basis = new THREE.Matrix4()

/** The matrix of a twig that starts at `at` and points along `way`. `lean` is roughly its upper side. */
export function twigAt(at, way, size, lean = [0, 1, 0]) {
  ahead.set(...way).normalize()
  right.crossVectors(up.set(...lean), ahead)
  if (right.lengthSq() < 1e-4) right.set(1, 0, 0)
  right.normalize()
  up.crossVectors(ahead, right)
  return basis.makeBasis(right, up, ahead).scale(up.setScalar(size)).setPosition(...at).clone()
}

/** Thick fir around a line of points. `open(k, a)` tells where the wood below stays visible: the share of the line and the angle around it. */
export function wrapInFir(points, random, { radius = 0.3, size = [0.4, 0.62], each = 60, open = () => false, side = [0, 0, 1] } = {}) {
  const out = []
  const [a, b] = [new THREE.Vector3(...side), new THREE.Vector3()]
  const long = points.slice(1).map((p, i) => Math.hypot(...p.map((c, k) => c - points[i][k])))
  const total = long.reduce((sum, l) => sum + l, 0)
  let before = 0
  long.forEach((length, i) => {
    const way = new THREE.Vector3(...points[i + 1]).sub(new THREE.Vector3(...points[i])).normalize()
    b.crossVectors(way, a).normalize()
    for (let k = 0, count = Math.round(length * each); k < count; k++) {
      const t = (k + random()) / count
      const turn = random() * Math.PI * 2
      if (open((before + length * t) / total, turn)) continue
      const outwards = a.clone().multiplyScalar(Math.cos(turn)).addScaledVector(b, Math.sin(turn))
      const at = points[i].map((c, j) => c + (points[i + 1][j] - c) * t + outwards.getComponent(j) * radius * random.range(0.35, 1))
      // Branches are bound to a frame with their cut ends hidden, so they point along it and a little away. Their own weight pulls them down.
      const lies = way.clone().multiplyScalar(random.range(0.5, 1) * (random() < 0.5 ? 1 : -1)).addScaledVector(outwards, random.range(0.45, 1.1))
      lies.y -= 0.25
      out.push(twigAt(at, lies.toArray(), random.range(...size), outwards.toArray()))
    }
    before += length
  })
  return out
}

let shared = null
/** All fir branches of the event have one material, so they need one program. */
export function firMaterial(field) {
  return (shared ??= lit(new THREE.MeshStandardMaterial({ map: twigTexture(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.7 }), field, {
    surface: /* glsl */ `
      vec3 upN = inverseTransformDirection( normal, viewMatrix );
      float lumps = vnoise( vWPos.xz * 7.0 + vWPos.y * vec2( 6.0, 5.0 ) );
      float flakes = smoothstep( 0.42, 0.62, lumps ) * smoothstep( 0.15, 0.7, upN.y );
      float cold = 1.0 - awakeAt( vWPos.xz );
      diffuseColor.rgb = mix( diffuseColor.rgb * vec3( 0.95, 1.08, 0.9 ), vec3( 0.36, 0.5, 0.72 ), cold * ( 0.25 + 0.4 * lumps ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.78, 0.9 ), flakes * 0.85 );
      // The branches behind others are darker, and the tips catch the light.
      occlusion = 0.55 + 0.45 * smoothstep( 0.1, 0.9, vMapUv.x );`,
  }))
}

/** From this distance a third of the branches is enough, in metres. */
const [NEAR, SHARE] = [28, 0.36]

/** Fir branches of one place in one draw call. `follow(eye)` leaves out most of them from afar. */
export function firMesh(matrices, field) {
  const mesh = new THREE.InstancedMesh(twigGeometry(), firMaterial(field), matrices.length)
  // Any part of the list has to cover the whole thing.
  const random = rng(6)
  const mixed = matrices.map((m) => [random(), m]).sort((a, b) => a[0] - b[0])
  mixed.forEach(([, m], i) => mesh.setMatrixAt(i, m))
  mesh.computeBoundingSphere()
  const { center, radius } = mesh.boundingSphere
  const follow = ({ x, z }) => { mesh.count = Math.round(matrices.length * (Math.hypot(x - center.x, z - center.z) < NEAR + radius ? 1 : SHARE)) }
  return Object.assign(mesh, { castShadow: true, receiveShadow: true, follow })
}
