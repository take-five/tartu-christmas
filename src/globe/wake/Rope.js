import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'
import { pullAt } from './swing.js'

/** The tassel ends this high above the snow, and it is this long, in metres. */
const [LOW, TASSEL] = [0.62, 0.45]
const THICK = 0.055
/** Metres that the hand pulls it down. */
const PULL = 0.42
const [RED, CREAM, GOLD] = ['#d02a38', '#fff2dc', '#f0b040'].map(rgb)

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

/** A bell rope that hangs from the point [x, y, z]. `ground` is the height of the snow below it. */
export class Rope {
  constructor([x, y, z], ground, fabric) {
    this.long = y - ground - LOW - TASSEL
    const rope = new MeshBuilder()
    weave(rope, this.long)
    this.mesh = rope.mesh(fabric)
    this.mesh.position.set(x, y, z)
  }

  /** `t` is the seconds since the pull, and `time` lets the rope move a little in the wind. */
  update(t, time, isStill) {
    this.mesh.scale.y = 1 + (PULL / this.long) * pullAt(t)
    const sway = isStill ? 0 : 0.018
    this.mesh.rotation.set(sway * Math.sin(time * 1.1), 0, sway * Math.sin(time * 0.83 + 1))
  }
}
