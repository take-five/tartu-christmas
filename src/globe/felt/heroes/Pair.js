import * as THREE from 'three'
import { FOUNTAIN, RINK, place } from '../../../square/layout.js'
import { danceAt, mix } from '../../later/skaters/dance.js'
import { Scarf } from '../../later/skaters/Scarf.js'
import { elbowOf } from '../limb.js'
import { FeltPuppet } from './FeltPuppet.js'
import { HER, HIM, PARTS, POLE, jointsOf } from './students.js'

/** The dance was made for larger dolls. This is the share of its places, and the share of its speed. */
const [SMALLER, SLOWER] = [0.7, 0.8]
/** With closed eyes they come this much nearer to each other, until their noses touch. */
const NEARER = 0.2
/** The pair skates in the middle between the fountain and the boards. Its other skaters keep to both sides. */
const LANE = 0.5
const [INNER, OUTER] = [1, 1.05]
/** A pose follows the plan this fast, so a sudden change becomes a quick movement. */
const QUICK = 15
/** The ice is below the soles by the height of the blades, in metres. */
const BLADE = 0.082
/** Beyond this distance they stand still. */
const ACTIVE = 90
/** How far a lid turns until it covers the eye, in radians. */
const SHUT = 1.55
/** The share of the way that an elbow or a turn around a bone goes to its usual place in a frame. */
const SETTLE = 0.12
/** A raised hand is this far from the middle of the head, in metres. */
const ASIDE = 0.55
/** Behind somebody at the first distance the pair stands, and from the second one it has its full speed, in metres. */
const [CLOSE, OPEN] = [1.5, 3.2]
const UP = new THREE.Vector3(0, 1, 0)
const { sin, cos, hypot, max, sqrt } = Math
const vec = (...p) => new THREE.Vector3(...p)

/** The radius of the way at an angle from the middle of the rink, in metres. */
export function wayAt(a) {
  const edge = 1 / hypot(cos(a) / RINK.ru, sin(a) / RINK.rv) - OUTER
  const inner = FOUNTAIN.radius + INNER
  return inner + (edge - inner) * LANE
}

/** The share of the speed that the skaters ahead leave to somebody at (x, z) who looks along `ahead`. */
export const roomAhead = (x, z, ahead, others) => others.reduce((share, { u, v }) => {
  const [dx, dz] = [u - x, v - z]
  const front = dx * ahead.x + dz * ahead.z
  if (front < 0.2 || Math.abs(dx * ahead.z - dz * ahead.x) > 1.3) return share
  return Math.min(share, max(0, Math.min(1, (front - CLOSE) / (OPEN - CLOSE))))
}, 1)

/** One of the two: the bones with a prefix, and a pose of dance.js in the place of their joints. */
class Skater {
  constructor(name, size, joints, puppet) {
    Object.assign(this, { name, size, joints, puppet, root: new THREE.Matrix4(), body: new THREE.Matrix4(), head: new THREE.Matrix4() })
    this.nape = vec()
    this.ahead = vec()
    this.flats = []
    this.bends = {}
    this.turns = {}
    this.around = { x: 0, z: 0, radius: 0.26 }
    const bones = []
    const stub = { bone: () => bones[bones.push(new THREE.Object3D()) - 1] }
    this.scarf = new Scarf(stub, { getWorldPosition: (out) => out.copy(this.nape), getWorldDirection: (out) => out.copy(this.ahead) }, { length: size.scarf, body: this.around })
    this.blink = 0
    this.untilBlink = 2
  }

