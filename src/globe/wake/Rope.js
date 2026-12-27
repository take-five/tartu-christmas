import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'
import { pullAt } from './swing.js'

/** The rope hangs beside the steps of the door: metres to the side of the middle of the front, before the wall, and up to its arm. */
const [SIDE, OUT, HIGH] = [3.15, 1.15, 4.3]
/** Its tassel ends this high above the snow. */
const LOW = 0.62
const THICK = 0.055
/** Metres that the hand pulls it down. */
const PULL = 0.42
const [RED, CREAM, GOLD, IRON] = ['#d02a38', '#fff2dc', '#f0b040', '#3a3236'].map(rgb)

/** Two strands of wool, red and cream, that wind around each other, with a tassel in the form of a big bell flower. */
function weave(builder, long) {
  const turns = long * 2.2
  const count = Math.round(turns * 8)
  for (const [k, colour] of [RED, CREAM].entries()) {
    const points = Array.from({ length: count + 1 }, (_, i) => {
      const t = i / count
      const a = t * turns * Math.PI * 2 + k * Math.PI
      return new THREE.Vector3(Math.cos(a) * THICK * 0.62, -t * long, Math.sin(a) * THICK * 0.62)
    })
    builder.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 2, THICK * 0.8, 6), new THREE.Matrix4(), colour)
  }
  const at = (y) => new THREE.Matrix4().makeTranslation(0, y - long, 0)
  builder.add(new THREE.SphereGeometry(0.15, 14, 10), at(0), RED)
  builder.add(new THREE.TorusGeometry(0.12, 0.035, 6, 16).rotateX(Math.PI / 2), at(-0.12), GOLD)
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2
    const m = new THREE.Matrix4().makeRotationY(a).setPosition(0, -long - 0.14, 0)
    builder.add(new THREE.CylinderGeometry(0.022, 0.034, 0.36, 5).rotateX(-0.2).translate(0, -0.18, 0.12), m, i % 3 ? RED : CREAM)
  }
}

/** The bell rope at the door of the town hall. `front` is its wall frame and `base` the height of the snow before it. */
export class Rope {
  constructor({ front, base }, fabric) {
    const s = front.length / 2 + SIDE
    const [x, y, z] = front.at(s, base + HIGH, OUT)
    Object.assign(this, { x, z, long: HIGH - LOW - 0.45 })
    /** Where the light of the beam meets the snow. */
    this.foot = { x, y: base, z }
    const rope = new MeshBuilder()
    weave(rope, this.long)
    this.mesh = rope.mesh(fabric)
    this.mesh.position.set(x, y, z)
    const arm = new MeshBuilder()
    const wall = { ...front, at: (a, h, d) => front.at(s + a, h, d) }
    arm.box(wall, -0.05, 0.05, base + HIGH, base + HIGH + 0.1, 0, OUT + 0.12, IRON, { back: true })
    arm.box(wall, -0.04, 0.04, base + HIGH - 0.7, base + HIGH, 0, 0.09, IRON, { back: true })
    arm.add(new THREE.TorusGeometry(0.13, 0.035, 6, 16), new THREE.Matrix4().makeRotationY(Math.atan2(front.r[0], front.r[1])).setPosition(...front.at(s, base + HIGH - 0.05, OUT)), GOLD)
    this.arm = arm.mesh(fabric)
  }

  /** `t` is the seconds since the pull, and `time` lets the rope move a little in the wind. */
  update(t, time, isStill) {
    this.mesh.scale.y = 1 + (PULL / this.long) * pullAt(t)
    const sway = isStill ? 0 : 0.018
    this.mesh.rotation.set(sway * Math.sin(time * 1.1), 0, sway * Math.sin(time * 0.83 + 1))
  }
}
