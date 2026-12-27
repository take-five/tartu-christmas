import * as THREE from 'three'
import { mix, smooth } from '../Sewing.js'
import { Body } from '../body.js'
import { freckles } from '../folk/townsfolk.js'
import { Head } from '../head.js'

const vec = (...p) => new THREE.Vector3(...p)
const TURN = Math.PI * 2

/** Heights and widths in metres. The arms and legs have two equal parts, and the forms are the rings of body.js. */
export const HIM = {
  hip: 0.6, stance: 0.1, neck: 1.17, shoulder: [0.2, 1.08], arm: 0.29, leg: 0.27, skull: [0.3, 0.285, 0.285],
  form: [[0.46, 0.3, 0.29], [0.6, 0.315, 0.3], [0.78, 0.285, 0.27], [0.95, 0.235, 0.225], [1.08, 0.185, 0.18], [1.18, 0.14, 0.14], [1.27, 0.12, 0.12]],
}
export const HER = {
  hip: 0.42, stance: 0.095, neck: 0.87, shoulder: [0.18, 0.79], arm: 0.235, leg: 0.18, skull: [0.315, 0.29, 0.295],
  form: [[0.24, 0.43, 0.42], [0.3, 0.42, 0.41], [0.44, 0.33, 0.32], [0.58, 0.25, 0.24], [0.7, 0.215, 0.21], [0.8, 0.17, 0.17], [0.89, 0.13, 0.13], [0.97, 0.11, 0.11]],
}

/** The joints with straight arms to the side and down, for the Body of the crowd and for the bones. */
export function jointsOf({ hip, stance, neck, shoulder, arm, leg, skull }) {
  const joints = { Pelvis: vec(0, hip, 0), Spine: vec(0, mix(hip, shoulder[1], 0.3), 0), Spine1: vec(0, mix(hip, shoulder[1], 0.6), 0), Spine2: vec(0, mix(hip, shoulder[1], 0.9), 0), Neck: vec(0, neck, 0), Head: vec(0, neck + 0.03, 0) }
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const way = vec(s * 0.72, -0.69, 0).normalize()
    const at = vec(s * shoulder[0], shoulder[1], 0)
    joints[`${side}UpperArm`] = at
    joints[`${side}Forearm`] = at.clone().addScaledVector(way, arm)
    joints[`${side}Hand`] = at.clone().addScaledVector(way, arm * 2)
    joints[`${side}Thigh`] = vec(s * stance, hip, 0)
    joints[`${side}Calf`] = vec(s * stance, hip - leg, 0)
    joints[`${side}Foot`] = vec(s * stance, 0.06, 0)
  }
  for (const side of ['L', 'R']) {
    // Only for the direction of a mitten and of a boot.
    const [hand, fore, foot] = ['Hand', 'Forearm', 'Foot'].map((name) => joints[side + name])
    joints[`${side}Finger2`] = hand.clone().add(hand.clone().sub(fore).normalize().multiplyScalar(0.1))
    joints[`${side}Finger01`] = hand.clone().add(vec(0, 0, 0.08))
    joints[`${side}Toe0`] = foot.clone().add(vec(0, 0, 0.12))
  }
  joints.Smile = joints.Oh = vec(0, neck + 0.03 + skull[1] * 0.55, skull[2] * 0.9)
  const eye = eyeOf({ neck, skull })
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    joints[`${side}Lid`] = eye(s).add(vec(0, 0.045, 0))
    joints[`${side}Brow`] = eye(s).add(vec(0, 0.1, 0))
  }
  return joints
}

const headAt = ({ neck, skull }) => vec(0, neck + skull[1] * 0.93, 0)
const EYE = [0.37, 0.03]
const eyeOf = (size) => (side) => new Head(headAt(size), size.skull).on(side * EYE[0], EYE[1])

