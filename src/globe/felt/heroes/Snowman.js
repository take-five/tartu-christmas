import * as THREE from 'three'
import { clearInTiles } from '../../../people/obstacles.js'
import { place } from '../../../square/layout.js'
import { SNOWMAN } from '../../square/plan.js'
import { mix } from '../Sewing.js'
import { Head } from '../head.js'
import { elbowOf } from '../limb.js'
import { FeltPuppet } from './FeltPuppet.js'
import { Manners, lookAt } from './watch.js'

/** Beyond this distance he stands still. */
const ACTIVE = 40
/** Seconds between two looks for walls and booths before him. */
const LOOKS = 0.2
/** Seconds after he wakes up in which he blinks: from, to. */
const BLINKS = [[0.25, 0.5], [0.75, 0.9], [1, 1.15]]
/** Seconds in which he turns his head by most of the way. */
const SLOW = 0.35
const vec = (...p) => new THREE.Vector3(...p)
const { sin, cos } = Math
const TURN = Math.PI * 2

/** The middle of each ball and its half sizes. The balls lean, because children made them. */
const BASE = { at: [0, 0.4, 0], size: [0.56, 0.46, 0.53] }
const TORSO = { at: [0.035, 1.03, -0.01], size: [0.405, 0.35, 0.39] }
const SKULL = { at: [-0.02, 1.565, 0.02], size: [0.3, 0.272, 0.285] }
const SHOULDER = [0.36, 1.13, 0.02]
const [ARM, FORE] = [0.4, 0.42]

const REST = {
  Base: vec(0, 0, 0), Torso: vec(0, 0.75, 0), Head: vec(-0.01, 1.35, 0), Hat: vec(-0.02, 1.725, 0), Eyes: vec(-0.02, 1.6, 0.27),
  LUpper: vec(...SHOULDER), LFore: vec(SHOULDER[0] + ARM, SHOULDER[1], 0.02), RUpper: vec(-SHOULDER[0], ...SHOULDER.slice(1)), RFore: vec(-SHOULDER[0] - ARM, SHOULDER[1], 0.02),
}

/** The form of a ball that was rolled by hand: flat places, dents and lumps. */
const uneven = (seed, [x, y, z]) => (p) => {
  const [a, b, c] = [p.x / x, p.y / y, p.z / z]
  const by = 1 + 0.035 * sin(a * 3.1 + seed) * cos(b * 2.7 + seed * 2) + 0.03 * sin(c * 4.3 + b * 3.2 + seed * 3) + 0.014 * sin(a * 9 + c * 7 + seed) * sin(b * 8.3)
  return p.multiplyScalar(by)
}

function sewBall(sew, { at, size }, seed, bind) {
  const snow = { colour: '#f4f6ff', bind, around: 44, rows: 26 }
  sew.ball(at, size, { ...snow, warp: uneven(seed, size) })
}

/** A twig with a knee and three fingers. It lies along x. */
function sewArm(sew, side) {
  const s = side === 'L' ? 1 : -1
  const wood = { yarn: 'strands', colour: '#5d4030', stitches: 6 }
  const at = (x, y, z = 0) => vec(s * (SHOULDER[0] + x), SHOULDER[1] + y, SHOULDER[2] + z)
  sew.tube([at(-0.1, -0.02), at(0.12, 0.015, 0.01), at(0.26, -0.012), at(ARM, 0)], (t) => 0.026 - 0.006 * t, { around: 8, rows: 12, bind: `${side}Upper`, ...wood })
  sew.tube([at(0.17, 0), at(0.23, 0.07, 0.01), at(0.25, 0.13, 0.03)], (t) => 0.012 * (1.1 - t * 0.7), { around: 6, rows: 5, bind: `${side}Upper`, ...wood })
  sew.tube([at(ARM - 0.01, 0), at(ARM + 0.16, 0.012), at(ARM + 0.3, 0)], (t) => 0.021 - 0.006 * t, { around: 8, rows: 9, bind: `${side}Fore`, ...wood })
  for (const [y, z, long] of [[0.09, 0.03, 0.13], [0.0, -0.02, 0.16], [-0.075, 0.045, 0.12]]) sew.tube([at(ARM + 0.28, 0), at(ARM + 0.3 + long * 0.5, y * 0.6, z * 0.5), at(ARM + 0.3 + long, y, z)], (t) => 0.0125 * (1.15 - 0.7 * t), { around: 6, rows: 6, bind: `${side}Fore`, ...wood })
}

