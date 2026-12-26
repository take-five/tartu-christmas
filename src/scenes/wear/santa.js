import * as THREE from 'three'
import { rng } from '../../random.js'
import { around, girth, smooth } from './Wearer.js'
import { layer } from './cloth.js'
import { coatOutline } from './coat.js'
import { hatRing } from './headwear.js'
import { addBeltedCoat, jointsNear } from './overcoat.js'
import { underBeard } from './underBeard.js'

const TURN = Math.PI * 2
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const clamp = (v) => Math.max(0, Math.min(1, v))
const FUR = '#f2efe8'
const RED = '#a3161c'
const fur = (x, y) => [x, y, layer('fur')]

/**
 * The coat of Jõuluvana: red wool down to the boots with a woven belt, and white fur along the front, at the hem and at the wrists.
 * The coat of the character has to be red too. It takes too long for one frame, so it is made in parts.
 */
export function* addSantaCoat(outfit, wearer, { waist, hem = 0.2 }) {
  const on = yield* addBeltedCoat(outfit, wearer, { waist, hem, colour: RED, wide: 0.12, front: false })
  yield
  const random = rng(12)
  const rough = () => random.range(-0.004, 0.004)
  // The fur at the hem is a thick roll: its rows go up inside and down outside.
  const roll = [[0.004, 0.0], [-0.012, 0.012], [0, 0.03], [0.05, 0.034], [0.085, 0.022], [0.09, 0.0]]
  const loop = Array.from({ length: 64 }, rough)
  outfit.sheet(roll.length, 65, (i, k) => {
    const angle = (k / 64) * TURN
    const { r, bones } = on(angle, hem + Math.max(0, roll[i][0]))
    const out = r + roll[i][1] + loop[(k + i * 7) % 64]
    return { p: [Math.sin(angle) * out, hem + roll[i][0], Math.cos(angle) * out], bones, colour: FUR, motif: fur((k / 64) * 6, i / 6) }
  })
  // The strip along the front has one part on the skirt and one on the chest, and the belt lies between them.
  const strip = (rows, spot) => outfit.sheetInSteps(rows, 7, (i, k) => {
    const share = (k / 6) * 2 - 1
    const { r, y, bones } = spot(i / (rows - 1), share)
    const out = r + 0.024 * Math.sqrt(1 - share ** 2 * 0.98) + rough() * (Math.abs(share) < 1 ? 1 : 0)
    const x = share * 0.045
    return { p: [x, y, Math.sqrt(out ** 2 - x ** 2)], bones, colour: FUR, motif: fur(k / 14, (y * 3) % 40) }
  })
  yield* strip(14, (t, share) => {
    const y = mix(waist - 0.045, hem + 0.06, t)
    return { ...on((share * 0.045) / 0.3, y), y }
  })
  yield
  const outer = coatOutline(wearer, { isClose: true, low: waist, high: waist + 0.6, count: 64 })
  const chest = wearer.body.filter((b) => b.part === 'coat' && !b.isArm && b.p.z > 0).map((b) => ({ ...b, at: b.p }))
  const top = wearer.joints.Neck.origin.y - 0.03
  yield* strip(12, (t, share) => {
    const y = mix(waist + 0.02, top, t)
    const radii = outer(y)
    const r = Math.max(...[-0.12, 0, 0.12].map((a) => around(radii, a))) + 0.008
    const near = jointsNear(chest, new THREE.Vector3(share * 0.045, y, r))
    return { r, y, bones: near.map(([name, w]) => [outfit.bodyBone(wearer, name), w]) }
  })
  yield
  for (const side of ['L', 'R']) addCuff(outfit, wearer, side)
}

/** A roll of fur around the end of a sleeve. */
function addCuff(outfit, wearer, side) {
  const [elbow, wrist] = ['Forearm', 'Hand'].map((name) => wearer.joints[side + name].origin)
  const axis = wrist.clone().sub(elbow)
  const length = axis.length()
  axis.normalize()
  const middle = elbow.clone().addScaledVector(axis, length * 0.94)
  const sleeve = wearer.body.filter(({ part, isArm }) => part === 'coat' && isArm).map(({ p }) => p.clone().sub(middle)).filter((p) => Math.abs(p.dot(axis)) < 0.05 && p.length() < 0.15)
  const radius = Math.max(...sleeve.map((p) => p.addScaledVector(axis, -p.dot(axis)).length()))
  const ring = new THREE.TorusGeometry(radius + 0.002, 0.024, 8, 20).scale(1, 1, 1.5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis)).translate(...middle)
  outfit.shape(ring, { bones: [[outfit.bodyBone(wearer, `${side}Forearm`), 1]], colour: FUR })
}

