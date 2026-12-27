import * as THREE from 'three'
import { FELT, GLOSS, GLOW, GOLD, WOOD } from '../toy/finish.js'
import { ball, cookie, cord, rod, softBox, turned } from '../toy/shapes.js'
import { Scarf } from './Scarf.js'

const STAR = Array.from({ length: 10 }, (_, k) => [0, 1].map((c) => Math.sin((k / 5) * Math.PI + (c * Math.PI) / 2) * (k % 2 ? 0.07 : 0.16)))
const UP = new THREE.Vector3(0, 1, 0)
const [from, to, joint, along, hint, held] = Array.from({ length: 6 }, () => new THREE.Vector3())

/** A wooden doll with felt clothes: its bones, its face and its skates. The clothes are in him.js and her.js. */
export class Doll {
  /** `size` is { hip, neck, shoulder: [x, y], arm, leg, head }. The shoulder and the neck count from the hips. */
  constructor(puppet, size, { skin, sleeve, mitten, trousers, boot, iris, blush = '#e8806f' }) {
    this.size = size
    this.puppet = puppet
    this.root = puppet.bone()
    this.body = puppet.bone(this.root, [0, size.hip, 0])
    this.head = puppet.bone(this.body, [0, size.neck, 0])
    this.nape = puppet.bone(this.body, [0, size.neck - 0.02, -0.3])
    this.around = { x: 0, z: 0, radius: 0.36 }
    this.scarf = new Scarf(puppet, this.nape, { length: size.scarf, body: this.around })
    this.arms = [-1, 1].map((side) => this.limb(this.body, size.arm, 0.125, 0.115, sleeve, (box) => {
      box.add(FELT, mitten, ball(0.165, 12), [0, size.arm + 0.07, 0], [0, 0, 0], [0.85, 1.1, 0.95])
      box.add(FELT, mitten, ball(0.075, 8), [side * -0.02, size.arm + 0.04, 0.15], [0.6, 0, 0], [0.8, 1.4, 0.8])
      box.add(FELT, '#f4eadb', new THREE.TorusGeometry(0.12, 0.05, 6, 12), [0, size.arm - 0.07, 0], [Math.PI / 2, 0, 0])
    }))
    this.legs = [-1, 1].map(() => this.limb(this.root, size.leg, 0.135, 0.12, trousers))
    this.feet = [-1, 1].map(() => {
      const foot = puppet.bone(this.root)
      const box = puppet.on(foot)
      box.add(FELT, boot, turned([[0.15, 0], [0.17, 0.05], [0.155, 0.2], [0.19, 0.25], [0.19, 0.31], [0, 0.31]], 12), [0, 0.12, -0.03])
      box.add(FELT, boot, ball(0.165, 12), [0, 0.2, 0.11], [0, 0, 0], [0.95, 0.72, 1.35])
      box.add(GOLD, '#dfe5ee', softBox(0.05, 0.1, 0.56, 0.024), [0, 0.05, 0.05])
      box.add(GOLD, '#dfe5ee', ball(0.055, 8), [0, 0.09, 0.34])
      for (const z of [-0.1, 0.16]) box.add(GOLD, '#dfe5ee', rod([0, 0.06, z], [0, 0.14, z], 0.03, 5))
      return foot
    })
    this.face(skin, iris, blush)
    this.stars = Array.from({ length: 4 }, () => {
      const star = puppet.bone(this.root)
      puppet.on(star).add(GLOW, '#ffc93f', cookie(STAR, 0.07, 0.025), [0, 0, -0.035])
      return star
    })
    this.blink = 0
    this.untilBlink = 2
  }

  /** Two rods with a joint between them. The end piece belongs to the lower one. */
  limb(parent, long, r0, r1, colour, end) {
    const bones = [0, 1].map(() => this.puppet.bone(parent))
    this.puppet.on(bones[0]).add(FELT, colour, rod([0, 0, 0], [0, long, 0], r0, 9))
    this.puppet.on(bones[1]).add(FELT, colour, rod([0, 0, 0], [0, long, 0], r1, 9))
    end?.(this.puppet.on(bones[1]))
    return bones
  }

