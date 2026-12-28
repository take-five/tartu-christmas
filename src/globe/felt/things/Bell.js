import * as THREE from 'three'
import { pullAt } from '../../wake/swing.js'
import { Copies } from './Copies.js'
import { BELL_REST, FRAME } from './rest.js'

/** The tassel ends this high above the snow, and it is this long, in metres. */
const [LOW, TASSEL] = [0.62, 0.45]
/** Metres that the hand pulls the rope down. */
const PULL = 0.42
/** The clapper hangs this far below the beam in a bell of size 1, and it meets the bell at this angle. */
const [PIVOT, MEETS] = [-0.1, 0.4]
/** The light of the lanterns on the frame, see material.js. */
const LANTERNS = 1.9
/** They are large, so the simpler models are enough only from further away. */
const FAR = 2
/** Metres to the eye from which the rope and the clapper are not drawn, and the same for the frame. The tower of the town hall is in sight from further away. */
const [THIN, FRAMED] = [80, 200]
const { round, sin, tanh } = Math

/**
 * A bell with its rope: the bell hangs below the point `at` and swings along `n` [x, z], and the rope hangs from the point `rope`. `ground` is the height of the snow below it.
 * `large` is the size of the bell, and `swing` is one of wake/swing.js. `sides` are the places of the halves of a frame, and `bows` those of knitted bows, as for Copies.
 */
export class Bell {
  constructor(world, { at, n, large, swing, rope, ground, sides = [], bows = [] }, prepare) {
    this.swing = swing
    this.long = rope[1] - ground - LOW - TASSEL
    this.metres = round(this.long)
    this.place = new THREE.Matrix4().makeRotationY(Math.atan2(n[0], n[1])).setPosition(...at)
    this.large = new THREE.Matrix4().makeScale(large, large, large)
    this.rope = new THREE.Vector3(...rope)
    const one = { at, close: FAR, sight: sides.length ? FRAMED : Infinity }
    const thin = { at, close: FAR, sight: THIN }
    this.copies = new Copies(world, 'bell', {
      rest: BELL_REST, prepare, glow: { value: new THREE.Vector3(LANTERNS, 0, 0) },
      places: { Side: sides.map((side) => ({ size: 1 / FRAME, close: FAR, sight: FRAMED, ...side })), Bow: bows.map((bow) => ({ sight: FRAMED, ...bow })), Bell: [one], Clapper: [{ ...thin }], Strand: Array.from({ length: this.metres }, () => ({ ...thin })), Tassel: [{ ...thin }] },
    })
    this.ready = this.copies.ready.catch((error) => console.warn('A bell is missing:', error))
    this.update(0, 0, true)
  }

  /** `t` is the seconds since the pull, and `time` lets the rope move a little in the wind. */
  update(t, time, isStill) {
    const { copies, swing, long, metres } = this
    const angle = swing.swingAt(t)
    const bell = new THREE.Matrix4().makeRotationX(angle).premultiply(this.place).multiply(this.large)
    // The clapper is ahead of the bell and meets its wall at each stroke.
    const clapper = new THREE.Matrix4().makeRotationX(MEETS * tanh(5 * angle)).setPosition(0, PIVOT, 0).premultiply(bell)
    copies.put('Bell', 0, bell)
    copies.put('Clapper', 0, clapper)
    const sway = isStill ? 0 : 0.018
    const rope = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(sway * sin(time * 1.1), 0, sway * sin(time * 0.83 + 1))).setPosition(this.rope)
    const metre = (long + PULL * pullAt(t)) / metres
    for (let i = 0; i < metres; i++) copies.put('Strand', i, new THREE.Matrix4().makeScale(1, metre, 1).setPosition(0, -i * metre, 0).premultiply(rope))
    copies.put('Tassel', 0, new THREE.Matrix4().makeTranslation(0, -metres * metre, 0).premultiply(rope))
    copies.update()
  }
}
