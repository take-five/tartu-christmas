import * as THREE from 'three'
import { around, girth, smooth } from './Wearer.js'
import { layer } from './cloth.js'

const COLUMNS = 16
const PLEATS = 22
/** Points around the skirt for one pleat, and rows from the top to the hem. */
const [PER_PLEAT, ROWS] = [4, 8]
/** Cloth moves back to its place with this share of the way in one second. */
const FALL = 7
const TURN = Math.PI * 2
const mix = (a, b, t) => a + (b - a) * t

const angleOf = (column) => (column / COLUMNS) * TURN

/** The place where a leg passes a height, in the frame of the person. */
function legAt(joints, y) {
  for (let i = 1; i < joints.length; i++) {
    const [a, b] = [joints[i - 1], joints[i]]
    if (b.y > y) continue
    const t = (a.y - y) / (a.y - b.y || 1)
    return [mix(a.x, b.x, t), mix(a.z, b.z, t)]
  }
  return [joints.at(-1).x, joints.at(-1).z]
}

/**
 * A skirt or the lower part of a long coat. Its hem has no simulation of cloth. In each frame the legs push
 * columns of the cloth out, and the columns fall back slowly, so a leg does not come through.
 * `top` and `hem` are heights, `radii` is the ring at the top, and `wide` is how much wider the hem is.
 */
export function addSkirt(outfit, wearer, { top, hem, radii, wide, pattern, colour, repeat = 5, pleat = 0.012, panel, leg = 0.11, front }) {
  const middle = mix(top, hem, 0.45)
  const levels = [middle, hem]
  const flare = (t) => wide * t ** 1.2
  const pelvis = outfit.bodyBone(wearer, 'Pelvis')
  const columns = levels.map((y, l) => Array.from({ length: COLUMNS }, (_, c) => ({ bone: outfit.bone(), y, out: 0, rest: around(radii, angleOf(c)) + flare(l ? 1 : 0.45) })))

  /** Weights for a point: between two columns, and between the top, the middle and the hem. */
  const weigh = (angle, t) => {
    const f = ((angle / TURN) * COLUMNS + COLUMNS) % COLUMNS
    const [c, share] = [Math.floor(f), f - Math.floor(f)]
    const upper = t < 0.45
    const u = upper ? (t / 0.45) ** 0.6 : (t - 0.45) / 0.55
    const ring = (list, w) => [[list[c % COLUMNS].bone, w * (1 - share)], [list[(c + 1) % COLUMNS].bone, w * share]]
    return upper ? [[pelvis, 1 - u], ...ring(columns[0], u)] : [...ring(columns[0], 1 - u), ...ring(columns[1], u)]
  }
  const count = PLEATS * PER_PLEAT + 1
  const sheet = (from, to, points, lift, paint) => outfit.sheet(ROWS, points, (i, k) => {
    const t = i / (ROWS - 1)
    const angle = mix(from, to, k / (points - 1))
    const wave = pleat * Math.min(1, t * 2.5) * Math.sin(angle * PLEATS + Math.sin(angle * 3) * 0.8)
    const r = around(radii, angle) + flare(t) + wave + lift
    const y = mix(top, hem, t) + (lift ? 0.035 * t : 0)
    return { p: [Math.sin(angle) * r, y, Math.cos(angle) * r], bones: weigh(angle, t), ...paint(angle, y, t) }
  })
  sheet(0, TURN, count, 0, (angle, y, t) => ({ colour: front && Math.min(angle, TURN - angle) < 0.05 ? '#0c0c0e' : colour, motif: [(angle / TURN) * repeat, t * 3, layer(pattern)] }))
  if (panel) sheet(-panel.half, panel.half, 25, 0.014, (angle, y) => ({ motif: [(angle * 0.27) / 0.13, y / 0.13, layer(panel.pattern)] }))

  const shift = new THREE.Vector3()
  const legs = ['L', 'R'].map((side) => ['Thigh', 'Calf', 'Foot'].map((name) => side + name))
  outfit.each((dt) => {
    const hip = wearer.joint('Pelvis')
    shift.subVectors(hip, wearer.joints.Pelvis.origin)
    const posed = legs.map((names) => names.map((name) => wearer.joint(name)))
    for (const list of columns) {
      // The knee of a step is above the middle of the skirt.
      const at = posed.flatMap((joints) => [0, 0.12].map((up) => legAt(joints, list[0].y + shift.y + up)))
      list.forEach((column, c) => {
        const [dx, dz] = [Math.sin(angleOf(c)), Math.cos(angleOf(c))]
        const reach = Math.max(...at.map(([x, z]) => (x - shift.x) * dx + (z - shift.z) * dz)) + leg
        const push = Math.max(0, reach - column.rest)
        column.out = push > column.out ? push : mix(column.out, push, Math.min(1, dt * FALL))
        outfit.matrixOf(column.bone).makeTranslation(shift.x + dx * column.out, shift.y, shift.z + dz * column.out).premultiply(wearer.place)
      })
    }
  })
}

const isTorso = (b) => b.part === 'coat' && !b.isArm

/** The lower edge of the coat of a character. */
export const coatHem = (wearer) => Math.min(...wearer.body.filter(isTorso).map(({ p }) => p.y))

/** The ring around the coat between two heights. */
export function coatRing(wearer, low, high, more = 0) {
  return smooth(girth(wearer.body.filter((b) => isTorso(b) && b.p.y > low && b.p.y < high).map(({ p }) => p), {}, 32), 2).map((r) => r + more)
}
