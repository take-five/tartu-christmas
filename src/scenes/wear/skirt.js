import * as THREE from 'three'
import { around } from './Wearer.js'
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
 * `top` and `hem` are heights, `radii` is the ring at the top, and `wide` is how much wider the hem is. A `shape(angle, t)` replaces
 * these two for cloth that has to lie around something, where t is 0 at the top and 1 at the hem. `waist(angle)` returns the bones of the top,
 * and the share `held` of the height does not move away from the waist, because a belt lies on it.
 * A leg moves the middle of cloth that `isTight` almost as far as itself, because a thick coat is between them. The hem swings with the middle.
 * The result is a function (angle, y) for things that hang on the cloth: { r, bones }.
 */
export function addSkirt(outfit, wearer, { top, hem, radii, wide, shape = (angle, t) => around(radii, angle) + wide * t ** 1.2, waist, held = 0, pattern, colour, repeat = 5, pleat = 0.012, panel, leg = 0.11, front, isTight }) {
  const middle = mix(top, hem, 0.45)
  const levels = [middle, hem]
  const pelvis = [[outfit.bodyBone(wearer, 'Pelvis'), 1]]
  const columns = levels.map((y, l) => Array.from({ length: COLUMNS }, (_, c) => ({ bone: outfit.bone(), y, out: 0, rest: shape(angleOf(c), l ? 1 : 0.45) })))

  /** Weights for a point: between two columns, and between the top, the middle and the hem. */
  const weigh = (angle, t) => {
    const f = ((angle / TURN) * COLUMNS + COLUMNS) % COLUMNS
    const [c, share] = [Math.floor(f), f - Math.floor(f)]
    const upper = t < 0.45
    const u = upper ? (Math.max(0, t - held) / (0.45 - held)) ** (held ? 0.8 : 0.6) : (t - 0.45) / 0.55
    const ring = (list, w) => [[list[c % COLUMNS].bone, w * (1 - share)], [list[(c + 1) % COLUMNS].bone, w * share]]
    return upper ? [...(waist?.(angle) ?? pelvis).map(([bone, w]) => [bone, w * (1 - u)]), ...ring(columns[0], u)] : [...ring(columns[0], 1 - u), ...ring(columns[1], u)]
  }
  const count = PLEATS * PER_PLEAT + 1
  const sheet = (from, to, points, lift, paint) => outfit.sheet(ROWS, points, (i, k) => {
    const t = held ? i && mix(held, 1, (i - 1) / (ROWS - 2)) : i / (ROWS - 1)
    const angle = mix(from, to, k / (points - 1))
    const wave = pleat * Math.min(1, t * 2.5) * Math.sin(angle * PLEATS + Math.sin(angle * 3) * 0.8)
    const r = shape(angle, t) + wave + lift
    const y = mix(top, hem, t) + (lift ? 0.035 * t : 0)
    return { p: [Math.sin(angle) * r, y, Math.cos(angle) * r], bones: weigh(angle, t), ...paint(angle, y, t) }
  })
  sheet(0, TURN, count, 0, (angle, y, t) => ({ colour: front && Math.min(angle, TURN - angle) < 0.05 ? '#0c0c0e' : colour, motif: [(angle / TURN) * repeat, t * 3, layer(pattern)] }))
  if (panel) sheet(-panel.half, panel.half, 25, 0.014, (angle, y) => ({ motif: [(angle * 0.27) / 0.13, y / 0.13, layer(panel.pattern)] }))

  const shift = new THREE.Vector3()
  const legs = ['L', 'R'].map((side) => ['Thigh', 'Calf', 'Foot'].map((name) => side + name))
  const standing = legs.map((names) => names.map((name) => wearer.joints[name].origin))
  outfit.each((dt) => {
    const hip = wearer.joint('Pelvis')
    shift.subVectors(hip, wearer.joints.Pelvis.origin)
    const posed = legs.map((names) => names.map((name) => wearer.joint(name)))
    for (const [l, list] of columns.entries()) {
      // The knee of a step is above the middle of the skirt.
      const heights = [0, 0.12].map((up) => list[0].y + up)
      const at = posed.flatMap((joints) => heights.map((y) => legAt(joints, y + shift.y)))
      const before = isTight && standing.flatMap((joints) => heights.map((y) => legAt(joints, y)))
      list.forEach((column, c) => {
        const [dx, dz] = [Math.sin(angleOf(c)), Math.cos(angleOf(c))]
        const reach = Math.max(...at.map(([x, z]) => (x - shift.x) * dx + (z - shift.z) * dz)) + leg
        const moved = isTight ? l ? columns[0][c].out * 0.85 : 0.7 * Math.max(...at.map(([x, z], i) => (x - shift.x - before[i][0]) * dx + (z - shift.z - before[i][1]) * dz)) : 0
        const push = Math.max(0, reach - column.rest, moved)
        column.out = push > column.out ? push : mix(column.out, push, Math.min(1, dt * FALL))
        outfit.matrixOf(column.bone).makeTranslation(shift.x + dx * column.out, shift.y, shift.z + dz * column.out).premultiply(wearer.place)
      })
    }
  })
  return (angle, y) => {
    const t = Math.max(0, Math.min(1, (top - y) / (top - hem)))
    return { r: shape(angle, t), bones: weigh(angle, t) }
  }
}
