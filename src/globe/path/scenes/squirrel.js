import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { SQUIRREL_TREE } from '../../festive/hill.js'
import { heap } from '../../magic/drifts.js'
import { Toy } from '../../places/Toy.js'

const [TX, TZ] = SQUIRREL_TREE.at
/** The heaps of snow in which it hides the glass balls, [x, z]. They are between the tree and the way. */
export const HEAPS = [[-401, 39.6], [-399.3, 42], [-395.2, 42.6], [-401.6, 36.4]]
/** How far from the trunk it stands to take a ball, how far away it walks around the tree with its long tail, and how far from a heap it stops, in metres. */
export const [AROUND, WIDE, BEFORE] = [SQUIRREL_TREE.height * 0.33 + 0.4, 2.15, 0.7]
/** From its middle to the end of its tail, and half of its body, in metres. */
export const [TAIL, HALF] = [0.95, 0.35]
/** Metres in a second and the length of a hop, and the distance at which it notices the player. */
const [RUNS, HOP, SHY] = [2.7, 0.62, 5]
/** Seconds: it takes a ball, hides it, looks around, guards the last one, and the longest wait before a player. */
const [TAKES, HIDES, LOOKS, GUARDS, STARES] = [1.3, 1.5, 0.9, 5, 2.6]
const BALL = 0.15
const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

const angleTo = ([x, z]) => Math.atan2(x - TX, z - TZ)
const beside = (a, r = AROUND) => [TX + Math.sin(a) * r, TZ + Math.cos(a) * r]
/** Where it stands at a heap. */
const before = (k) => { const [x, z] = HEAPS[k]; const a = angleTo(HEAPS[k]); return [x - Math.sin(a) * BEFORE, z - Math.cos(a) * BEFORE] }

/** The way from heap `k` to the tree and around it to the side of heap `next`. */
export function wayBack(k, next) {
  const [from, to] = [angleTo(HEAPS[k]), angleTo(HEAPS[next])]
  const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  const steps = Math.max(1, Math.ceil(Math.abs(turn) / 0.3))
  return [before(k), ...Array.from({ length: steps + 1 }, (_, i) => beside(from + (turn * i) / steps, WIDE)), beside(to)]
}
export const wayOut = (k) => [beside(angleTo(HEAPS[k])), before(k)]

const [FUR, DARK, CREAM, BLACK, WHITE, PINK, GREEN, RED, GOLD] = ['#cf5216', '#9a3a10', '#f0dcc0', '#1e1614', '#fbf7ee', '#d98a78', '#3f8a5c', '#c4202e', '#dca03c']

function body() {
  const toy = new Toy()
  toy.lathe([[0, 0.04], [0.16, 0.06], [0.23, 0.2], [0.21, 0.36], [0.14, 0.5], [0, 0.54]], FUR)
  toy.ball([0, 0.26, 0.09], [0.15, 0.2, 0.15], CREAM)
  for (const k of [-1, 1]) toy.ball([k * 0.13, 0.05, 0.1], [0.075, 0.05, 0.14], DARK).ball([k * 0.17, 0.15, 0.02], [0.09, 0.12, 0.13], FUR)
  toy.add(new THREE.TorusGeometry(0.135, 0.045, 8, 18), GREEN, [0, 0.5, 0], [Math.PI / 2, 0, 0])
  return toy.tube([[0.08, 0.5, 0.12], [0.13, 0.4, 0.2], [0.12, 0.28, 0.24]], 0.035, GREEN, 8)
}

function head() {
  const toy = new Toy()
  toy.ball([0, 0.16, 0.02], [0.19, 0.17, 0.18], FUR)
  toy.ball([0, 0.11, 0.15], [0.1, 0.08, 0.09], CREAM).ball([0, 0.14, 0.235], [0.028, 0.022, 0.02], BLACK)
  for (const k of [-1, 1]) {
    toy.ball([k * 0.1, 0.1, 0.13], [0.07, 0.06, 0.06], CREAM)
    toy.ball([k * 0.085, 0.2, 0.155], [0.036, 0.045, 0.024], BLACK).ball([k * 0.076, 0.217, 0.176], 0.011, WHITE)
    toy.ball([k * 0.14, 0.13, 0.13], [0.03, 0.022, 0.02], PINK)
    toy.lathe([[0.06, 0], [0.045, 0.1], [0.018, 0.19], [0, 0.24]], FUR, [k * 0.11, 0.27, -0.02], [-0.1, 0, -k * 0.22], 10)
    toy.lathe([[0.022, 0], [0.012, 0.07], [0, 0.12]], DARK, [k * 0.158, 0.47, -0.045], [-0.1, 0, -k * 0.22], 6)
  }
  for (const k of [-1, 1]) toy.ball([k * 0.013, 0.072, 0.205], [0.012, 0.024, 0.008], WHITE)
  return toy
}

