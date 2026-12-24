import * as THREE from 'three'
import { rng } from '../random.js'
import { due, restOf } from '../render/rare.js'
import { FOUNTAIN, RINK, TREE, heading, place } from '../square/layout.js'
import { advance, createMotion, play } from './playback.js'
import { pointOn, walkable } from './network.js'
import { clearOf } from './obstacles.js'
import { isIn } from './share.js'
import { Skaters } from './skaters.js'
import { Strollers, neighbours } from './strollers.js'

// Closed walking loops in (u, v). They go around the rink, the tree and between the stalls.
const LOOPS = [
  [[42, -1.6], [82, -1.4], [84, 0.8], [42, 0.8]],
  [[34, -8.5], [96, -10.2], [118, -4], [96, 0], [84, -0.6], [46, -0.6], [34, -4.5]],
  [[-29.2, -12.4], [20, -12.6], [36, -9], [36, 9], [20, 12], [-29, 13.6], [-29.2, 0]],
  [[112, 4], [92, 7.4], [36, 10.4], [32, 0], [44, -0.2], [84, 0], [112, -3]],
  [[4, -9], [19, -6.5], [33, -6], [33, 6], [19, 6.5], [4, 8]],
  [[128, -6], [100, -9.4], [40, -11.4], [-26, -15], [-10, -13], [40, -9.8], [100, -7]],
]

export const STANDERS = [
  // Around the tree, most of them look up at it.
  ...[[32, -2.2], [32.6, 0.8], [31.4, 2.3], [17.4, -2], [17, 0.6], [24, -7.4], [27, 7.2], [31, -4.4]].map(([u, v], i) => ({ u, v, facing: [TREE.u, TREE.v], mood: i % 3 === 1 ? 4 : 3 })),
  // Queues at the counters.
  ...[[51.3, -4.2], [52.2, -3.8], [57, -4.1], [63.5, -3.9], [69.2, -3.8], [74.6, -3.7], [75.7, -3.5]].map(([u, v], i) => ({ u, v, facing: [u, -8], mood: i % 2 ? 4 : 2 })),
  ...[[51, 3.2], [57.4, 3.0], [58.3, 2.8], [63, 2.9], [69.6, 2.7], [74.9, 2.6]].map(([u, v], i) => ({ u, v, facing: [u, 8], mood: i % 2 ? 0 : 2 })),
  // Groups that talk and drink.
  ...[[80, 3.4], [89, 2.4], [42, 1.9], [100, -3.2], [9, 9.2], [10, -9.4]].flatMap(([u, v], g) => [0, 1, 2].slice(0, 2 + (g % 2)).map((k) => {
    const a = (k / (2 + (g % 2))) * Math.PI * 2 + g
    return { u: u + Math.cos(a) * 0.62, v: v + Math.sin(a) * 0.62, facing: [u, v], mood: [1, 2, 1][k], group: g }
  })),
  // At the boards of the rink.
  ...[[-22, -11], [-20.8, -11.6], [-17, 12.4], [-24, 10.6]].map(([u, v]) => ({ u, v, facing: [RINK.u, RINK.v], mood: 0 })),
]

const LOOP_WIDTH = 3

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

  /** `walk(x, z, fromY)` also knows the steps of the rink, and `ice` is the height of its ice. `share` is the part of the visitors that comes. Those whom the player does not see move once in `rare` seconds, see render/rare.js. */
  constructor({ vendors, colliders, ground = () => 0, walk = ground, ice = 0.07, share = 1, rare = 0 }, cast) {
    const random = rng(2026)
    Object.assign(this, { ground, ice, rare })
    const spawn = (extra, who) => {
      const p = cast.choose(extra, who)
      const person = { ...p, seed: random(), motion: createMotion(p.acts.idle, random()), x: 0, y: 0, z: 0, heading: 0, ...extra }
      this.people.push(person)
      return person
    }

    for (const { u, v, facing, mood } of STANDERS.filter(({ group }, i) => isIn(group ?? i, share))) {
      const [x, z] = place(u, v)
      spawn({ kind: 'stand', x, z, facing: heading(facing[0] - u, facing[1] - v), act: ['idle', 'drink', 'talk', 'idle', 'idle'][mood] })
    }
    for (const { position: [x, y, z], angle } of vendors) spawn({ kind: 'stand', x, y, z, facing: angle, turns: 0.3, act: 'serve', raised: y }, { adult: true, carries: false })
    this.skaters = new Skaters({ spawn, random, ice, share })

    this.strollers = new Strollers({ paths: loopPaths(colliders, walk), walk, random })
    for (const edge of this.strollers.network.edges) {
      const count = Math.round((edge.length / 13) * share)
      for (let k = 0; k < count; k++) {
        const s = ((k + random() * 0.5) / count) * edge.length
        this.people.push({ ...this.strollers.create(cast.choose(pointOn(edge, s)), edge, s), kind: 'walk' })
      }
    }
    this.update(0, 0, { x: 1e6, z: 1e6 })
  }

  /** `others` are people whom this crowd does not move, but walks around. `isHidden` tells that houses hide the square. */
  update(t, dt, player, others = [], isHidden = false) {
    const near = neighbours([...this.people, ...others])
    for (const p of this.people) {
      const time = due(p, dt, isHidden ? this.rare : restOf(p, this.rare))
      if (time !== null) this[p.kind](p, t, time, player, near)
    }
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

  skate(p, t, dt, player) {
    this.skaters.skate(p, dt, player)
  }

  rest(p, t, dt) {
    this.skaters.rest(p, dt)
  }

  put(p, x, z, raised = 0) {
    Object.assign(p, { x, z, y: this.ground(x, z) + raised })
  }
}
