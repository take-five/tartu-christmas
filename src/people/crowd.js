import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lit } from '../light/LightField.js'
import { rng } from '../random.js'
import { FOUNTAIN, RINK, TREE, heading, place } from '../square/layout.js'
import { bodyGeometry, createPerson, randomLook } from './body.js'
import { embrace, skate, stand, walk } from './poses.js'

const STRIDE = 1.45

// Closed walking loops in (u, v). They go around the rink, the tree and between the stalls.
const LOOPS = [
  [[42, -1.6], [82, -1.4], [84, 0.8], [42, 0.8]],
  [[34, -8.5], [96, -10.2], [118, -4], [96, 0], [84, -0.6], [46, -0.6], [34, -4.5]],
  [[-31, -13], [20, -12.6], [36, -9], [36, 9], [20, 12], [-29, 13.6], [-31, 0]],
  [[112, 4], [92, 7.4], [36, 10.4], [32, 0], [44, -0.2], [84, 0], [112, -3]],
  [[4, -9], [19, -6.5], [33, -6], [33, 6], [19, 6.5], [4, 8]],
  [[128, -6], [100, -9.4], [40, -11.4], [-26, -15], [-10, -13], [40, -9.8], [100, -7]],
]

const STANDERS = [
  // Around the tree, most of them look up at it.
  ...[[32, -2.2], [32.6, 0.8], [31.4, 2.3], [17.4, -2], [17, 0.6], [24, -7.4], [27, 7.2], [31, -4.4]].map(([u, v], i) => ({ u, v, facing: [TREE.u, TREE.v], mood: i % 3 === 1 ? 4 : 3 })),
  // Queues at the counters.
  ...[[51.3, -4.2], [52.2, -3.8], [57, -4.1], [63.5, -3.9], [69.2, -3.8], [74.6, -3.7], [75.7, -3.5]].map(([u, v], i) => ({ u, v, facing: [u, -8], mood: i % 2 ? 4 : 2 })),
  ...[[51, 3.2], [57.4, 3.0], [58.3, 2.8], [63, 2.9], [69.6, 2.7], [74.9, 2.6]].map(([u, v], i) => ({ u, v, facing: [u, 8], mood: i % 2 ? 0 : 2 })),
  // Groups that talk and drink.
  ...[[80, 3.4], [89, 2.4], [42, 1.9], [100, -3.2], [9, 9.2], [10, -9.4]].flatMap(([u, v], g) => [0, 1, 2].slice(0, 2 + (g % 2)).map((k) => {
    const a = (k / (2 + (g % 2))) * Math.PI * 2 + g
    return { u: u + Math.cos(a) * 0.62, v: v + Math.sin(a) * 0.62, facing: [u, v], mood: [1, 2, 1][k] }
  })),
  // At the boards of the rink.
  ...[[-1, -10.2], [0.6, -9], [-3, 10.8], [-24, 10.6]].map(([u, v]) => ({ u, v, facing: [RINK.u, RINK.v], mood: 0 })),
]

function peopleMaterial(field) {
  return lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), field, {
    vertexPars: 'varying vec3 vRest;',
    vertex: 'vRest = position;',
    pars: 'varying vec3 vRest;',
    surface: /* glsl */ `
      // Cloth folds and weave, fixed to the body in its rest pose.
      vec2 q = vec2( atan( vRest.x, vRest.z ) * 2.2, vRest.y * 7.0 );
      float folds = fbm( q * vec2( 1.5, 1.0 ) + vRest.y * 3.0 );
      vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition );
      vec3 g = cross( py, normal ) * dFdx( folds ) + cross( normal, px ) * dFdy( folds );
      float below = 1.0 - step( 1.46, vRest.y );
      normal = normalize( normal - g / max( 1e-6, abs( dot( px, cross( py, normal ) ) ) ) * 0.03 * below );
      diffuseColor.rgb *= mix( 1.0, 0.72 + 0.5 * folds, below );
      diffuseColor.rgb *= 0.94 + 0.12 * hash21( floor( vec2( q.x * 60.0, vRest.y * 260.0 ) ) );
      occlusion = mix( 0.55, 1.0, smoothstep( 0.0, 0.9, vWPos.y - lfGround( vWPos.xz ) ) );
      // Snow settles on shoulders and hats.
      float up = inverseTransformDirection( normal, viewMatrix ).y;
      float dusted = smoothstep( 0.62, 0.95, up ) * step( 1.3, vRest.y ) * step( 0.42, hash21( floor( vRest.xz * 140.0 ) ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.84, 0.92 ), dusted * 0.65 );
    `,
  })
}

