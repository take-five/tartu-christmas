import * as THREE from 'three'
import { rng } from '../random.js'
import { due, restOf } from '../render/rare.js'
import { GARLANDS, RINK, TREE, heading, place } from '../square/layout.js'
import { linger } from './linger.js'
import { advance, createMotion } from './playback.js'
import { pointOn, walkable } from './network.js'
import { clearOf } from './obstacles.js'
import { isIn } from './share.js'
import { Skaters } from './skaters.js'
import { Strollers, neighbours } from './strollers.js'

// Closed walking loops in (u, v). They go around the rink and the tree and past the glass houses.
const LOOPS = [
  [[42, -2.4], [62, -2.6], [62, 1.6], [42, 2.2]],
  [[34, -5.5], [62, -6.8], [80, -7.6], [84, -1], [82, 5], [70, 5.9], [54, 3.2], [34, 2.4]],
  [[-29.2, -12.4], [10, -12.6], [19, -9], [19, 4], [10, 12], [-29, 13.6], [-29.2, 0]],
  [[112, 4], [92, 7.4], [81, 6.6], [82, 2], [94, 0], [112, -3]],
  [[4, -9], [19, -6.5], [36, -5], [36, 2], [20, 3], [4, 8]],
  [[128, -6], [100, -9.4], [80, -11], [50, -14.6], [-26, -15], [-10, -13], [40, -9.4], [62, -6.6], [100, -8]],
]

export const STANDERS = [
  // Around the tree, most of them look up at it or read the letters.
  ...[[77.6, -4.4], [78.1, -0.4], [77.4, 1.6], [63.6, -3], [62.5, -0.4], [69.5, -7.2], [72.5, 5.2], [64.4, 3.4]].map(([u, v], i) => ({ u, v, facing: [TREE.u, TREE.v], mood: i % 3 === 1 ? 4 : 3 })),
  // At the fronts of the glass houses.
  ...[[45, 4.6], [46.2, 4.2], [18.6, 7.6], [20.4, 7.4], [58.3, -7.9], [59.4, -7.7], [59.7, 5.9], [61, 6], [87.6, -2.6], [88.9, -2.5]].map(([u, v], i) => ({ u, v, facing: [u, i > 3 && i < 6 || i > 7 ? v - 8 : v + 8], mood: i % 2 ? 4 : 2 })),
  // They look at the garlands.
  ...[[29.4, 3.2], [22.4, 4.3]].map(([u, v]) => ({ u, v, facing: [GARLANDS.u, GARLANDS.v], mood: 3 })),
  // Groups that talk and drink.
  ...[[80, 3.4], [89, 2.4], [39, 4.6], [100, -3.2], [9, 9.2], [10, -9.4]].flatMap(([u, v], g) => [0, 1, 2].slice(0, 2 + (g % 2)).map((k) => {
    const a = (k / (2 + (g % 2))) * Math.PI * 2 + g
    return { u: u + Math.cos(a) * 0.62, v: v + Math.sin(a) * 0.62, facing: [u, v], mood: [1, 2, 1][k], group: g }
  })),
  // At the boards of the rink.
  ...[[-22, -11], [-20.8, -11.6], [-17, 12.4], [-24, 10.6]].map(([u, v]) => ({ u, v, facing: [RINK.u, RINK.v], mood: 0 })),
]

const LOOP_WIDTH = 3

/** Closed lines through the points of the loops, as walkable paths between the obstacles of the square. */
function loopPaths(free, walk) {
  return LOOPS.flatMap((loop) => {
    const curve = new THREE.CatmullRomCurve3(loop.map(([u, v]) => new THREE.Vector3(...place(u, v))), true, 'centripetal')
    const line = curve.getSpacedPoints(Math.round(curve.getLength())).map((p) => [p.x, p.y])
    return walkable({ kind: 'pedestrian', width: LOOP_WIDTH, line }, { free, walk })
  })
}

/** The people on the square: walkers on loops, standers, vendors and skaters. */
export class Crowd {
  people = []

  /** `walk(x, z, fromY)` also knows the steps of the rink, and `ice` is the height of its ice. `share` is the part of the visitors that comes. Those whom the player does not see move once in `rare` seconds, see render/rare.js. Nobody moves where `isStill(x, z)` is true. `standers` and `body`, half of the width of a walker, are for a world with other figures. */
  constructor({ vendors, colliders, ground = () => 0, walk = ground, ice = 0.07, share = 1, rare = 0, isStill = () => false, standers = STANDERS, body }, cast) {
    const random = rng(2026)
    Object.assign(this, { ground, ice, rare, isStill: () => false })
    const spawn = (extra, who) => {
      const p = cast.choose(extra, who)
      const person = { ...p, seed: random(), motion: createMotion(p.acts.idle, random() * (p.character.clips[p.acts.idle].duration ?? 1)), x: 0, y: 0, z: 0, heading: 0, ...extra }
      this.people.push(person)
      return person
    }

    for (const { u, v, facing, mood, group } of standers.filter(({ group }, i) => isIn(group ?? i, share))) {
      const [x, z] = place(u, v)
      spawn({ kind: 'stand', x, z, facing: heading(facing[0] - u, facing[1] - v), act: ['idle', 'drink', 'talk', 'idle', 'idle'][mood], circle: group ?? null })
    }
    for (const { position: [x, y, z], angle } of vendors) {
      const vendor = spawn({ kind: 'stand', x, y, z, facing: angle, turns: 0.3, act: 'serve', raised: y }, { adult: true, carries: false })
      if (vendor.character.hasApron) vendor.look = { ...vendor.look, apron: true }
    }
    this.skaters = new Skaters({ spawn, random, ice, share })

    this.strollers = new Strollers({ paths: loopPaths(clearOf(colliders, body), walk), walk, random })
    for (const edge of this.strollers.network.edges) {
      const count = Math.round((edge.length / 13) * share)
      for (let k = 0; k < count; k++) {
        const s = ((k + random() * 0.5) / count) * edge.length
        this.people.push({ ...this.strollers.create(cast.choose(pointOn(edge, s)), edge, s), kind: 'walk' })
      }
    }
    this.update(0, 0, { x: 1e6, z: 1e6 })
    this.isStill = isStill
  }

  /** `others` are people whom this crowd does not move, but walks around. `isHidden` tells that houses hide the square. */
  update(t, dt, player, others = [], isHidden = false) {
    const moving = this.people.filter((p) => !this.isStill(p.x, p.z))
    if (!moving.length) return
    const near = neighbours([...this.people, ...others])
    for (const p of moving) {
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
    linger(p, p.act, dt)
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