  /** A large round head. The eyes, the lids, the brows and the mouth have bones of their own. */
  face(skin, iris, blush) {
    const { puppet, size: { head: r } } = this
    const y = r * 0.9
    const on = puppet.on(this.head)
    on.add(WOOD, skin, ball(r, 22), [0, y, 0], [0, 0, 0], [1.04, 0.95, 0.98])
    for (const side of [-1, 1]) {
      on.add(WOOD, skin, ball(r * 0.17, 10), [side * r * 1.02, y - r * 0.08, -r * 0.05], [0, 0, 0], [0.6, 1, 0.8])
      on.add(FELT, blush, ball(r * 0.21, 12), [side * r * 0.6, y - r * 0.32, r * 0.7], [0.25, side * 0.7, 0], [1, 0.75, 0.22])
      on.add(GLOSS, '#fffaf0', ball(r * 0.27, 16), [side * r * 0.34, y + r * 0.08, r * 0.82], [-0.05, side * 0.32, 0], [0.9, 1.22, 0.42])
    }
    this.eyes = [-1, 1].map((side) => {
      const eye = puppet.bone(this.head, [side * r * 0.35, y + r * 0.08, r * 0.92])
      const box = puppet.on(eye)
      const turn = [-0.05, side * 0.3, 0]
      box.add(GLOSS, iris, ball(r * 0.17, 14), [0, 0, 0], turn, [0.92, 1.12, 0.32])
      box.add(GLOSS, '#1b1520', ball(r * 0.125, 12), [0, 0, r * 0.025], turn, [0.92, 1.12, 0.36])
      box.add(GLOW, '#ffffff', ball(r * 0.045, 8), [r * 0.05, r * 0.07, r * 0.065])
      return eye
    })
    this.lids = [-1, 1].map((side) => {
      const lid = puppet.bone(this.head, [side * r * 0.34, y + r * 0.42, r * 0.8])
      const box = puppet.on(lid)
      box.add(WOOD, skin, ball(r * 0.3, 16), [0, -r * 0.34, r * 0.03], [-0.05, side * 0.32, 0], [0.95, 1.2, 0.48])
      return lid
    })
    // The line of a closed eye. Above an open eye it would look like an angry brow.
    this.lashes = [-1, 1].map((side) => {
      const lash = puppet.bone(this.head, [side * r * 0.34, y + r * 0.42, r * 0.8])
      puppet.on(lash).add(WOOD, '#4a2a2c', cord([-1, -0.5, 0, 0.5, 1].map((t) => [t * r * 0.25, -r * (0.63 - 0.2 * t * t), r * (0.16 - 0.07 * t * t - side * t * 0.05)]), r * 0.035, 10, 5))
      return lash
    })
    this.brows = [-1, 1].map((side) => {
      const brow = puppet.bone(this.head, [side * r * 0.36, y + r * 0.53, r * 0.84])
      puppet.on(brow).add(FELT, this.hair ?? '#6b3f2a', cord([[-r * 0.18, -r * 0.03, -r * 0.02], [0, r * 0.03, r * 0.03], [r * 0.18, -r * 0.03, -r * 0.02]], r * 0.05, 6, 6))
      return brow
    })
    this.smile = puppet.bone(this.head, [0, y - r * 0.36, r * 0.9])
    const mouth = [-1, -0.5, 0, 0.5, 1].map((t) => [t * r * 0.25, r * (0.13 * t * t - 0.05), r * (0.045 - 0.12 * t * t)])
    puppet.on(this.smile).add(WOOD, '#8a2f35', cord(mouth, r * 0.045, 12, 6))
    this.oh = puppet.bone(this.head, [0, y - r * 0.42, r * 0.86])
    puppet.on(this.oh).add(WOOD, '#5a1c28', ball(r * 0.16, 14), [0, 0, 0], [0.35, 0, 0], [0.85, 1.1, 0.4])
    puppet.on(this.oh).add(GLOSS, '#e0606a', ball(r * 0.1, 10), [0, -r * 0.07, r * 0.03], [0.35, 0, 0], [0.9, 0.6, 0.45])
  }

  /** Bends two rods so that they reach from `a` to `b`, both in the space of their parent. A rod becomes longer when the way is too long. */
  reach([upper, lower], a, b, bend) {
    const long = this.size[this.arms.some((arm) => arm[0] === upper) ? 'arm' : 'leg']
    along.subVectors(b, a)
    const d = Math.max(0.05, along.length())
    along.divideScalar(d)
    const stretch = Math.max(1, d / (long * 2))
    const out = Math.sqrt(Math.max(0, long ** 2 - (d / stretch / 2) ** 2))
    hint.copy(bend).addScaledVector(along, -bend.dot(along)).normalize()
    joint.addVectors(a, b).multiplyScalar(0.5).addScaledVector(hint, out)
    for (const [bone, p, q] of [[upper, a, joint], [lower, joint, b]]) {
      bone.position.copy(p)
      along.subVectors(q, p)
      bone.scale.set(1 / Math.sqrt(stretch), along.length() / long, 1 / Math.sqrt(stretch))
      bone.quaternion.setFromUnitVectors(UP, along.normalize())
    }
  }