/** A red hat with a wide band of fur. Its tip hangs to the back and to the left. */
export function addSantaHat(outfit, wearer) {
  const ring = hatRing(wearer, 0.05)
  const head = [[outfit.bodyBone(wearer, 'Head'), 1]]
  const random = rng(8)
  const columns = 33
  const wave = Array.from({ length: columns - 1 }, () => random.range(-0.004, 0.004))
  // [height above the ring, metres outside the head]
  const band = [[-0.012, -0.004], [-0.022, 0.016], [-0.006, 0.032], [0.022, 0.034], [0.044, 0.022], [0.046, 0.004]]
  const tilt = 0.12
  outfit.sheet(band.length, columns, (i, k) => {
    const angle = (k / (columns - 1)) * TURN
    const r = around(ring.radii, angle) + band[i][1] + wave[(k + i * 5) % (columns - 1)]
    const z = Math.cos(angle) * r
    return { p: [ring.x + Math.sin(angle) * r, ring.base + band[i][0] + z * tilt, ring.z + z], bones: head, colour: FUR, motif: fur((k / (columns - 1)) * 4, i / 6) }
  })
  // The middles of the rings of the red cloth, with the share of the width that is left.
  const path = [[0, 0.036, 0, 1.03], [0, 0.085, -0.004, 0.98], [0.004, 0.125, -0.02, 0.84], [0.014, 0.15, -0.05, 0.64], [0.03, 0.15, -0.088, 0.46], [0.048, 0.125, -0.118, 0.32], [0.06, 0.085, -0.138, 0.2], [0.066, 0.045, -0.148, 0.09]]
  const lean = [0, 0, 0.25, 0.7, 1.2, 1.8, 2.3, 2.6]
  outfit.sheet(path.length, columns, (i, k) => {
    const angle = (k / (columns - 1)) * TURN
    const [x, y, z, share] = path[i]
    const r = (around(ring.radii, angle) + 0.006) * share
    const [side, front] = [Math.sin(angle) * r, Math.cos(angle) * r]
    // A ring of the hanging part leans over with the cloth.
    return { p: [ring.x + x + side, ring.base + y + front * (Math.sin(lean[i]) + (i ? 0 : tilt)) + 0.003 * Math.sin(angle * 5 + i), ring.z + z + front * Math.cos(lean[i])], bones: head, colour: RED, motif: [(angle / TURN) * 5, i, layer('wool')] }
  })
  const [x, y, z] = path.at(-1)
  outfit.shape(new THREE.IcosahedronGeometry(0.036, 2).translate(ring.x + x, ring.base + y - 0.02, ring.z + z - 0.006), { bones: head, colour: FUR })
}

export const BEARD = { rows: 13, columns: 27, half: 1.8 }

/** The distance from an upright axis to the outermost of some faces, as a function (angle, y). A face is not the same on both sides, and `ringAt` hides that. */
function surfaceOf(faces, { x, z }) {
  const corners = faces.map((face) => face.map(({ p }) => p))
  const [ray, hit] = [new THREE.Ray(), new THREE.Vector3()]
  return (angle, y) => {
    ray.origin.set(x, y, z)
    ray.direction.set(Math.sin(angle), 0, Math.cos(angle))
    return Math.max(0, ...corners.map((face) => (ray.intersectTriangle(...face, false, hit) ? hit.distanceTo(ray.origin) : 0)))
  }
}