/** A lump of coal with flat sides. */
function coal(sew, at, r, bind, seed) {
  sew.ball(at.toArray(), [r, r * 0.9, r * 0.62], {
    around: 11, rows: 7, yarn: 'gloss', colour: '#1c1a20', bind,
    warp: (p) => p.multiplyScalar(1 + 0.14 * sin(p.x * 160 + seed * 5) * cos(p.y * 130 + seed)),
  })
}

function sewSnowman(sew) {
  sewBall(sew, BASE, 1.3, 'Base')
  sewBall(sew, TORSO, 4.1, 'Torso')
  sewBall(sew, SKULL, 2.6, 'Head')
  const head = new Head(vec(...SKULL.at), SKULL.size)
  const k = head.size
  for (const [side, r] of [[-1, 0.041], [1, 0.046]]) coal(sew, head.on(side * 0.36, 0.13 + side * 0.02, 0.004), r, 'Eyes', side)
  // The mouth is a row of small coals, a little higher on one side.
  for (let i = 0; i < 7; i++) {
    const t = i / 3 - 1
    coal(sew, head.on(t * 0.52, -0.42 + 0.2 * t * t + 0.05 * t, 0.002), 0.019, 'Head', i)
  }
  for (const [side, up] of [[-1, 0.4], [1, 0.47]]) sew.tube([-1, 0, 1].map((t) => head.on(side * (0.36 + t * 0.15), up + (t ? -0.03 : 0.03), 0.012)), 0.011, { around: 6, rows: 5, yarn: 'strands', colour: '#5d4030', bind: 'Head' })
  // A bent carrot with rings.
  sew.tube([head.on(0, -0.04, -0.03), head.on(0.03, 0, 0.07), head.on(0.07, 0.05, 0.15), head.on(0.15, 0.06, 0.225)], (t) => 0.05 * (1.02 - 0.86 * t ** 0.8) * (1 + 0.05 * sin(t * 42)), { around: 13, rows: 22, colour: '#e8772a', bind: 'Head' })
  for (const side of [-1, 1]) sew.patch((x, y) => head.on(side * 0.68 + x * 0.17, -0.18 + y * 0.15, 0.002), { normal: head.out(side * 0.68, -0.18), thick: 0.006, colour: '#eeb0ac', bind: 'Head' })

  const torso = new Head(vec(...TORSO.at), TORSO.size)
  ;[[0.02, 0.42, 0.04], [-0.03, 0.06, 0.046], [0.03, -0.3, 0.043]].forEach(([az, el, r], i) => coal(sew, torso.on(az, el, 0.006), r, 'Torso', i + 9))
  // One patch of knitting, because even a snowman of this town was mended once.
  const mend = (x, y, lift = 0) => torso.on(0.66 + x * 0.18, -0.14 + y * 0.2, lift)
  sew.patch(mend, { normal: torso.out(0.66, -0.14), thick: 0.009, yarn: 'knit', colour: '#2f6f8a', second: '#f3e9d6', chart: 'check', bind: 'Torso' })
  sew.stitches(Array.from({ length: 16 }, (_, i) => (i / 16) * TURN).map((a) => [mend(sin(a) * 1.13, cos(a) * 1.13, 0.003), mend(sin(a) * 0.82, cos(a) * 0.82, 0.012)]), { radius: 0.004, colour: '#c8323c', bind: 'Torso' })
  for (const side of ['L', 'R']) sewArm(sew, side)

  const scarf = { yarn: 'knit', colour: '#b8283a', second: '#f5ead4', bind: 'Torso' }
  for (const [y, r, tilt] of [[1.3, 0.25, 0.1], [1.355, 0.215, -0.12]]) {
    sew.tube(Array.from({ length: 19 }, (_, i) => (i / 18) * TURN + Math.PI).map((a) => vec(sin(a) * r, y + cos(a) * tilt * r, cos(a) * r * 0.97 + 0.01)), 0.055, { around: 12, rows: 34, stitches: 16, up: [0, 1, 0], flat: 0.85, chart: 'stripes', ...scarf })
  }
  for (const [az, long, drop] of [[0.62, 0.66, 0.05], [0.36, 0.48, 0.03]]) {
    const down = [0.85, 0.55, 0.25, -0.05, -0.35].map((el, i) => torso.on(az + 0.05 * sin(i * 1.7), mix(0.85, 0.85 - long * 1.8, i / 4), drop + 0.008 * sin(i * 2)))
    sew.tube(down, 0.078, { around: 12, rows: 14, stitches: 16, flat: 0.3, up: torso.out(az, 0.2).toArray(), chart: 'zigzag', ...scarf })
    const end = down.at(-1)
    for (let i = -3; i <= 3; i++) {
      const p = end.clone().add(vec(cos(az) * i * 0.022, 0.005, -sin(az) * i * 0.022))
      sew.tube([p, p.clone().add(vec(0, -0.045, 0.012)), p.clone().add(vec(i * 0.003, -0.095, 0.01))], 0.0095, { around: 5, rows: 4, stitches: 4, ...scarf, yarn: 'strands' })
    }
  }

  // The long hat leans to one side, and its tassel swings when he lifts it.
  const hat = { dye: undefined, colour: '#24705f', second: '#f5ead4', chart: 'star', bind: 'Hat', part: 'all' }
  const { tip } = head.hat(sew, { ...hat, el: 0.44, roll: 0.1, peak: [[0.09, 0.19, 0.01, -0.01], [0.2, 0.15, 0.03, -0.05], [0.28, 0.115, 0.05, -0.12], [0.29, 0.08, 0.06, -0.2], [0.23, 0.05, 0.07, -0.26], [0.15, 0.03, 0.08, -0.29]], edge: { colour: '#b8283a' } })
  head.pompon(sew, tip.add(vec(-0.01, -0.03, 0)), 0.085, { colour: '#f8f2e7', bind: 'Hat', part: 'all' })
  const band = head.hatFrame(0.44, -0.14, 0.1)
  sew.ball(vec(0.17 * k, 0.05, 0.245 * k).toArray(), [0.05, 0.014, 0.022], { matrix: band, turned: [0.2, 0.5, 0.7], colour: '#3f8a4a', bind: 'Hat', around: 10, rows: 6 })
  for (const [x, y] of [[0.19, 0.03], [0.21, 0.055], [0.175, 0.015]]) sew.ball(vec(x * k, y, 0.25 * k).toArray(), 0.015, { matrix: band, yarn: 'gloss', colour: '#c8232f', bind: 'Hat', around: 9, rows: 6 })
}

