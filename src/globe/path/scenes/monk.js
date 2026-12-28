import * as THREE from 'three'
import { FeltPuppet } from '../../felt/heroes/FeltPuppet.js'
import { sender } from '../../felt/heroes/sender.js'
import { Joints } from '../../places/bones.js'
import { Shine } from '../../places/Shine.js'
import { MONK_REST } from './bones.js'

/** The pillars between the nave and its north side, [x, z] of their middle. The ghost lives behind them. */
export const PILLARS = [[-452.45, -24], [-446.85, -23.75], [-441.2, -23.45], [-458.05, -24.25]]
/** Where it is from the middle of its pillar, [x, z]: behind it, and beside it, where it looks out. The ring of the dancers stays free. */
export const [BEHIND, BESIDE] = [[0, -1.65], [1.5, -0.9]]
/** Half of its robe with the sleeves, in metres. */
export const WIDE = 0.56
/** A player nearer than this makes it hide, and it comes out only at a pillar that is farther away. */
export const [SHY, SAFE] = [6.2, 7.5]
/** Seconds: behind the pillar, the way out, the time beside it, and the way back, which is quick when somebody comes. */
const [HIDDEN, OUT, STAYS, BACK, FLEES] = [1.6, 1.5, 8, 1.3, 0.4]
const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** Where the ghost is and why, as numbers. `out` is 0 behind the pillar and 1 beside it. */
export class Shy {
  constructor() {
    Object.assign(this, { k: 1, side: 1, stage: 'hidden', clock: 0, out: 0, visits: 0 })
  }

  distance(k, { x, z }) {
    return Math.hypot(PILLARS[k][0] - x, PILLARS[k][1] - z)
  }

  update(dt, player) {
    this.clock += dt
    const near = this.distance(this.k, player)
    if (this.stage === 'hidden') {
      this.out = 0
      if (this.clock < HIDDEN) return
      const free = PILLARS.map((_, k) => k).filter((k) => this.distance(k, player) > SAFE)
      if (!free.length) return
      this.visits++
      // The nearest of the pillars that are far enough, and each second time the one after it.
      free.sort((a, b) => this.distance(a, player) - this.distance(b, player))
      const next = free[this.visits % 2 && free.length > 1 ? 1 : 0]
      this.side = Math.sign(player.x - PILLARS[next][0]) || 1
      Object.assign(this, { k: next, stage: 'out', clock: 0 })
    } else if (this.stage === 'out') {
      this.out = Math.min(1, this.out + dt / OUT)
      if (near < SHY || this.clock > OUT + STAYS) Object.assign(this, { stage: 'back', clock: 0, isAfraid: near < SHY })
    } else {
      this.out = Math.max(0, this.out - dt / (this.isAfraid ? FLEES : BACK))
      if (!this.out) Object.assign(this, { stage: 'hidden', clock: 0 })
    }
  }

  /** Its place [x, z]. It goes around the corner of the pillar in a bow. */
  get at() {
    const [x, z] = PILLARS[this.k]
    const t = soft(this.out)
    return [x + this.side * (BEHIND[0] + (BESIDE[0] - BEHIND[0]) * Math.sin((t * Math.PI) / 2)), z + BESIDE[1] + (BEHIND[1] - BESIDE[1]) * Math.cos((t * Math.PI) / 2)]
  }
}

/** Its size at a pillar. The model is 1.5 m high. */
const SIZE = 1.25
/** How the cup goes to its mouth, in metres of the model. */
const SIP = [0, 0.235, -0.075]

/** `sips` goes from 0 to 1, and `sways` is how far the robe swings to its side while it floats there. */
export function poseMonk(joints, { sips = 0, sways = 0, time = 0 }) {
  joints.turn('Body')
  joints.turn('Hem', 'Body', [0.07 * Math.sin(time * 1.4), 0, 0.05 * Math.sin(time * 1.1 + 1) - 0.4 * sways])
  joints.turn('Neck', 'Body', [-0.05 * sips, 0, 0])
  joints.turn('Head', 'Neck', [0.08 - 0.16 * sips, 0.06 * Math.sin(time * 0.7) * (1 - sips), 0.09 * Math.sin(time * 0.9) * (1 - sips)])
  joints.turn('Cup', 'Body', [-0.5 * sips, 0, 0], { move: SIP.map((v) => v * sips) })
  for (const [side, k] of [['L', 1], ['R', -1]]) joints.arm(side, 'Body', joints.point('Cup', joints.rest[`${side}Hand`]), new THREE.Vector3(k, -0.7, -0.2))
}