  #set(bone, matrix) {
    this.puppet.set(this.name + bone, matrix)
  }

  /**
   * Two bones from `a` to `goal`. Each one turns from its direction in the rest pose. An arm that points straight up can turn there
   * on any side, so the elbow and the turn around the bone go on slowly from those of the last frame, as seen from the body.
   */
  #limb([first, second, last], a, goal, pole, end) {
    const { joints, body } = this
    const [p, q, r] = [first, second, last].map((bone) => joints[bone])
    const own = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(body))
    const back = own.clone().invert()
    const bend = (this.bends[first] ??= pole.clone().applyQuaternion(back)).lerp(pole.clone().applyQuaternion(back), SETTLE)
    const elbow = elbowOf(a, goal, q.distanceTo(p), r.distanceTo(q), bend.clone().applyQuaternion(own))
    const line = goal.clone().sub(a).normalize()
    const aside = elbow.clone().sub(a)
    aside.addScaledVector(line, -aside.dot(line))
    if (aside.lengthSq() > 1e-6) bend.copy(aside.normalize().applyQuaternion(back))
    const turn = (bone, from, to, at) => {
      const goes = to.normalize().applyQuaternion(back)
      const wanted = new THREE.Quaternion().setFromUnitVectors(from.normalize(), goes)
      const now = this.turns[bone]
      if (now) now.premultiply(new THREE.Quaternion().setFromUnitVectors(from.clone().applyQuaternion(now), goes)).slerp(wanted, SETTLE).normalize()
      else this.turns[bone] = wanted
      return new THREE.Matrix4().makeRotationFromQuaternion(own.clone().multiply(this.turns[bone])).setPosition(at)
    }
    this.#set(first, turn(first, q.clone().sub(p), elbow.clone().sub(a), a))
    const lower = turn(second, r.clone().sub(q), goal.clone().sub(elbow), elbow)
    this.#set(second, lower)
    this.#set(last, end ?? lower.clone().setPosition(goal))
    return lower
  }

  /** `x`, `z` and `turn` are the place on the ice, and `hand` is where the hands of the two meet. `inner` is the side of that hand. */
  pose(p, x, z, turn, inner, hand, dt, time) {
    const { size, joints, root, body, head } = this
    root.makeRotationY(turn).setPosition(x, BLADE + p.up * SMALLER, z)
    const wide = 1 / sqrt(p.squash)
    const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.pitch, p.twist, p.roll)).scale(vec(wide, p.squash, wide)).setPosition(0, size.hip, 0)
    body.multiplyMatrices(root, local)
    const onBody = (bone) => body.clone().multiply(new THREE.Matrix4().makeTranslation(...joints[bone].clone().sub(joints.Pelvis).toArray()))
    for (const bone of ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck']) this.#set(bone, onBody(bone))
    head.copy(onBody('Head')).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.nod, p.look, p.tilt)))
    this.#set('Head', head)

    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const at = onBody(`${side}UpperArm`)
      const goal = vec(...(s > 0 ? p.left : p.right)).multiplyScalar(SMALLER).applyMatrix4(root)
      if (side === inner) goal.lerp(hand, p.hold)
      this.#besideHead(goal, s)
      const lower = this.#limb(['UpperArm', 'Forearm', 'Hand'].map((bone) => side + bone), vec().setFromMatrixPosition(at), goal, vec(s * 0.8, -0.7, -0.5).transformDirection(body))
      if (side === 'R') this.grip = vec(0, 0, 0).setFromMatrixPosition(this.puppet.bones[`${this.name}RHand`].matrixWorld).addScaledVector(joints.RHand.clone().sub(joints.RForearm).transformDirection(lower), 0.07)

      const [fx, fy, fz, tip] = s > 0 ? p.leftFoot : p.rightFoot
      const foot = root.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, s * 0.22, 0)).setPosition(vec(fx, fy, fz).multiplyScalar(SMALLER)))
      const ankle = foot.clone().multiply(new THREE.Matrix4().makeTranslation(0, joints.LFoot.y, 0))
      const hip = vec().setFromMatrixPosition(onBody(`${side}Thigh`))
      this.#limb(['Thigh', 'Calf', 'Foot'].map((bone) => side + bone), hip, vec().setFromMatrixPosition(ankle), vec(s * 0.35, 0.1, 1).transformDirection(root), ankle)
    }
    this.#express(p, dt, time)
    this.nape.set(0, 0.02, -0.17).applyMatrix4(onBody('Neck'))
    this.ahead.set(0, 0, 1).transformDirection(root)
    Object.assign(this.around, { x, z })
    this.scarf.update(dt)
    this.scarf.bones.forEach((bone, k) => this.puppet.set(`${this.name}Tail${k}`, new THREE.Matrix4().compose(bone.position, bone.quaternion.clone().multiply(this.#facing(bone.quaternion, k)), vec(1, 1, 1))))
  }

  /**
   * Keeps the width of the scarf across the back of the skater. A part that points to the side has no such direction,
   * so each part turns slowly from the direction that it had before.
   */
  #facing(quaternion, k) {
    const down = vec(0, -1, 0).applyQuaternion(quaternion)
    const wanted = down.clone().cross(vec(this.ahead.z, 0, -this.ahead.x))
    const flat = (this.flats[k] ??= wanted.clone()).lerp(wanted, 0.12)
    flat.addScaledVector(down, -flat.dot(down)).normalize()
    const own = flat.clone().applyQuaternion(quaternion.clone().invert())
    return new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(own.x, own.z))
  }

  /** The heads are wide and the arms are short, so a hand that rises goes out to the side `s` of the head and not over it. */
  #besideHead(goal, s) {
    const own = this.joints.Head.clone().sub(this.joints.Pelvis)
    const at = goal.applyMatrix4(this.body.clone().invert()).sub(own)
    const high = THREE.MathUtils.smoothstep(at.y, -0.2, 0.05)
    at.x += s * high * max(0, ASIDE - s * at.x)
    return goal.copy(at.add(own).applyMatrix4(this.body))
  }

  #express(p, dt, time) {
    const { joints, head } = this
    this.untilBlink -= dt
    if (this.untilBlink < 0) [this.blink, this.untilBlink] = [1, 1.6 + ((time * 7.3) % 3)]
    this.blink = max(0, this.blink - dt * 6)
    const lid = max(p.lid < 0.3 ? 0 : p.lid, sin(this.blink * Math.PI))
    const onHead = (bone, up, matrix) => this.#set(bone, head.clone().multiply(matrix.setPosition(joints[bone].clone().sub(joints.Head).add(vec(0, up, 0)))))
    const sized = (...scale) => new THREE.Matrix4().makeScale(...scale)
    for (const side of ['L', 'R']) {
      onHead(`${side}Lid`, 0, new THREE.Matrix4().makeRotationX(SHUT * lid))
      onHead(`${side}Brow`, 0.02 * p.brow, sized(1, 1, 1))
    }
    const small = 1 - 0.95 * Math.min(1, p.oh * 1.4)
    onHead('Smile', 0, sized(max(0.02, (0.45 + 0.6 * p.smile) * small), max(0.05, p.smile), 1))
    onHead('Oh', 0, sized(...Array(3).fill(max(0.01, p.oh))))
  }
}