const ease = (dt, seconds) => 1 - Math.exp(-dt / seconds)

/** A snowman on the square. He watches the player as long as nothing is between them, and lifts his hat for somebody who comes near. */
export class Snowman {
  manners = new Manners()
  turn = 0
  nod = 0
  clock = 0
  pause = 0
  wanted = null
  /** Seconds since he woke up. */
  awake = Infinity

  /** `lists(x, z)` returns the obstacles around a place. */
  constructor({ scene, field, city, lists }) {
    const [x, z] = place(SNOWMAN.u, SNOWMAN.v)
    const [tx, tz] = place(...SNOWMAN.to)
    const y = city.terrain.ground(x, z)
    this.at = [x, y + SKULL.at[1], z]
    this.heading = Math.atan2(tx - x, tz - z)
    this.isOpen = clearInTiles(city, lists, 0.02)
    this.puppet = new FeltPuppet(field, REST, sewSnowman, { ball: [1.1, 1.6] })
    const { group, shade } = this.puppet
    group.position.set(x, y - 0.05, z)
    group.rotation.y = this.heading
    shade.setMatrixAt(0, new THREE.Matrix4().makeScale(1.5, 1, 1.5).setPosition(0, 0.075, 0))
    scene.add(group)
    this.colliders = [{ x, z, r: 0.58, y0: y - 1, y1: y + 2 }]
    this.#pose()
  }