  /**
   * Takes a pose of dance.js. `inner` is 0 when the right hand is the one between the two, and `hand` is the place in the world
   * where the hands meet.
   */
  pose(p, inner, hand, dt, time) {
    const { root, body, head, size } = this
    root.position.y = p.up
    // Clothes become wide when the doll becomes short.
    const wide = 1 / Math.sqrt(p.squash)
    body.scale.set(wide, p.squash, wide)
    body.rotation.set(p.pitch, p.twist, p.roll)
    head.rotation.set(p.nod, p.look, p.tilt)
    root.updateMatrixWorld(true)

    const toBody = body.matrix.clone().invert()
    this.arms.forEach((arm, k) => {
      const side = k ? 1 : -1
      to.set(...(k ? p.left : p.right))
      if (k === inner) to.lerp(root.worldToLocal(held.copy(hand)), p.hold)
      // The arms are children of the body, and the pose gives places in the space of the feet.
      to.applyMatrix4(toBody)
      this.reach(arm, from.set(side * size.shoulder[0], size.shoulder[1], 0), to.clone(), new THREE.Vector3(side * 0.8, -0.7, -0.5))
    })
    this.legs.forEach((leg, k) => {
      const side = k ? 1 : -1
      const [x, y, z, tip] = k ? p.leftFoot : p.rightFoot
      const foot = this.feet[k]
      foot.position.set(x, y, z)
      foot.rotation.set(tip, side * 0.22, 0)
      foot.updateMatrix()
      from.set(side * size.stance, 0.04, 0).applyMatrix4(body.matrix)
      this.reach(leg, from.clone(), to.set(0, 0.36, -0.03).applyMatrix4(foot.matrix).clone(), new THREE.Vector3(side * 0.35, 0.1, 1))
    })
    this.express(p, dt, time)
    this.around.x = root.position.x
    this.around.z = root.position.z
    root.updateMatrixWorld(true)
    this.scarf.update(dt)
  }

  express(p, dt, time) {
    const { size: { head: r, neck } } = this
    this.untilBlink -= dt
    if (this.untilBlink < 0) [this.blink, this.untilBlink] = [1, 1.6 + ((time * 7.3) % 3)]
    this.blink = Math.max(0, this.blink - dt * 6)
    const lid = Math.max(p.lid, Math.sin(this.blink * Math.PI))
    const wide = 1 + 0.12 * p.oh
    this.lashes.forEach((bone) => bone.scale.set(1, lid, 1).multiplyScalar(lid > 0.7 ? 1 : 1e-3))
    this.lids.forEach((bone) => bone.scale.set(1, Math.max(0.03, lid), 1))
    this.eyes.forEach((bone, k) => {
      const side = k ? 1 : -1
      bone.position.set(side * r * 0.35 + p.gaze[0] * r * 0.09, r * 0.98 + p.gaze[1] * r * 0.11, r * 0.94 - (p.gaze[0] * side > 0 ? Math.abs(p.gaze[0]) * r * 0.05 : 0))
      bone.scale.setScalar(lid > 0.9 ? 0.5 : wide)
    })
    this.brows.forEach((bone, k) => {
      bone.position.y = r * (1.42 + 0.16 * p.brow - 0.05 * lid)
      bone.rotation.z = (k ? -1 : 1) * (0.12 + 0.35 * p.brow * p.oh)
    })
    this.smile.scale.set(Math.max(0.02, 0.45 + 0.6 * p.smile) * (1 - 0.95 * Math.min(1, p.oh * 1.4)), Math.max(0.05, p.smile), 1)
    this.oh.scale.setScalar(Math.max(0.01, p.oh))
    this.stars.forEach((star, k) => {
      const a = time * 4 + (k / 4) * Math.PI * 2
      star.position.set(Math.cos(a) * r * 1.35, this.size.hip * 0.35 + neck + r * 2.35 + 0.05 * Math.sin(a * 2) + (this.root.position.y < -0.05 ? this.size.hip * 0.4 : 0), Math.sin(a) * r * 1.35)
      star.scale.setScalar(Math.max(1e-3, p.dizzy))
    })
  }
}