function face(sew, head, joints, { skin, blush, hair, nose, lashes }) {
  const eyes = { az: EYE[0], el: EYE[1] }
  head.skull(sew, { colour: skin })
  head.eyes(sew, { ...eyes, r: 0.04, tall: 1.18, lashes })
  head.cheeks(sew, { colour: blush, r: 0.052 })
  head.nose(sew, nose)
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    // The lid hangs from its bone and becomes long when the eye closes. Its lower edge is a line of thread.
    const m = head.frame(s * eyes.az, eyes.el, 0.002)
    sew.ball([0, 0, 0.004], [0.047, 0.053, 0.032], { matrix: m, around: 18, rows: 10, colour: skin, bind: `${side}Lid` })
    const curve = [-1, -0.5, 0, 0.5, 1].map((t) => vec(t * 0.043, -0.03 + 0.016 * t * t, 0.034 - 0.02 * t * t).applyMatrix4(m))
    sew.tube(curve, 0.0052, { around: 6, rows: 8, yarn: 'strands', colour: '#4a2a2c', bind: `${side}Lid`, least: 1 })
    sew.tube([-1, 0, 1].map((t) => head.on(s * (eyes.az + t * 0.13), 0.37 + (t ? 0 : 0.045), 0.008)), (t) => 0.0135 * (1.1 - Math.abs(t - 0.5)), { around: 7, rows: 6, yarn: 'strands', colour: hair, bind: `${side}Brow` })
  }
  sew.tube([-1, -0.5, 0, 0.5, 1].map((t) => head.on(t * 0.26, -0.42 + 0.13 * t * t, 0.003)), 0.0068, { around: 6, rows: 10, yarn: 'strands', colour: '#8c2f34', bind: 'Smile' })
  sew.ball(joints.Oh.clone().setZ(head.on(0, -0.44).z - 0.006).toArray(), [0.036, 0.043, 0.014], { around: 14, rows: 7, colour: '#6e1f2c', bind: 'Oh' })
}

/** The blade and its holder below a felt boot. */
function skates(sew, joints) {
  for (const side of ['L', 'R']) {
    const { x } = joints[`${side}Foot`]
    const mine = { yarn: 'gloss', colour: '#d8e2ee', bind: `${side}Foot` }
    sew.tube([[-0.13, 0.022], [-0.06, 0.008], [0.08, 0.008], [0.18, 0.014], [0.225, 0.05]].map(([z, y]) => vec(x, y - 0.075, z)), 0.013, { around: 6, rows: 14, flat: 2.2, ...mine })
    for (const z of [-0.06, 0.1]) sew.tube([vec(x, -0.06, z), vec(x, -0.03, z), vec(x, 0.012, z)], 0.016, { around: 7, rows: 3, ...mine })
  }
}