  /** He blinks before he looks around. */
  wakeUp() {
    this.awake = 0
  }

  update(dt, player) {
    const far = Math.hypot(player.x - this.at[0], player.z - this.at[2])
    this.puppet.show(far)
    if (far > ACTIVE) return
    this.clock += dt
    this.awake += dt
    this.pause -= dt
    if (this.pause < 0) {
      this.pause = LOOKS
      this.wanted = lookAt(this, [player.x, player.y ?? this.at[1], player.z], this.isOpen)
    }
    this.manners.update(dt, far, this.wanted !== null)
    // Without somebody to watch he looks around the square, slowly.
    const idle = 0.35 * sin(this.clock * 0.31) + 0.15 * sin(this.clock * 0.83)
    this.turn += ((this.wanted ?? idle) - this.turn) * ease(dt, this.wanted === null ? SLOW * 3 : SLOW)
    const up = this.wanted === null ? 0 : Math.max(-0.3, Math.min(0.3, Math.atan2((player.y ?? this.at[1]) - this.at[1], Math.max(0.8, far))))
    this.nod += (-up - this.nod) * ease(dt, SLOW)
    this.#pose()
  }

  #pose() {
    const { puppet, turn, nod, clock, manners } = this
    const { hand, lift, bow } = manners.pose
    const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12 * bow, 0.16 * turn, 0.02 * sin(clock * 1.1)))
    const torso = lean.clone().setPosition(REST.Torso)
    puppet.set('Torso', torso)
    const onTorso = (name) => torso.clone().multiply(new THREE.Matrix4().makeTranslation(...REST[name].clone().sub(REST.Torso).toArray()))
    const head = onTorso('Head').multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(nod + 0.2 * bow, turn * 0.86, 0.09 * sin(clock * 0.7) + 0.08 * lift, 'YXZ')))
    puppet.set('Head', head)
    const shut = Math.max(0, ...BLINKS.map(([from, to]) => sin(Math.PI * Math.max(0, Math.min(1, (this.awake - from) / (to - from))))))
    puppet.set('Eyes', head.clone().multiply(new THREE.Matrix4().makeScale(1, 1 - 0.9 * shut, 1).setPosition(REST.Eyes.clone().sub(REST.Head))))
    // The brim is where the fingers take the hat, on his right side.
    const onHead = (p) => p.clone().sub(REST.Head).applyMatrix4(head)
    const off = vec(-0.16, 0.24, 0.05).multiplyScalar(lift)
    const hat = head.clone().multiply(new THREE.Matrix4().makeRotationZ(0.35 * lift).setPosition(REST.Hat.clone().sub(REST.Head).add(off)))
    puppet.set('Hat', hat)
    const brim = onHead(REST.Hat.clone().add(vec(-0.34, -0.06, 0.06)).add(off))

    const swing = 0.05 * sin(clock * 1.3)
    const rest = { L: vec(0.86, 1.36 + swing, 0.22), R: vec(-0.88, 1.02 - swing, 0.2) }
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const shoulder = vec().setFromMatrixPosition(onTorso(`${side}Upper`))
      const goal = rest[side].clone().sub(REST.Torso).applyMatrix4(torso)
      if (s < 0) goal.lerp(brim, hand)
      const elbow = elbowOf(shoulder, goal, ARM, FORE, vec(s * 0.5, -0.6, 0.45))
      const straight = vec(s, 0, 0)
      const bone = (from, to) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(straight, to.clone().sub(from).normalize())).setPosition(from)
      puppet.set(`${side}Upper`, bone(shoulder, elbow))
      puppet.set(`${side}Fore`, bone(elbow, goal))
    }
  }
}
