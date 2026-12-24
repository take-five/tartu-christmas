import * as THREE from 'three'
import { FORE, KNUCKLES, UPPER } from '../stories/arm.js'
import { layer } from './cloth.js'

const ahead = new THREE.Matrix4().makeTranslation(0, 0, KNUCKLES)
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)
const [WOOL, CREAM, COAT] = [[0.4, 0.035, 0.045], [0.62, 0.55, 0.43], [0.085, 0.115, 0.175]]
/** The knitted bands on the back of the hand: from and to, in metres from the middle of the palm. */
const BANDS = [[-0.03, -0.022], [-0.014, 0.004], [0.012, 0.02]]
/** The mitten from the wrist to the finger tips: the place, half the width and half the height, in metres. */
const FORM = [[-0.112, 0.024, 0.018], [-0.095, 0.03, 0.0215], [-0.07, 0.036, 0.021], [-0.03, 0.042, 0.02], [0.01, 0.043, 0.018], [0.045, 0.041, 0.016], [0.068, 0.035, 0.014], [0.083, 0.024, 0.011], [0.091, 0.011, 0.007], [0.093, 0.001, 0.001]]
const shade = (colour, v) => colour.map((c) => c * v)
const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The creases of the sleeve: metres from the hem, the angle of the middle, how far each goes around, its lean, and its depth. The numbers are guesses. */
const CREASES = Array.from({ length: 26 }, (_, i) => {
  const [a, b, c] = [2.4, 5.3, 3.1].map((v) => (Math.sin(i * v + 1) + 1) / 2)
  return { s: 0.034 + i * 0.0205 + 0.012 * (a - 0.5), a: i * 2.4 + a, half: 0.9 + 1.1 * b, lean: 0.022 * (c - 0.5), deep: 0.45 + 0.55 * a }
})
const NARROW = 0.0075

/** How deep the cloth lies at `s` metres from the hem and the angle `a`, from 0 to 1. A crease goes around a part of the arm. */
function crease(s, a) {
  let depth = 0
  for (const one of CREASES) {
    if (Math.abs(s - one.s) > 0.05) continue
    const aside = Math.atan2(Math.sin(a - one.a), Math.cos(a - one.a))
    const away = (s - one.s - one.lean * aside) / NARROW
    depth = Math.max(depth, one.deep * smooth(one.half, one.half * 0.3, Math.abs(aside)) * Math.exp(-away * away))
  }
  return depth
}

/** The mitten and the sleeve of the player. `arm()` returns the arm from armTo(), or null while the player keeps the hand back. */
export function addMitten(outfit, arm) {
  const [palm, fingers, fore, upper] = Array.from({ length: 4 }, () => outfit.bone())
  const around = 20
  const fine = 5
  outfit.sheet((FORM.length - 1) * fine + 1, around + 1, (i, k) => {
    const at = i / fine
    const [from, to] = [FORM[Math.floor(at)], FORM[Math.ceil(at)]]
    const [z, w, h] = from.map((v, n) => v + (to[n] - v) * (at % 1))
    const a = (k / around) * Math.PI * 2
    // The hand is flat below and round above.
    const high = Math.sin(a)
    const p = [Math.cos(a) * w, h * (high < 0 ? 1 - Math.sqrt(-high) : 1 + high * 1.1), z - KNUCKLES]
    const share = smooth(-0.01, 0.04, z)
    // The ribs of the cuff, and the rows of stitches of the hand.
    const knit = z < -0.055 ? (k % 2 ? 0.55 : 1.05) : (k + i) % 2 ? 0.8 : 1.05
    const wool = BANDS.some(([a, b]) => z > a && z < b) ? CREAM : WOOL
    return { p, bones: [[palm, 1 - share], [fingers, share]].filter(([, v]) => v > 0), colour: shade(wool, knit * (0.75 + 0.25 * Math.max(0, high))), motif: [(k / around) * 3, z * 15, layer('wool')] }
  })
  // The thumb of a right hand is on the left, and lies beside the hand.
  const thumb = new THREE.SphereGeometry(1, 12, 9).scale(0.0165, 0.0155, 0.043).rotateY(0.45).translate(0.046, 0.017, -0.008 - KNUCKLES)
  outfit.shape(thumb, { bones: [[palm, 1]], colour: shade(WOOL, 0.92) })

  // The sleeve begins with a lip inside the hem, and its hem covers the wrist.
  const HEM = -0.022
  const long = FORE + UPPER - HEM
  const [rows, columns] = [120, 24]
  outfit.sheet(rows + 2, columns + 1, (i, k) => {
    const a = (k / columns) * Math.PI * 2
    const s = Math.max(0, ((i - 2) / (rows - 1)) * long)
    const isBand = s < 0.022
    const deep = isBand ? 0 : crease(s, a)
    const r = i === 0 ? 0.034 : i === 1 ? 0.037 : 0.0395 + 0.007 * smooth(0.012, 0.045, s) + 0.016 * smooth(0, 0.4, s) - 0.009 * deep + 0.0015 * Math.sin(3 * a + s * 40)
    const z = i === 0 ? HEM + 0.02 : HEM + s
    const dark = i === 0 ? 0.35 : isBand ? 0.75 : 1.08 - 0.68 * deep
    // Two bones bend the cloth at the elbow. Both have their zero there.
    const share = smooth(FORE - 0.05, FORE + 0.05, z)
    return { p: [Math.cos(a) * r, Math.sin(a) * r * 0.92, z - FORE], bones: [[fore, 1 - share], [upper, share]].filter(([, w]) => w > 0), colour: shade(COAT, dark), motif: [(k / columns) * 5, s * 15, layer('wool')] }
  })
  const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  /** From one joint to the next along z. Both parts share the side of the elbow, so the cloth does not twist. */
  const lay = (bone, from, to, elbow) => {
    z.copy(to).sub(from).normalize()
    y.crossVectors(z, x).normalize()
    outfit.matrixOf(bone).makeBasis(x.clone().normalize(), y, z).setPosition(elbow)
  }
  outfit.each(() => {
    const now = arm()
    if (!now) return [palm, fingers, fore, upper].forEach((bone) => outfit.matrixOf(bone).copy(HIDDEN))
    const { wrist, elbow, shoulder } = now
    outfit.matrixOf(palm).copy(now.palm).multiply(ahead)
    outfit.matrixOf(fingers).copy(now.fingers)
    // The axis of the joint is square to both parts.
    x.crossVectors(y.copy(elbow).sub(wrist), z.copy(shoulder).sub(elbow)).normalize()
    lay(fore, wrist, elbow, elbow)
    lay(upper, elbow, shoulder, elbow)
  })
}