/** The tall one: all legs and scarf. The pattern of his sweater is on the mittens of the girl too. */
export function sewHim(sew, joints) {
  const body = new Body(joints, HIM.form)
  const head = new Head(headAt(HIM), HIM.skull)
  const HAIR = '#7a4528'
  body.legs(sew, { yarn: 'knit', colour: '#4d4a6e', second: '#d9cdb4', chart: 'thin', thick: 0.078 })
  body.boots(sew, { colour: '#7b5238', size: 0.8, shaft: 0.22, sock: { colour: '#e8612f' } })
  skates(sew, joints)
  const knit = { yarn: 'knit', colour: '#1f7480', second: '#f5ead4', stitches: 96 }
  body.coat(sew, { from: 0, to: 0.12, ...knit, yarn: 'rib' })
  body.coat(sew, { from: 0.12, to: 0.36, ...knit, chart: 'lozenge' })
  body.coat(sew, { from: 0.36, to: 0.56, ...knit })
  body.coat(sew, { from: 0.56, to: 0.88, ...knit, chart: 'star' })
  body.coat(sew, { from: 0.88, to: 1, ...knit })
  body.sleeves(sew, { ...knit, thick: 0.066, stitches: 24, cuff: { colour: '#e8612f' } })
  body.mittens(sew, { colour: '#d8472f', second: '#f5ead4', chart: 'star', size: 0.84 })
  // A patch on the elbow side, because he falls often.
  body.patch(sew, [-0.5, 0.46], [0.055, 0.045], { colour: '#e0b04a' })
  body.scarf(sew, { dye: undefined, colour: '#e8612f', second: '#f8efdc', chart: 'stripes', thick: 0.05, wide: 0.14, ends: [] })

  face(sew, head, joints, { skin: '#f2c49c', blush: '#e88370', hair: HAIR, nose: { r: 0.056, colour: '#ea7a66', size: [0.95, 0.95, 1.2] } })
  head.hair(sew, { dye: undefined, colour: HAIR, lift: 0.045, scallop: 0.16, cap: 0.55, edge: (az) => mix(0.52, -0.5, smooth(0.5, 1.4, Math.abs(az))) - 0.5 * smooth(1.5, 2.1, Math.abs(az)) })
  head.locks(sew, [[[0.05, 0.75], [0.2, 0.62, 0.03], [0.42, 0.5, 0.045]], [[-0.1, 0.7], [-0.02, 0.56, 0.03], [0.12, 0.44, 0.035]], [[-0.45, 0.6], [-0.62, 0.42, 0.03], [-0.66, 0.24, 0.05]]], 0.036, { dye: undefined, colour: HAIR })
  cap(sew, head)
}

/** The flat cap of a student in gold, with three stripes. */
function cap(sew, head) {
  const k = head.size
  const m = head.hatFrame(0.6, -0.14, 0.14)
  const mine = { bind: 'Head', matrix: m, around: 32 }
  const rings = (rows) => rows.map((r) => r.map((v) => v * k))
  sew.lathe(rings([[-0.01, 0.216, 0.206], [0, 0.232, 0.222], [0.06, 0.242, 0.232], [0.08, 0.228, 0.218]]), { rows: 6, colour: '#f7f2e6', ...mine })
  ;[['#2f5f9a', 0.012], ['#26262e', 0.034], ['#2f5f9a', 0.056]].forEach(([colour, y]) => sew.lathe(rings([[y - 0.009, 0.235, 0.225], [y - 0.006, 0.247, 0.237], [y + 0.006, 0.249, 0.239], [y + 0.009, 0.238, 0.228]]), { rows: 4, colour, yarn: 'strands', ...mine }))
  sew.lathe(rings([[0.074, 0.236, 0.226], [0.11, 0.3, 0.29], [0.135, 0.345, 0.332], [0.152, 0.35, 0.337], [0.17, 0.325, 0.313], [0.184, 0.2, 0.19], [0.186, 0, 0]]), { rows: 16, colour: '#e8b13c', ...mine })
  sew.lathe(rings([[0.138, 0.343, 0.33], [0.14, 0.36, 0.346], [0.15, 0.362, 0.348], [0.154, 0.346, 0.333]]), { rows: 4, yarn: 'strands', colour: '#f7f2e6', ...mine })
  sew.ball(vec(0, -0.006, 0.225).multiplyScalar(k).toArray(), [0.17 * k, 0.012 * k, 0.09 * k], { ...mine, around: 18, rows: 7, turned: [0.42, 0, 0], colour: '#1d1b22', yarn: 'gloss' })
  sew.ball([0, 0.188 * k, 0], 0.022 * k, { ...mine, around: 10, rows: 6, colour: '#26262e' })
}

