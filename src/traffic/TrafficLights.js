import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { LAMP, POST, buildPost } from './posts.js'

/** Poles beyond this distance are not drawn. */
const REACH = 330
const TOUCH = 6
const [LOOK, FLASH] = [0.2, 0.9]
/** Which lamps are on for each light: [red, amber, green]. */
const CARS = { red: [1, 0, 0], ready: [1, 1, 0], amber: [0, 1, 0], green: [0, 0, 1] }
const PEOPLE = { stop: [1, 0, 0], walk: [0, 0, 1] }

function createMaterial(field) {
  return lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), field, {
    vertexPars: 'attribute vec4 part;\nattribute vec3 lights;\nvarying float vLamp;\nvarying vec3 vLights;',
    vertex: 'vLamp = part.x; vLights = lights;',
    pars: 'varying float vLamp;\nvarying vec3 vLights;',
    emissive: /* glsl */ `
      int lamp = int( vLamp + 0.5 );
      if ( lamp == ${LAMP.red} ) totalEmissiveRadiance += vec3( 1.0, 0.012, 0.006 ) * 1.7 * vLights.x + vec3( 0.02, 0.001, 0.001 );
      if ( lamp == ${LAMP.amber} ) totalEmissiveRadiance += vec3( 1.0, 0.33, 0.015 ) * 1.9 * vLights.y + vec3( 0.016, 0.008, 0.001 );
      if ( lamp == ${LAMP.green} ) totalEmissiveRadiance += vec3( 0.02, 1.0, 0.36 ) * 1.8 * vLights.z + vec3( 0.001, 0.014, 0.008 );`,
  })
}

/** The poles with traffic lights around the player. */
export class TrafficLights {
  group = new THREE.Group()
  next = 0

  constructor({ plans, signals, field, terrain }) {
    Object.assign(this, { signals, terrain })
    this.posts = plans.flatMap(({ posts }, plan) => posts.map(([x, z, angle, kind, stage]) => ({ x: x / 10, z: z / 10, angle: angle / 100, kind, gate: { plan, stage } })))
    const material = createMaterial(field)
    this.meshes = Object.values(POST).map((kind) => {
      const most = this.posts.filter((p) => p.kind === kind).length
      const geometry = buildPost(kind)
      geometry.setAttribute('lights', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, most) * 3), 3).setUsage(THREE.DynamicDrawUsage))
      return Object.assign(new THREE.InstancedMesh(geometry, material, Math.max(1, most)), { count: 0, visible: false, frustumCulled: false })
    })
    this.group.add(...this.meshes)
  }

  #lamps({ kind, gate }, t) {
    const isOn = (t / FLASH) % 1 < 0.5
    if (kind === POST.walk) {
      const light = this.signals.walk(gate)
      return light === 'flash' ? [0, 0, isOn ? 1 : 0] : PEOPLE[light]
    }
    const light = this.signals.light(gate)
    return light === 'flash' ? [0, 0, isOn ? 1 : 0] : CARS[light]
  }

  update(t, { x, z }) {
    if (t < this.next && t > this.next - 1) return
    this.next = t + LOOK
    for (const mesh of this.meshes) mesh.count = 0
    for (const post of this.posts) {
      if (Math.abs(post.x - x) > REACH || Math.abs(post.z - z) > REACH) continue
      const mesh = this.meshes[post.kind]
      const i = mesh.count++
      // The model shines towards -z.
      turn.makeRotationY(-post.angle - Math.PI / 2).setPosition(post.x, this.terrain.ground(post.x, post.z), post.z)
      mesh.setMatrixAt(i, turn)
      mesh.geometry.attributes.lights.setXYZ(i, ...this.#lamps(post, t))
    }
    for (const mesh of this.meshes) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.lights.needsUpdate = true
    }
  }

  collidersAround(x, z) {
    return this.posts.filter((p) => Math.abs(p.x - x) < TOUCH && Math.abs(p.z - z) < TOUCH).map((p) => ({ x: p.x, z: p.z, r: 0.1 }))
  }
}

const turn = new THREE.Matrix4()
