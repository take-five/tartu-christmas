import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { Wearer } from '../../../scenes/wear/Wearer.js'
import { NEIGHBOURS } from '../../festive/streets.js'
import { Shine } from '../../places/Shine.js'
import { act, face } from '../figures.js'

/** Seconds: both look at their own fir, then at the other one, walk there, take the bauble, walk back, meet, walk on, and hang it on the own fir. */
const TIMES = { admire: 3, envy: 1.8, sneak: 6, take: 1.4, back: 3, meet: 2.8, home: 3, hang: 1.5 }
const ROUND = Object.values(TIMES).reduce((a, b) => a + b)
const startOf = (name) => Object.keys(TIMES).slice(0, Object.keys(TIMES).indexOf(name)).reduce((sum, key) => sum + TIMES[key], 0)
/** The town is frozen in the moment when the two meet, because it shows the joke. */
const FROZEN = startOf('meet') + 1
/** The bauble is far larger than the others, so the player sees from the street who has it. */
const BIG = 0.29
/** Metres from the middle of a fir to who stands before it, the height of the best bauble, and half the way between the two when they meet. */
const [BEFORE, HANGS, APART] = [1.3, 1.12, 1.08]

/** One moment without a state: the stage, its share from 0 to 1, and for each bauble who holds it or on which fir it hangs. */
export function roundAt(seconds) {
  const round = Math.floor(seconds / ROUND)
  let left = seconds - round * ROUND
  let stage = 'hang'
  for (const [name, long] of Object.entries(TIMES)) {
    stage = name
    if (left < long) break
    left -= long
  }
  const share = Math.min(1, left / TIMES[stage])
  // In each round both baubles change their owner.
  const owner = (bauble) => (bauble + round) % 2
  const isCarried = ['back', 'meet', 'home'].includes(stage) || (stage === 'take' && share > 0.5) || (stage === 'hang' && share < 0.5)
  const isHome = stage === 'hang' && share >= 0.5
  const baubles = [0, 1].map((k) => (isCarried ? `hand ${1 - owner(k)}` : `tree ${isHome ? 1 - owner(k) : owner(k)}`))
  return { round, stage, share, clock: left, baubles }
}

const ENDS = NEIGHBOURS.map(({ at: [x, z], out: [ox, oz] }) => [x + ox * BEFORE, z + oz * BEFORE])
const LONG = Math.hypot(ENDS[1][0] - ENDS[0][0], ENDS[1][1] - ENDS[0][1])
const WAY = [0, 1].map((k) => (ENDS[1][k] - ENDS[0][k]) / LONG)
/** From the houses to the street, across the way. */
const OUT = [-WAY[1], WAY[0]]
const TO_TREE = NEIGHBOURS.map(({ out: [ox, oz] }) => Math.atan2(-ox, -oz))
const smooth = (t) => t * t * (3 - 2 * t)

/** Where one of the two is, [metres on the way from the first fir, metres to the street]. The first one passes on the side of the street. */
function placeOf(who, { stage, share }) {
  const aside = (t) => (who ? -0.55 : 0.8) * Math.sin(Math.PI * t)
  // Metres from the own fir.
  const [far, side] = {
    admire: [0, 0], envy: [0, 0], sneak: [LONG * share, aside(share)], take: [LONG, 0],
    back: [LONG - (LONG / 2 - APART) * share, 0], meet: [LONG / 2 + APART, 0],
    home: [(LONG / 2 + APART) * (1 - share), share < 0.75 ? aside(share / 0.75) : 0], hang: [0, 0],
  }[stage]
  const s = who ? LONG - far : far
  return [ENDS[0][0] + WAY[0] * s + OUT[0] * side, ENDS[0][1] + WAY[1] * s + OUT[1] * side]
}

/** A bauble of glass with a band of stars and a gold cap, with the radius 1. */
function bauble([colour, second]) {
  const builder = new MeshBuilder()
  const [GOLD, own, other] = ['#e2a83c', colour, second].map(rgb)
  const one = new THREE.Matrix4()
  builder.add(new THREE.SphereGeometry(1, 24, 16), one, own.map((c) => c * 1.7))
  for (const [y, r] of [[0.34, 0.965], [-0.34, 0.965]]) builder.add(new THREE.TorusGeometry(r, 0.05, 6, 28).rotateX(Math.PI / 2).translate(0, y, 0), one, GOLD)
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2
    builder.add(new THREE.OctahedronGeometry(0.17), new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeScale(1, 1.25, 0.5).setPosition(0, 0, 0.98)), other.map((c) => c * 1.5))
  }
  builder.add(new THREE.CylinderGeometry(0.2, 0.25, 0.24, 12).translate(0, 1.06, 0), one, GOLD)
  builder.add(new THREE.TorusGeometry(0.14, 0.035, 5, 12).translate(0, 1.28, 0), one, GOLD)
  return builder
}