/** Thin clouds that rise from the cup, in one draw call. */
function steam() {
  const uniforms = { time: { value: 0 }, strong: { value: 1 } }
  const { index, attributes } = new THREE.PlaneGeometry(1, 1)
  const geometry = new THREE.InstancedBufferGeometry().setIndex(index)
  geometry.setAttribute('position', attributes.position)
  geometry.setAttribute('uv', attributes.uv)
  geometry.setAttribute('start', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 6 }, (_, i) => i / 6), 1))
  geometry.instanceCount = 6
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float start;
      uniform float time;
      varying vec3 vAt;
      void main() {
        float age = fract( time * 0.28 + start );
        vAt = vec3( uv * 2.0 - 1.0, age );
        float size = length( modelMatrix[ 1 ].xyz ) * ( 0.07 + 0.16 * age );
        vec4 at = viewMatrix * modelMatrix * vec4( 0.035 * sin( age * 6.0 + start * 40.0 ) * age * 2.0, age * 0.42, 0.0, 1.0 );
        at.xy += position.xy * size * vec2( 1.0, 1.35 );
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      uniform float strong;
      varying vec3 vAt;
      void main() {
        float light = max( 0.0, exp( - 3.5 * dot( vAt.xy, vAt.xy ) ) - 0.03 );
        gl_FragColor = vec4( vec3( 0.5, 0.56, 0.64 ) * strong * light * sin( vAt.z * 3.14 ) * 0.3, 1.0 );
      }`,
  })
  return Object.assign(new THREE.Mesh(geometry, material), { frustumCulled: false, renderOrder: 5 })
}

/** A shy ghost of a monk lives in the ruins and drinks tea. It looks out from behind a pillar, hides from a player who comes near, and comes back at another one. It does not sleep like the town, because it is a ghost. */
export const monk = {
  at: [-448, -22],
  sight: 70,
  cast: [],
  prepare(world) {
    const { scene, field } = world
    // It is awake in the frozen ruins too, and its cloth has a weak light.
    const puppet = new FeltPuppet(field, MONK_REST, { monk: Object.keys(MONK_REST) }, { ball: [0.8, 1], spots: 0, prepare: sender(world), glow: { value: new THREE.Vector3(0.3, 0, 1) } })
    const { group } = puppet
    const joints = new Joints(puppet, MONK_REST)
    const cloud = steam()
    group.add(cloud)
    group.rotation.order = 'YXZ'
    const shine = new Shine([0.34, 0.5, 0.72], 1.7)
    scene.add(group, shine.mesh)
    return { ready: puppet.ready, puppet, group, joints, cloud, shine, shy: new Shy(), clock: { time: 0 }, rest: () => { group.visible = shine.mesh.visible = false } }
  },
  play({ isAwake, dt, player, walk, puppet, group, joints, cloud, shine, shy, clock }) {
    clock.time += dt
    const { time } = clock
    shy.update(dt, player)
    const [x, z] = shy.at
    const floor = walk(x, z, 40)
    const t = soft(shy.out)
    const to = Math.atan2(player.x - x, player.z - z)
    puppet.show(Math.hypot(player.x - x, player.z - z) / SIZE)
    group.position.set(x, floor + 0.42 + 0.07 * Math.sin(time * 1.7), z)
    // It leans out to the side first, and then it stands straight.
    group.rotation.set(0.04 * Math.sin(time * 1.1), to, shy.side * 0.32 * Math.sin(t * Math.PI))
    // It becomes small behind its pillar, so that nobody finds it there.
    group.scale.setScalar(SIZE * (0.02 + 0.98 * soft(shy.out * 3)))
    const sip = shy.stage === 'out' ? soft(1 - Math.abs(((shy.clock % 5) - 3.3) / 0.9)) : 0
    poseMonk(joints, { sips: sip, sways: shy.side * 0.4 * Math.sin(t * Math.PI), time })
    cloud.position.copy(joints.point('Cup', joints.rest.Cup)).y += 0.09
    cloud.material.uniforms.time.value = time
    cloud.material.uniforms.strong.value = t * (1 - 0.6 * sip)
    shine.put({ x, y: floor + 1.05, z }, floor, t * (isAwake ? 0.75 : 1))
  },
}