/** The small one: a bell of red felt with fur, braids and a very large pompon. */
export function sewHer(sew, joints) {
  const body = new Body(joints, HER.form)
  const head = new Head(headAt(HER), HER.skull)
  const HAIR = '#c9702c'
  const RED = '#b8233f'
  body.legs(sew, { yarn: 'knit', colour: '#f3e9d6', second: '#2f6a52', chart: 'stripes', thick: 0.082 })
  body.boots(sew, { colour: '#ece0ca', size: 0.8, shaft: 0.17, trim: '#b8233f' })
  skates(sew, joints)
  body.coat(sew, { from: 0, to: 0.62, folds: 0.075, colour: RED, around: 54 })
  body.coat(sew, { from: 0.6, to: 1, colour: RED })
  // A band of roses above the fur.
  body.coat(sew, { from: 0.13, to: 0.27, lift: 0.006, folds: 0.075, around: 54, yarn: 'knit', colour: '#f7eedd', second: '#2f6a52', chart: 'rose', stitches: 128 })
  body.roll(sew, 0.27, 0.05, { colour: '#fbf5ea' })
  body.roll(sew, 0.62, 0.016, { yarn: 'knit', colour: '#2f6a52', second: '#f3e9d6', chart: 'slanted', flat: 1.8 })
  body.buttons(sew, [0.7, 0.79, 0.88], { r: 0.026, colour: '#f0b63c' })
  body.sleeves(sew, { colour: RED, thick: 0.082, cuff: { yarn: 'curls', colour: '#fbf5ea' } })
  body.mittens(sew, { colour: '#1f7480', second: '#f5ead4', chart: 'star', size: 0.98 })
  body.scarf(sew, { dye: undefined, colour: '#f0b63c', second: '#fbf0d0', chart: 'zigzag', thick: 0.048, wide: 0.135, ends: [] })

  face(sew, head, joints, { skin: '#f8d2b0', blush: '#f08478', hair: '#a85a22', lashes: true, nose: { r: 0.038, colour: '#ee8b78' } })
  freckles(sew, head, '#d98a5e')
  head.hair(sew, { dye: undefined, colour: HAIR, lift: 0.036, cap: 0.36, edge: (az) => mix(0.62 - 0.25 * smooth(0, 0.5, Math.abs(az)), -0.45, smooth(0.62, 1.45, Math.abs(az))) - 0.55 * smooth(1.5, 2.1, Math.abs(az)) })
  for (const side of [-1, 1]) {
    head.locks(sew, [[[side * 0.03, 0.62, 0.01], [side * 0.3, 0.44, 0.02], [side * 0.62, 0.2, 0.02], [side * 0.85, -0.05, 0.01]]], 0.04, { dye: undefined, colour: HAIR })
    const a = head.on(side * 1.35, -0.25, 0.01)
    head.braid(sew, [a, a.clone().add(vec(side * 0.1, -0.02, 0.01)), a.clone().add(vec(side * 0.2, -0.09, 0)), a.clone().add(vec(side * 0.27, -0.2, 0.01)), a.clone().add(vec(side * 0.28, -0.3, 0.03))], 0.05, { dye: undefined, colour: HAIR, bow: '#1f9a90' })
  }
  const { tip } = head.hat(sew, { dye: undefined, colour: '#2a8f86', second: '#fbf5ea', chart: 'star', edge: { colour: '#fbf5ea' }, high: 0.06 })
  const at = tip.add(vec(0, 0.06, 0))
  head.pompon(sew, at, 0.115, { colour: '#fffaf0' })
  for (let i = 0; i < 16; i++) {
    const y = 1 - (i / 15) * 1.7
    const r = Math.sqrt(1 - Math.min(1, y * y))
    head.pompon(sew, at.clone().add(vec(Math.cos(i * 2.4) * r * 0.085, y * 0.085, Math.sin(i * 2.4) * r * 0.085)), 0.052, { colour: '#fffaf0', around: 8, rows: 5 })
  }
}