/** Two neighbours decorate their firs. Each likes the best bauble of the other one more, and both take it at the same time. */
export const neighbours = {
  at: [ENDS[0][0] + WAY[0] * LONG / 2, ENDS[0][1] + WAY[1] * LONG / 2],
  sight: 90,
  cast: [['m3'], ['w6']].map((ids, k) => ({ ids, at: placeOf(k, roundAt(FROZEN)), to: ENDS[k] })),
  prepare({ scene, materials }) {
    const balls = NEIGHBOURS.map(({ toys }) => Object.assign(bauble(toys).mesh(materials.paint), { castShadow: true }))
    const lights = [[0.35, 0.6, 1], [1, 0.32, 0.22]].map((colour) => new Shine(colour, 0.75))
    const all = [...balls, ...lights.map(({ mesh }) => mesh)]
    scene.add(...all)
    return { balls, lights, state: { stage: null }, rest: () => { for (const mesh of all) mesh.visible = false } }
  },
  play({ figures, seconds, isAwake, dt, walk, wake, balls, lights, state }) {
    const now = roundAt(FROZEN + seconds)
    const { stage, share, clock } = now
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = isAwake ? dt : 1e-4
    if (isAwake && stage !== state.stage) this.sounds(stage, figures, wake)
    state.stage = stage
    figures.forEach((p, k) => {
      const other = figures[1 - k]
      const [x, z] = placeOf(k, now)
      const moved = Math.min(0.3, Math.hypot(x - p.x, z - p.z))
      const way = Math.atan2(x - p.x, z - p.z)
      Object.assign(p, { x, z, y: walk(x, z, 50), speed: moved / step > 0.2 ? 1.5 : 0, lift: 0 })
      const isWalking = stage === 'sneak' || stage === 'back' || stage === 'home'
      const goal = isWalking ? (moved > 1e-3 ? way : p.heading)
        : stage === 'envy' || stage === 'meet' ? Math.atan2(other.x - x, other.z - z)
          : TO_TREE[stage === 'take' ? 1 - k : k] + (stage === 'admire' && clock > 1.4 ? Math.PI * 0.8 * (k ? 1 : -1) : 0)
      face(p, goal, isAwake ? dt : 1)
      // Both start when they see what the other one carries.
      if (stage === 'meet' && !isCalm && clock > 0.5 && clock < 1) p.lift = 0.22 * Math.sin((clock - 0.5) * 2 * Math.PI)
      act(p, stage === 'take' || stage === 'hang' ? 'putOn' : stage === 'back' || stage === 'home' ? 'carryBall' : stage === 'meet' ? 'hold' : isWalking ? 'walk' : stage === 'admire' && clock > 1.4 ? 'talk' : 'idle', step, moved)
      p.wearer ??= new Wearer(p)
      p.wearer.follow()
    })
    now.baubles.forEach((where, k) => {
      const [kind, who] = where.split(' ')
      const at = kind === 'tree' ? this.onTree(Number(who), walk) : this.inHands(figures[Number(who)])
      const from = stage === 'take' && share > 0.5 ? this.onTree(1 - Number(who), walk) : null
      if (from) at.lerp(from, 1 - smooth(share * 2 - 1))
      if (stage === 'hang' && kind === 'hand') at.lerp(this.onTree(Number(who), walk), smooth(share * 2))
      balls[k].position.copy(at)
      balls[k].rotation.y = kind === 'tree' ? 0.4 * Math.sin(seconds * 0.8 + k) : 0
      balls[k].scale.setScalar(BIG)
      balls[k].visible = true
      lights[k].put(at, walk(at.x, at.z, 50), isAwake ? 0.36 : 0)
    })
  },
  onTree(k, walk) {
    const { at: [x, z], out: [ox, oz] } = NEIGHBOURS[k]
    return new THREE.Vector3(x + ox * 0.62, walk(x + ox * 1.1, z + oz * 1.1, 50) + HANGS, z + oz * 0.62)
  },
  inHands(p) {
    const at = p.wearer.grip('L').add(p.wearer.grip('R')).multiplyScalar(0.5)
    return at.add(new THREE.Vector3(Math.sin(p.heading) * 0.14, 0.1, Math.cos(p.heading) * 0.14))
  },
  sounds(stage, [a, b], wake) {
    const tell = (name, { x, y, z }, gain, rate) => wake.tell('sound', { name, x, y: y + 1.2, z, gain, rate })
    if (stage === 'take' || stage === 'hang') for (const [k, p] of [a, b].entries()) tell('small', p, 0.5, 1 + 0.25 * k)
    if (stage === 'meet') tell('yawn', a, 0.7, 1.7)
    if (stage === 'home') tell('giggle', b, 0.7)
  },
}