/** Its tail is as large as the rest of it. The joint is at its root. */
function tail() {
  const toy = new Toy()
  const line = new THREE.CatmullRomCurve3([[0, 0.02, 0], [0, 0.1, -0.2], [0, 0.34, -0.33], [0, 0.6, -0.27], [0, 0.78, -0.3], [0, 0.86, -0.42]].map((p) => new THREE.Vector3(...p)))
  for (let i = 0; i <= 15; i++) {
    const t = i / 15
    const r = 0.06 + 0.14 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.8
    toy.ball(line.getPoint(t).toArray(), [r * 0.85, r, r], i > 12 ? CREAM : i % 2 ? FUR : DARK)
  }
  return toy
}

const arms = () => {
  const toy = new Toy()
  for (const k of [-1, 1]) toy.tube([[k * 0.17, 0, 0], [k * 0.21, -0.05, 0.12], [k * 0.12, -0.02, 0.24]], 0.045, FUR, 8).ball([k * 0.11, -0.015, 0.25], 0.052, DARK)
  return toy
}

/** Low heaps of snow. Their tops are open, so that the balls in them are visible. */
function heaps(ground) {
  const builder = new MeshBuilder()
  for (const at of HEAPS) heap(builder, at, ground, 0.62, 0.3)
  return builder
}

function glassBalls(material) {
  const builder = new MeshBuilder()
  builder.add(new THREE.SphereGeometry(1, 20, 14), new THREE.Matrix4(), rgb(RED))
  builder.add(new THREE.TorusGeometry(1.0, 0.045, 5, 28).rotateX(Math.PI / 2), new THREE.Matrix4(), rgb(GOLD))
  builder.add(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 10), new THREE.Matrix4().makeTranslation(0, 1.06, 0), rgb(GOLD))
  const one = builder.mesh(material)
  const mesh = new THREE.InstancedMesh(one.geometry, material, HEAPS.length)
  return Object.assign(mesh, { frustumCulled: false, castShadow: true, receiveShadow: true })
}

const LAST = HEAPS.length - 1
const lengthOf = (points) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0)
function along(points, s) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (s <= long || i === points.length - 1) { const t = Math.min(1, s / (long || 1)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }
    s -= long
  }
}

/** The thief, as numbers: where it is, what it does, and how far each ball is on its way from the tree (0) to its paws (1) and into the heap (2). */
export class Thief {
  constructor() {
    this.reset()
  }

  reset() {
    Object.assign(this, { stage: 'takes', k: 0, clock: 0, s: 0, stare: 0, hop: 0, balls: HEAPS.map(() => 0), at: beside(angleTo(HEAPS[0])), heading: angleTo(HEAPS[0]) + Math.PI })
  }

  /** `near` is the distance of the player, and `to` the direction to them. */
  update(dt, near = Infinity, to = 0) {
    const isBusy = Math.hypot(this.at[0] - TX, this.at[1] - TZ) > WIDE - 0.1 && (this.stage === 'runs' || this.stage === 'returns')
    // It stops before a player for a moment, and then it thinks that nobody saw anything.
    this.isStaring = isBusy && near < SHY && this.stare < STARES
    if (near > SHY + 2) this.stare = 0
    if (this.isStaring) {
      this.stare += dt
      this.hop = 0
      return this.#turn(to, dt)
    }
    this.clock += dt
    this[this.stage](dt)
  }