/** The Kissing Students. The two of the fountain also skate around it with their umbrella. */
export class Pair {
  time = 0
  clock = 0
  angle = 2.6
  poses = {}
  colliders = []
  /** The other people on the ice, see people/skaters.js. */
  others = []
  share = 1

  constructor({ scene, field, ice, prepare }) {
    const parts = { his: jointsOf(HIM), her: jointsOf(HER) }
    const named = Object.entries(parts).map(([name, joints]) => Object.entries(joints).map(([bone, at]) => [name + bone, at]))
    const [his, hers] = named.map((bones) => bones.map(([bone]) => bone))
    this.puppet = new FeltPuppet(field, Object.fromEntries(named.flat()), { him: his, her: hers }, { ball: [1.2, 2.2], spots: 2, prepare })
    this.him = new Skater('his', HIM, parts.his, this.puppet)
    this.her = new Skater('her', HER, parts.her, this.puppet)
    const [x, z] = place(RINK.u, RINK.v)
    const [ux, uz] = place(RINK.u + 1, RINK.v)
    this.middle = { x, z }
    this.puppet.group.position.set(x, ice, z)
    this.puppet.group.rotation.y = -Math.atan2(uz - z, ux - x)
    scene.add(this.puppet.group)
    /** What the other skaters see, in the form of people/skaters.js. */
    this.bodies = [0, 1].map(() => ({ u: 0, v: 0, vu: 0, vv: 0 }))
    this.#move(0)
  }