/** A long white beard with a moustache and white eyebrows. Its upper part moves with the head, and the lower one with the coat below it. It is made in parts, as the coat. */
export function* addBeard(outfit, wearer) {
  const { eye } = wearer.person.character
  const { rows, columns, half } = BEARD
  const face = wearer.body.filter(({ part, p }) => part === 'skin' && p.y > eye - 0.16 && p.y < eye + 0.04).map(({ p }) => p)
  const [low, high] = [Math.min(...face.map((p) => p.z)), Math.max(...face.map((p) => p.z))]
  const centre = { x: 0, z: mix(low, high, 0.42) }
  const ringAt = (y) => smooth(girth(face.filter((p) => Math.abs(p.y - y) < 0.018), centre, 32), 1)
  const rings = Array.from({ length: 6 }, (_, i) => ringAt(eye - 0.02 - i * 0.02))
  const skin = (angle, y) => around(rings[Math.max(0, Math.min(5, Math.round((eye - 0.02 - y) / 0.02)))], angle)
  yield
  const surface = surfaceOf(wearer.faces(['skin'], { isClose: true, low: eye - 0.16, high: eye + 0.08 }), centre)
  yield
  const first = eye - 0.1
  const over = yield* underBeard(wearer, { first, z: centre.z, fur: wearer.joints.Neck.origin.y - 0.03 })
  yield
  const head = outfit.bodyBone(wearer, 'Head')
  const chest = wearer.body.filter((b) => b.part === 'coat' && !b.isArm && b.p.z > 0).map((b) => ({ ...b, at: b.p }))
  const at = new THREE.Vector3()
  /** `lies` is 0 at the chin and 1 where the beard lies on the coat. */
  const bonesAt = (p, lies) => [[head, 1 - lies], ...(lies ? jointsNear(chest, at.set(...p)).map(([name, w]) => [outfit.bodyBone(wearer, name), w * lies]) : [])]
  const random = rng(3)
  const dents = Array.from({ length: rows * columns }, () => random.range(-0.005, 0.005))
  yield* outfit.sheetInSteps(rows, columns, (i, k) => {
    const share = (k / (columns - 1)) * 2 - 1
    const side = Math.abs(share)
    const t = i / (rows - 1)
    // The upper edge runs from the ear along the cheek and below the mouth.
    const top = eye - mix(0.092, 0.03, clamp((side - 0.18) / 0.72) ** 0.8)
    const bottom = eye - mix(0.42, 0.13, side ** 1.5)
    const y = mix(top, bottom, t)
    // Below the chin it becomes narrow.
    const hangs = clamp((first - y) / 0.3)
    const angle = share * half * (1 - 0.8 * Math.sqrt(hangs))
    // It is thinner where it lies on the coat.
    const thick = mix(0.03, 0.02, hangs) * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.02)) ** 0.6 * (1 - side ** 6 * 0.7)
    const base = mix(skin(angle, y), Math.max(skin(angle, first), over(angle, y, t ** 3) + mix(0.02, 0.013, clamp(hangs * 2.5)) * (1 - 0.4 * t ** 3)), clamp((eye - 0.075 - y) / 0.05))
    const lies = ease(clamp(hangs * 1.4))
    // The upper edge is just below the skin. Otherwise one looks into the beard from above. The next row lies on the scarf already.
    const r = (!i && surface(angle, y) - 0.003) || base - 0.004 + thick + (i && i < rows - 1 ? dents[i * columns + k] : 0)
    const p = [Math.sin(angle) * r, y, centre.z + Math.cos(angle) * r + 0.004]
    return {
      p, bones: bonesAt(p, lies), colour: '#efece6', motif: [share * 1.6, t * 1.5, layer('beard')],
    }
  })
  yield
  // The moustache.
  const lip = around(ringAt(eye - 0.062), 0)
  const bones = [[head, 1]]
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([[0.002, -0.056, 0.006], [0.022, -0.061, 0.004], [0.04, -0.076, -0.008], [0.048, -0.1, -0.018]].map(([x, y, z]) => new THREE.Vector3(s * x, eye + y, centre.z + lip + z)))
    outfit.sheet(9, 9, (i, k) => {
      const t = i / 8
      const middle = curve.getPoint(t)
      const a = (k / 8) * TURN
      const r = 0.0135 * Math.sin(Math.PI * mix(0.18, 0.97, t)) ** 0.7
      return { p: [middle.x, middle.y + Math.sin(a) * r, middle.z + Math.cos(a) * r], bones, colour: '#f6f3ee', motif: [k / 16, t * 0.5, layer('beard')] }
    })
    // The eyebrow lies on the skin.
    outfit.sheet(5, 7, (i, k) => {
      const angle = s * mix(0.14, 0.62, k / 6)
      const up = (i / 4) * 2 - 1
      const y = eye + 0.021 + 0.007 * Math.sin((k / 6) * Math.PI) + up * 0.0065 * (1 - 0.4 * (k / 6))
      const r = surface(angle, y) + 0.007 * Math.sqrt(1 - up ** 2) * (1 - 0.6 * (k / 6)) + (i % 4 ? 0.001 : -0.001)
      return { p: [Math.sin(angle) * r, y, centre.z + Math.cos(angle) * r], bones, colour: '#e6e2da', motif: [i / 16, k / 12, layer('beard')] }
    })
  }
}

/** A linen sack on the ground beside a person, whose left hand holds its neck. */
export function addSack(outfit, wearer) {
  const bone = outfit.bone()
  const bones = [[bone, 1]]
  const size = wearer.person.scale
  // [height, radius, metres from the hand to the outer side]
  const form = [[0, 0.02, 0.19], [0.0, 0.2, 0.19], [0.05, 0.255, 0.19], [0.2, 0.28, 0.185], [0.38, 0.265, 0.165], [0.54, 0.21, 0.12], [0.64, 0.12, 0.055], [0.71, 0.05, 0.01], [0.75, 0.032, 0], [0.8, 0.026, 0], [0.83, 0.004, 0]]
  outfit.sheet(form.length, 25, (i, k) => {
    const angle = (k / 24) * TURN
    const [y, r, out] = form[i]
    const bump = y > 0.02 && y < 0.66 ? 1 + 0.05 * Math.sin(angle * 3 + i) + 0.03 * Math.sin(angle * 7 - i * 2) : 1 + (y > 0.7 ? 0.14 * Math.sin(angle * 8) : 0)
    return { p: [out + Math.sin(angle) * r * bump, y, Math.cos(angle) * r * bump], bones, colour: '#8f7552', motif: [(angle / TURN) * 9, y * 6, layer('wool')] }
  })
  outfit.shape(new THREE.TorusGeometry(0.038, 0.009, 6, 14).rotateX(Math.PI / 2).translate(0, 0.735, 0), { bones, colour: '#a3262a' })
  outfit.each(() => {
    const { heading, y } = wearer.person
    const grip = wearer.grip('L')
    // The neck of the sack is as high as the hand.
    outfit.matrixOf(bone).makeRotationY(heading).scale(new THREE.Vector3(size, (grip.y - y) / 0.79, size)).setPosition(grip.x, y, grip.z)
  })
}