export class Crowd {
  people = []

  constructor(ctx, scene) {
    const random = rng(2026)
    const material = peopleMaterial(ctx.field)
    const spawn = (extra, tweak = {}) => {
      const look = { ...randomLook(random), ...tweak }
      const person = createPerson(bodyGeometry(look), material, look.scale)
      person.mesh.frustumCulled = true
      scene.add(person.mesh)
      this.people.push({ ...person, look, seed: random(), ...extra })
    }

    LOOPS.forEach((loop, i) => {
      const curve = new THREE.CatmullRomCurve3(loop.map(([u, v]) => {
        const [x, z] = place(u, v)
        return new THREE.Vector3(x, 0, z)
      }), true, 'centripetal')
      const length = curve.getLength()
      const count = Math.max(3, Math.round(length / 17))
      for (let k = 0; k < count; k++) {
        const pace = random.range(0.85, 1.3)
        const start = random() * length
        const side = random.range(-0.7, 0.7)
        spawn({ kind: 'walk', curve, length, pace, s: start, side, reverse: (k + i) % 2 === 1 })
        // Some people walk in pairs.
        if (random() < 0.35) spawn({ kind: 'walk', curve, length, pace, s: start, side: side + (side > 0 ? -0.65 : 0.65), reverse: (k + i) % 2 === 1 })
      }
    })
    // A bag on a bent arm would stick out sideways.
    for (const s of STANDERS) spawn({ kind: 'stand', ...s }, s.mood === 1 || s.mood === 2 ? { bag: null } : {})
    for (const v of ctx.vendors) spawn({ kind: 'vendor', ...v, mood: 2 }, { child: false, scale: 1, bag: null, hat: random.pick(['santa', 'pompom', 'beanie']) })
    for (let k = 0; k < 13; k++) {
      const ring = random.range(0.56, 0.88)
      spawn({ kind: 'skate', ring, a: random() * Math.PI * 2, pace: random.range(1.7, 3.6) }, { bag: null, cut: random.pick(['puffer', 'parka']) })
    }

    this.shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2), blobMaterial(), this.people.length)
    this.shadows.frustumCulled = false
    this.shadows.renderOrder = 1
    scene.add(this.shadows)
    this.update(0, 0)
  }

  update(t, dt) {
    const m = new THREE.Matrix4()
    this.people.forEach((p, i) => {
      this[p.kind](p, t, dt)
      const { x, y, z } = p.mesh.position
      this.shadows.setMatrixAt(i, m.makeScale(p.look.scale, 1, p.look.scale).setPosition(x, y + 0.022, z))
    })
    this.shadows.instanceMatrix.needsUpdate = true
  }

  walk(p, t, dt) {
    p.s = (p.s + (p.reverse ? -1 : 1) * p.pace * dt + p.length) % p.length
    const u = p.s / p.length
    const at = p.curve.getPointAt(u)
    const dir = p.curve.getTangentAt(u).multiplyScalar(p.reverse ? -1 : 1)
    p.mesh.position.set(at.x + dir.z * p.side, 0, at.z - dir.x * p.side)
    p.mesh.rotation.y = Math.atan2(dir.x, dir.z)
    walk(p.bones, (t * p.pace * Math.PI * 2) / (STRIDE * p.look.scale) + p.seed * 6, p.pace / 1.15)
  }

  stand(p, t) {
    const [x, z] = place(p.u, p.v)
    p.mesh.position.set(x, 0, z)
    p.mesh.rotation.y = heading(p.facing[0] - p.u, p.facing[1] - p.v)
    stand(p.bones, t, p.seed, p.mood)
  }

  vendor(p, t) {
    p.mesh.position.set(...p.position)
    p.mesh.rotation.y = p.angle + 0.3 * Math.sin(t * 0.2 + p.seed * 9)
    stand(p.bones, t, p.seed, p.mood)
  }

  skate(p, t, dt) {
    const [ru, rv] = [RINK.ru * p.ring, RINK.rv * p.ring]
    p.a += (p.pace * dt) / Math.hypot(ru * Math.sin(p.a), rv * Math.cos(p.a))
    const [x, z] = place(FOUNTAIN.u + Math.cos(p.a) * ru, FOUNTAIN.v + Math.sin(p.a) * rv)
    p.mesh.position.set(x, 0.08, z)
    p.mesh.rotation.y = heading(-Math.sin(p.a) * ru, Math.cos(p.a) * rv) + Math.sin(t * 1.9 + p.seed * 6) * 0.14
    skate(p.bones, t * (1.5 + p.pace * 0.25) + p.seed * 6)
  }
}

function blobMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }',
    fragmentShader: 'varying vec2 vUv; void main() { float d = length( vUv - 0.5 ) * 2.0; gl_FragColor = vec4( 0.004, 0.006, 0.012, 0.62 * pow( clamp( 1.0 - d, 0.0, 1.0 ), 1.6 ) ); }',
  })
}

/** "Kissing Students", the bronze group in the fountain, under their umbrella. */
export function addKissingStudents(ctx, scene) {
  const random = rng(1998)
  const bronze = lit(new THREE.MeshStandardMaterial({ color: '#5c5a48', roughness: 0.42, metalness: 0.8 }), ctx.field, {
    surface: /* glsl */ `
      float up = inverseTransformDirection( normal, viewMatrix ).y;
      float cap = smoothstep( 0.45, 0.8, up + 0.3 * ( fbm( vWPos.xz * 9.0 ) - 0.5 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75, 0.8, 0.88 ), cap );
      metalnessFactor *= 1.0 - cap;
    `,
  })
  const [x, z] = place(FOUNTAIN.u, FOUNTAIN.v)
  const facing = heading(0.4, 1)
  const look = { ...randomLook(random), child: false, scarf: null, bag: null, hat: 'none', cut: 'puffer', build: 0.98 }
  for (const him of [true, false]) {
    const { mesh, bones } = createPerson(bodyGeometry({ ...look, cut: him ? 'parka' : 'long', longHair: !him, feminine: !him }), bronze, him ? 1.2 : 1.12)
    const side = him ? -1 : 1
    mesh.position.set(x + Math.sin(facing) * 0.17 * side, 1.5, z + Math.cos(facing) * 0.17 * side)
    mesh.rotation.y = facing + (him ? 0 : Math.PI)
    embrace(bones, him)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  const ribs = 8
  const canopy = new THREE.SphereGeometry(1, ribs * 4, 8, 0, Math.PI * 2, 0, Math.PI * 0.42)
  const p = canopy.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i))
    const r = Math.hypot(p.getX(i), p.getZ(i))
    p.setY(i, p.getY(i) * 0.62 + 0.09 * r * Math.abs(Math.sin((a * ribs) / 2)))
  }
  canopy.computeVertexNormals()
  bronze.side = THREE.DoubleSide
  const umbrella = new THREE.Mesh(canopy.scale(1.2, 1.2, 1.2), bronze)
  umbrella.position.set(x, 3.42, z)
  umbrella.castShadow = true
  scene.add(umbrella)
  ctx.metal.add(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 8), new THREE.Matrix4().makeTranslation(x, 3.5, z), rgb('#4a4636'))
}