  update(dt, player) {
    const away = hypot(player.x - this.middle.x, player.z - this.middle.z)
    this.puppet.show(hypot(player.x - this.at.x, player.z - this.at.z))
    if (away < ACTIVE) this.#move(dt)
  }

  /** From the pair to the ice: the pair looks along its way, and its left side is outside. */
  #onIce(x, y, z) {
    const [ahead, out] = this.frame
    return vec(this.on.x + out.x * x + ahead.x * z, y, this.on.z + out.z * x + ahead.z * z)
  }

  #move(dt) {
    this.clock += dt
    this.time += dt * SLOWER
    const plan = danceAt(this.time)
    const speed = plan.speed * SLOWER * 0.8 * this.share
    const at = (a) => vec(cos(a) * wayAt(a), 0, sin(a) * wayAt(a))
    // They skate the same way round as the others.
    const long = at(this.angle + 0.01).distanceTo(at(this.angle)) / 0.01
    this.angle += (speed * dt) / long
    this.on = at(this.angle)
    const ahead = at(this.angle + 0.01).sub(this.on).normalize()
    this.share += (roomAhead(this.on.x, this.on.z, ahead, this.others) - this.share) * Math.min(1, dt * 3)
    // The left side of somebody who looks along +z is +x.
    const out = vec(ahead.z, 0, -ahead.x)
    this.frame = [ahead, out]
    const turn = Math.atan2(ahead.x, ahead.z)
    const k = dt === 0 ? 1 : 1 - Math.exp(-dt * QUICK)
    for (const name of ['him', 'her']) this.poses[name] = this.poses[name] ? mix(this.poses[name], plan[name], k) : plan[name]
    const { him, her } = this.poses
    const near = SMALLER * (1 - NEARER * Math.min(him.lid, her.lid))
    const [a, b] = [him, her].map((p) => this.#onIce(p.x * near, 0, p.z * near))
    const hand = this.#onIce(((him.x + her.x) / 2 + 0.06) * SMALLER, 0.76 + ((him.up + her.up) / 2) * SMALLER, ((him.z + her.z) / 2 + 0.06) * SMALLER)
    this.him.pose(him, a.x, a.z, turn + him.yaw, 'L', hand, dt, this.clock)
    this.her.pose(her, b.x, b.z, turn + her.yaw, 'R', hand, dt, this.clock + 1.7)
    this.#hold(a, b)
    this.#rise(plan.heart, turn)
    const { group, shade } = this.puppet
    ;[a, b].forEach((p, i) => shade.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, 0.012, p.z)))
    shade.instanceMatrix.needsUpdate = true
    this.puppet.follow(this.on.x, this.on.z)
    group.updateMatrixWorld()
    this.at = this.on.clone().applyMatrix4(group.matrixWorld)
    ;[a, b].forEach((p, i) => Object.assign(this.bodies[i], { u: p.x, v: p.z, vu: ahead.x * speed, vv: ahead.z * speed }))
  }

  /** The umbrella stands in his right hand and leans over both. */
  #hold(a, b) {
    const { grip } = this.him
    const over = vec((a.x + b.x) / 2, grip.y + POLE * 1.5, (a.z + b.z) / 2)
    const lean = over.sub(grip).normalize()
    this.puppet.set('hisumbrella', new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, lean)).setPosition(grip))
  }

  #rise(size, turn) {
    const s = max(1e-3, size * (1 + 0.1 * sin(this.clock * 7)))
    const at = this.#onIce(0, 2.35 + size * 0.45 + 0.03 * sin(this.clock * 3), 0)
    this.puppet.set('herheart', new THREE.Matrix4().makeRotationY(turn + Math.PI / 2 + sin(this.clock * 1.4) * 0.5).scale(vec(s, s, s)).setPosition(at))
  }
}