  #go(points, dt) {
    this.s += RUNS * dt
    this.hop = (this.s % HOP) / HOP
    const old = this.at
    this.at = along(points, this.s)
    const [dx, dz] = [this.at[0] - old[0], this.at[1] - old[1]]
    // It goes backwards from the tree at first, and forwards to it, because its tail would go through the boughs.
    if (Math.hypot(this.at[0] - TX, this.at[1] - TZ) > WIDE - 0.1 && Math.hypot(dx, dz) > 1e-4) this.#turn(Math.atan2(dx, dz), dt)
    return this.s >= lengthOf(points)
  }

  #turn(to, dt) {
    const d = Math.atan2(Math.sin(to - this.heading), Math.cos(to - this.heading))
    this.heading += d * Math.min(1, dt * 9)
  }

  #next(stage) {
    Object.assign(this, { stage, clock: 0, s: 0, hop: 0 })
  }

  takes(dt) {
    this.#turn(angleTo(HEAPS[this.k]) + Math.PI, dt)
    this.balls[this.k] = soft((this.clock - TAKES * 0.45) / (TAKES * 0.4))
    if (this.clock > TAKES) this.#next('runs')
  }

  runs(dt) {
    if (this.#go(wayOut(this.k), dt)) this.#next('hides')
  }

  hides(dt) {
    this.#turn(angleTo(HEAPS[this.k]), dt)
    this.balls[this.k] = 1 + soft(this.clock / (HIDES * 0.5))
    if (this.clock > HIDES) this.#next('looks')
  }

  looks() {
    if (this.clock > LOOKS) this.#next(this.k === LAST ? 'guards' : 'returns')
  }

  returns(dt) {
    if (!this.#go(wayBack(this.k, this.k + 1), dt)) return
    this.k++
    this.#next('takes')
  }

  /** All balls are in the snow. While it is proud, the tree gets new ones. */
  guards(dt) {
    this.balls = this.balls.map((_, i) => (this.clock < GUARDS * 0.6 ? 2 : 3 + soft((this.clock - GUARDS * (0.6 + i * 0.08)) / 0.5)))
    if (this.clock < GUARDS) return
    if (!this.#go(wayBack(LAST, 0), dt)) return
    this.balls.fill(0)
    this.k = 0
    this.#next('takes')
  }
}

/** A squirrel takes the glass balls from a decorated tree and hides them in heaps of snow, where everybody can see them. It is a model of felt parts, made here. */
export const squirrel = {
  at: SQUIRREL_TREE.at,
  sight: 75,
  cast: [],
  prepare({ scene, materials, terrain: { ground } }) {
    const group = new THREE.Group()
    const [trunk, face, brush, paws] = [body(), head(), tail(), arms()].map((toy) => toy.mesh(materials.fabric))
    face.position.set(0, 0.5, 0.03)
    brush.position.set(0, 0.1, -0.17)
    paws.position.set(0, 0.4, 0.03)
    group.add(trunk, face, brush, paws)
    group.scale.setScalar(1.35)
    group.rotation.order = 'YXZ'
    const [mounds, balls] = [heaps(ground).mesh(materials.snow), glassBalls(materials.metal)]
    scene.add(group, mounds, balls)
    const thief = new Thief()
    const all = [group, balls]
    return { ground, group, face, brush, paws, balls, thief, all, clock: { time: 0 }, rest: () => { for (const o of all) o.visible = false } }
  },
  play({ isAwake, seconds, dt, player, wake, ground, group, face, brush, paws, balls, thief, all, clock }) {
    for (const o of all) o.visible = true
    if (!isAwake && clock.time) thief.reset()
    clock.time = seconds
    const [x, z] = thief.at
    const to = Math.atan2(player.x - x, player.z - z)
    const stage = thief.stage
    if (isAwake) thief.update(dt, Math.hypot(player.x - x, player.z - z), to)
    if (isAwake && thief.stage !== stage && (thief.stage === 'hides' || thief.stage === 'guards')) wake.tell('sound', { name: thief.stage === 'hides' ? 'puff' : 'giggle', x, y: ground(x, z) + 0.5, z, gain: 0.7, rate: 1.5 })
    const { hop, clock: t } = thief
    const air = Math.sin(hop * Math.PI)
    const digs = thief.stage === 'hides' ? Math.sin(Math.min(1, t / HIDES) * Math.PI) : 0
    const takes = thief.stage === 'takes' ? Math.sin(Math.min(1, t / TAKES) * Math.PI) : 0
    const proud = thief.stage === 'guards' && !thief.s ? 1 : 0
    group.position.set(thief.at[0], ground(...thief.at) + air * 0.2 + proud * 0.12 * Math.abs(Math.sin(t * 5)), thief.at[1])
    group.rotation.set(digs * 0.5 + (hop ? 0.25 * Math.cos(hop * Math.PI) + 0.1 : 0) - takes * 0.16, thief.heading, 0)
    // It looks to both sides before it runs on.
    face.rotation.set(-0.25 * takes - 0.1 * proud, thief.stage === 'looks' ? 0.9 * Math.sin((t / LOOKS) * Math.PI * 2) : proud ? 0.4 * Math.sin(t * 2) : 0, 0)
    brush.rotation.set(-0.15 - 0.35 * air + 0.06 * Math.sin(seconds * 2.3), thief.isStaring ? 0.25 * Math.sin(seconds * 16) : 0, 0.1 * Math.sin(seconds * 1.7))
    paws.rotation.set(-1.1 * takes - 0.6 * proud + digs * (0.4 + 0.35 * Math.sin(seconds * 22)), 0, 0)
    group.updateMatrixWorld(true)
    HEAPS.forEach((_, i) => balls.setMatrixAt(i, ballAt(i, thief.balls[i], ground, group)))
    balls.instanceMatrix.needsUpdate = true
  },
}

const [matrix, place, held] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()]
/** The place of ball `i`: on the tree, in the paws, in the heap, or new on the tree. */
function ballAt(i, k, ground, group) {
  const a = angleTo(HEAPS[i])
  const [x, z] = beside(a, 0.93)
  const onTree = [x, ground(TX, TZ) + 0.98, z]
  let size = BALL
  if (k > 3) { place.set(...onTree); size *= k - 3 } else if (k > 2) { size = 0; place.set(...onTree) } else {
    held.set(0, 0.42, 0.33).applyMatrix4(group.matrixWorld)
    const [hx, hz] = HEAPS[i]
    if (k <= 1) place.set(...onTree).lerp(held, k)
    else place.copy(held).lerp(new THREE.Vector3(hx, ground(hx, hz) + 0.33, hz), k - 1)
  }
  size = Math.max(size, 1e-4)
  return matrix.makeScale(size, size, size).setPosition(place)
}
