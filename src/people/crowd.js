import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lit } from '../light/LightField.js'
import { rng } from '../random.js'
import { FOUNTAIN, RINK, TREE, heading, place } from '../square/layout.js'
import { bodyGeometry, createPerson, randomLook } from './body.js'
import { advance, createMotion, play } from './playback.js'
import { pointOn, walkable } from './network.js'
import { clearOf } from './obstacles.js'
import { embrace } from './poses.js'
import { Strollers, neighbours } from './strollers.js'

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
  ...[[-22, -11], [-20.8, -11.6], [-17, 12.4], [-24, 10.6]].map(([u, v]) => ({ u, v, facing: [RINK.u, RINK.v], mood: 0 })),
]

const LOOP_WIDTH = 3
const SKATERS = 13
/** Skaters slow down when somebody is this close in front of them. */
const SKATE_GAP = 2.2

/** Closed lines through the points of the loops, as walkable paths between the obstacles of the square. */
function loopPaths(colliders, walk) {
  return LOOPS.flatMap((loop) => {
    const curve = new THREE.CatmullRomCurve3(loop.map(([u, v]) => new THREE.Vector3(...place(u, v))), true, 'centripetal')
    const line = curve.getSpacedPoints(Math.round(curve.getLength())).map((p) => [p.x, p.y])
    return walkable({ kind: 'pedestrian', width: LOOP_WIDTH, line }, { free: clearOf(colliders), walk })
  })
}

/** The people on the square: walkers on loops, standers, vendors and skaters. */
export class Crowd {
  people = []

  /** `walk(x, z, fromY)` also knows the steps of the rink, and `ice` is the height of its ice. */
  constructor({ vendors, colliders, ground = () => 0, walk = ground, ice = 0.07 }, cast) {
    const random = rng(2026)
    Object.assign(this, { ground, ice })
    const spawn = (extra, who) => {
      const p = cast.choose(extra, who)
      const person = { ...p, seed: random(), motion: createMotion(p.acts.idle, random()), x: 0, y: 0, z: 0, heading: 0, ...extra }
      this.people.push(person)
      return person
    }

    for (const { u, v, facing, mood } of STANDERS) {
      const [x, z] = place(u, v)
      spawn({ kind: 'stand', x, z, facing: heading(facing[0] - u, facing[1] - v), act: ['idle', 'drink', 'talk', 'idle', 'idle'][mood] })
    }
    for (const { position: [x, y, z], angle } of vendors) spawn({ kind: 'stand', x, y, z, facing: angle, turns: 0.3, act: 'serve', raised: y }, { adult: true, carries: false })
    this.skaters = Array.from({ length: SKATERS }, (_, k) => {
      const [ring, a] = [random.range(0.56, 0.88), ((k + random() * 0.4) / SKATERS) * Math.PI * 2]
      const [x, z] = place(RINK.u + Math.cos(a) * RINK.ru * ring, RINK.v + Math.sin(a) * RINK.rv * ring)
      return spawn({ kind: 'skate', ring, a, x, z, pace: random.range(1.7, 3.6), speed: 0 }, { adult: true, carries: false })
    })

    this.strollers = new Strollers({ paths: loopPaths(colliders, walk), walk, random })
    for (const edge of this.strollers.network.edges) {
      const count = Math.round(edge.length / 13)
      for (let k = 0; k < count; k++) {
        const s = ((k + random() * 0.5) / count) * edge.length
        this.people.push({ ...this.strollers.create(cast.choose(pointOn(edge, s)), edge, s), kind: 'walk' })
      }
    }
    this.update(0, 0, { x: 1e6, z: 1e6 })
  }

  update(t, dt, player) {
    const near = neighbours(this.people)
    for (const p of this.people) this[p.kind](p, t, dt, player, near)
  }

  walk(p, t, dt, player, near) {
    this.strollers.step(p, dt, player, near(p))
  }

  stand(p, t, dt) {
    this.put(p, p.x, p.z, p.raised)
    p.heading = p.facing + (p.turns ?? 0) * Math.sin(t * 0.2 + p.seed * 9)
    play(p.motion, p.acts[p.act])
    advance(p.motion, p.character.clips, dt, 0)
    // The recorded person leans over a low table. Half of the standing pose lifts the vendor to the counter.
    if (p.act === 'serve') Object.assign(p.motion, { from: p.acts.idle, fade: 0.5 })
  }

  skate(p, t, dt) {
    const [ru, rv] = [RINK.ru * p.ring, RINK.rv * p.ring]
    const along = heading(-Math.sin(p.a) * ru, Math.cos(p.a) * rv)
    p.speed += (Math.min(p.pace, this.#room(p, along)) - p.speed) * Math.min(1, dt * 4)
    p.a += (p.speed * dt) / Math.hypot(ru * Math.sin(p.a), rv * Math.cos(p.a))
    const [x, z] = place(FOUNTAIN.u + Math.cos(p.a) * ru, FOUNTAIN.v + Math.sin(p.a) * rv)
    Object.assign(p, { x, z, y: this.ice + 0.01 })
    p.heading = along + Math.sin(t * 1.9 + p.seed * 6) * 0.14
    play(p.motion, p.acts.skate)
    advance(p.motion, p.character.clips, dt, (p.speed * dt) / p.scale)
  }

  /** The speed at which a skater does not run into the next one. */
  #room(p, along) {
    const [fx, fz] = [Math.sin(along), Math.cos(along)]
    let speed = Infinity
    for (const q of this.skaters) {
      const [dx, dz] = [q.x - p.x, q.z - p.z]
      const front = dx * fx + dz * fz
      if (q === p || front <= 0 || front > SKATE_GAP || Math.abs(dz * fx - dx * fz) > 0.8) continue
      speed = Math.min(speed, q.speed * Math.max(0, (front - 0.8) / (SKATE_GAP - 0.8)))
    }
    return speed
  }

  put(p, x, z, raised = 0) {
    Object.assign(p, { x, z, y: this.ground(x, z) + raised })
  }
}

/** "Kissing Students", the bronze group in the fountain, under their umbrella. */
export function addKissingStudents(ctx, scene, floor) {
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
    mesh.position.set(x + Math.sin(facing) * 0.17 * side, floor + 1.5, z + Math.cos(facing) * 0.17 * side)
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
  umbrella.position.set(x, floor + 3.42, z)
  umbrella.castShadow = true
  scene.add(umbrella)
  ctx.metal.add(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 8), new THREE.Matrix4().makeTranslation(x, floor + 3.5, z), rgb('#4a4636'))
}