/** The umbrella of the sculpture on the square, sewn from eight pieces of felt. The hand holds it at 0. */
export const POLE = 0.98
const [RIBS, WIDE, HIGH] = [8, 0.92, 0.4]
export function sewUmbrella(sew, bind) {
  const [n, m] = [sew.count(7, 3), sew.count(9, 4)]
  const at = (k, x, r, lift = 0) => {
    const a = ((k + x) * TURN) / RIBS
    // The edge hangs higher between two ribs.
    const sag = Math.sin(x * Math.PI) * r
    const d = WIDE * r * (1 - 0.07 * sag)
    return vec(Math.sin(a) * d, POLE - HIGH + 0.17 + HIGH * (1 - r ** 1.9) + 0.06 * sag * r + lift, Math.cos(a) * d)
  }
  for (let k = 0; k < RIBS; k++) {
    const colour = k % 2 ? '#f7ead2' : '#e3a92f'
    sew.sheet(Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => at(k, j / n, 1 - (i / m) * 0.995))), (i, j) => [(j / n) * 32 * (1 - i / m) + k * 32, (i / m) * 44], { colour, second: k % 2 ? '#c8323c' : '#f7ead2', chart: k % 2 ? 'hearts' : 'plain', bind })
    sew.stitches(Array.from({ length: 11 }, (_, i) => (i + 0.5) / 11).map((x) => [at(k, x, 0.998, 0.004), at(k, x, 0.95, 0.005)]), { radius: 0.004, colour: k % 2 ? '#e3a92f' : '#f7ead2', bind })
    sew.tube([0.03, 0.35, 0.7, 1].map((r) => at(k, 0, r, 0.003)), 0.007, { around: 5, rows: 8, yarn: 'strands', colour: '#7a4a32', bind })
    const end = at(k, 0, 1)
    sew.ball(end.add(vec(0, -0.03, 0)).toArray(), 0.034, { around: 9, rows: 6, yarn: 'curls', colour: k % 2 ? '#c8323c' : '#1f7480', bind })
  }
  const wood = { yarn: 'gloss', colour: '#7a4a32', bind }
  sew.tube([[0, -0.2, 0], [0, 0.4, 0], [0, POLE + 0.17, 0]], 0.0145, { around: 8, rows: 4, ...wood })
  sew.tube([[0, -0.18, 0], [0, -0.26, 0], [0.05, -0.31, 0], [0.1, -0.26, 0]], 0.02, { around: 8, rows: 9, ...wood })
  sew.ball([0, POLE + 0.2, 0], 0.04, { around: 12, rows: 8, yarn: 'curls', colour: '#c8323c', bind })
}

/** A cushion in the form of a heart with a seam. */
export function sewHeart(sew, bind) {
  const heart = (p, a, t) => {
    const s = (t - 0.5) * Math.PI
    const x = Math.cos(s) * Math.sin(a)
    const wide = Math.abs(x)
    return p.set(x * 0.2, 0.17 * Math.sin(s) + 0.14 * Math.sqrt(wide) - 0.05, Math.cos(s) * Math.cos(a) * 0.075)
  }
  sew.lathe([[-1, 0], [-0.7, 0.7], [0, 1], [0.7, 0.7], [1, 0]], { around: 28, rows: 14, warp: heart, stitches: 32, yarn: 'knit', colour: '#c81f3c', bind })
}

/** The free end of a scarf along the bones of later/skaters/Scarf.js, which hang from 0. */
export function sewTail(sew, names, long, { colour, second, chart, wide }) {
  const part = long / (names.length - 1)
  const bind = (p) => {
    const s = Math.max(0, Math.min(names.length - 1.0001, -p.y / part))
    const k = Math.floor(s)
    return [[names[k], 1 - (s - k)], [names[k + 1], s - k]]
  }
  const mine = { yarn: 'knit', colour, second, chart, bind }
  sew.tube(Array.from({ length: 7 }, (_, i) => vec(0, (-i / 6) * long, 0)), wide, { around: 10, rows: 18, stitches: 16, flat: 0.32, ...mine })
  for (let i = -3; i <= 3; i++) sew.tube([vec(i * wide * 0.29, -long + 0.01, 0), vec(i * wide * 0.3, -long - 0.04, 0), vec(i * wide * 0.33, -long - 0.085, 0)], 0.009, { around: 5, rows: 3, stitches: 4, ...mine, yarn: 'strands', chart: 'plain' })
}
