import * as THREE from 'three'
import { mix, smooth } from '../Sewing.js'

const vec = (...p) => new THREE.Vector3(...p)
export const SKINS = ['#f1c9a5', '#e9b48d', '#f6d6bb', '#c98d62', '#a56a48']
const TURN = Math.PI * 2
const RED = '#b3262f'

/** A bow of two loops and a knot at a frame. */
export function bow(sew, matrix, r, style) {
  for (const side of [-1, 1]) sew.ball([side * r * 0.9, 0.1 * r, 0], [r, r * 0.62, r * 0.3], { matrix, around: 10, rows: 7, turned: [0, 0, side * 0.35], ...style })
  sew.ball([0, 0, r * 0.12], r * 0.38, { matrix, around: 8, rows: 5, ...style })
}

/** The clothes and the face that most figures share. Each part can be another style, or null to leave it out. */
export function basics(sew, body, head, { skin = SKINS[0], sleeves, coat, legs, boots, mittens, face = {} } = {}) {
  body.legs(sew, { yarn: 'knit', dye: 'trousers', ...legs })
  body.boots(sew, { colour: '#8d8a88', ...boots })
  if (coat !== null) body.coat(sew, { yarn: 'felt', dye: 'coat', folds: 0.03, ...coat })
  body.sleeves(sew, { yarn: 'felt', dye: 'coat', ...sleeves })
  body.mittens(sew, { colour: RED, second: '#f3e9d6', chart: 'star', ...mittens })
  head.skull(sew, { colour: skin })
  if (face === null) return
  const { eyes, nose, mouth, cheeks, brows } = face
  head.eyes(sew, { ...eyes })
  if (nose !== null) head.nose(sew, { colour: '#dd7f6c', ...nose })
  if (mouth !== null) head.mouth(sew, mouth)
  if (cheeks !== null) head.cheeks(sew, cheeks)
  if (brows) head.brows(sew, brows)
}

/** A sweater with bands of a pattern on the chest and above the hem. */
export function sweater(sew, body, { chart = 'star', bands = [[0.12, 0.42], [0.66, 0.96]], second = '#f3e9d6', stitches = 96, ...style }) {
  const mine = { yarn: 'knit', dye: 'coat', second, stitches, ...style }
  let at = 0
  const { form } = body
  const plain = (from, to) => to - from > 0.01 && body.coat(sew, { from, to, ...mine })
  for (const [from, to] of bands) {
    plain(at, from)
    body.coat(sew, { from, to, chart, ...mine })
    at = to
  }
  plain(at, 1)
  body.roll(sew, form[0][0] / body.size + 0.012, 0.02, { yarn: 'rib', dye: 'coat', flat: 1.5, ...style, stitches: 12 })
}

const PATTERNS = {
  /** A round coat with a fur edge, a knitted hat and a scarf. */
  coat({ sew, body, head, ...o }) {
    basics(sew, body, head, o)
    const { size, form } = body
    const low = form[0][0] / size
    body.roll(sew, low + 0.02, 0.035, { yarn: 'curls', colour: '#f3ead9' })
    body.buttons(sew, [0.42, 0.56, 0.7], { colour: o.buttons ?? '#e2b04c' })
    for (const side of [-1, 1]) body.patch(sew, [side * 0.75, 0.45], [0.06, 0.05], { dye: 'coat', colour: '#9a9a9a' })
  },
  /** A knitted sweater with a pattern. */
  sweater({ sew, body, head, ...o }) {
    basics(sew, body, head, { ...o, coat: null, sleeves: { yarn: 'knit', chart: 'plain', ...o.sleeves } })
    sweater(sew, body, o.sweater ?? {})
  },
}

/** Grey wool under a hat, and what hangs from it. */
function sideHair(sew, head, { long = -0.6, front = 0.62, cap = 0.3, ...style } = {}) {
  // The neck is covered below the hat.
  head.hair(sew, { cap, edge: (az) => mix(mix(front, long, smooth(0.62, 1.45, Math.abs(az))), Math.min(long, -0.62), smooth(1.6, 2.4, Math.abs(az))), ...style })
}

/** The people of the town by their number in public/people/manifest.json. Each one is a way of sewing: { sew, body, head } => nothing. */
export const TOWNSFOLK = {
  /** A young woman with a bun, a bell-shaped coat and a hat with a pompon. */
  w1(kit) {
    const { sew, body, head } = kit
    PATTERNS.coat({ ...kit, skin: SKINS[0], face: { eyes: { lashes: true }, brows: { dye: 'hair' } }, mittens: { colour: '#f3e9d6', second: '#2f5f8a', chart: 'rose' }, boots: { colour: '#c9b79a', sock: { colour: '#b3262f' } } })
    sideHair(sew, head, { long: -0.45 })
    const { tip } = head.hat(sew, { chart: 'zigzag', second: '#f3e9d6', stitches: 80 })
    head.pompon(sew, tip.add(vec(0, 0.035, 0)), 0.08, { colour: '#f5ecdc' })
    body.scarf(sew, { chart: 'plain', ends: [[0.45, 0.28], [0.1, 0.2]] })
    head.locks(sew, [[[-0.62, 0.5], [-0.75, 0.2], [-0.72, -0.1]], [[0.62, 0.5], [0.78, 0.18], [0.7, -0.16]]], 0.03)
  },
  /** Two thick braids and a beret. */
  w2(kit) {
    const { sew, body, head } = kit
    PATTERNS.coat({ ...kit, skin: SKINS[1], face: { eyes: { lashes: true }, brows: { dye: 'hair', tilt: 0.02 } }, buttons: '#f3e9d6', mittens: { colour: '#2c3a63', second: '#f3e9d6', chart: 'star' }, boots: { colour: '#7a4c36', sock: { colour: '#e0b04a' } } })
    sideHair(sew, head, { long: -0.35, front: 0.7 })
    for (const side of [-1, 1]) {
      const a = head.on(side * 1.35, -0.3, 0.02)
      head.braid(sew, [a, a.clone().add(vec(side * 0.05, -0.08, 0.05)), a.clone().add(vec(side * 0.02, -0.2, 0.12)), a.clone().add(vec(side * -0.01, -0.33, 0.15))].map((p) => p), 0.044, { bow: '#e0b04a' })
    }
    const m = head.hatFrame(0.52, -0.2, 0.16)
    sew.lathe([[-0.012, 0.225, 0.215], [0.02, 0.24, 0.23], [0.05, 0.335, 0.32], [0.085, 0.36, 0.345], [0.12, 0.31, 0.3], [0.14, 0.15, 0.15], [0.142, 0, 0]].map(([y, w, d]) => [y * head.size, w * head.size, d * head.size]), { around: 26, rows: 12, dye: 'hat', part: 'hat', bind: 'Head', matrix: m })
    sew.tube([vec(0, 0.13, 0), vec(0.005, 0.17, 0), vec(0.02, 0.19, 0)].map((p) => p.applyMatrix4(m)), 0.012, { around: 6, rows: 3, dye: 'hat', part: 'hat', bind: 'Head', least: 1 })
    body.scarf(sew, { chart: 'dots', ends: [[-0.5, 0.34]] })
  },
  /** Curly hair, ear warmers and a sweater with firs. */
  w3(kit) {
    const { sew, body, head } = kit
    PATTERNS.sweater({ ...kit, skin: SKINS[3], sweater: { chart: 'firs', bands: [[0.1, 0.5]] }, face: { eyes: { lashes: true }, cheeks: { colour: '#c9604e' }, nose: { colour: '#b9644c' } }, mittens: { colour: '#e0b04a', second: '#7a2c3a', chart: 'lozenge' }, boots: { colour: '#5e6f8a', sock: { colour: '#f3e9d6' } } })
    head.hair(sew, { yarn: 'curls', lift: 0.07, scallop: 0.12, edge: (az) => mix(0.55, -0.7, smooth(0.55, 1.4, Math.abs(az))) })
    for (let i = 0; i < 9; i++) {
      const az = mix(-1.15, 1.15, i / 8)
      sew.ball(head.on(az, 0.68 - 0.45 * Math.abs(az) ** 3 * 0.5, 0.04).toArray(), 0.062 * head.size, { around: 9, rows: 6, yarn: 'curls', dye: 'hair', bind: 'Head' })
    }
    sew.tube(Array.from({ length: 9 }, (_, i) => mix(-1.05, 1.05, i / 8)).map((t) => head.on(Math.sign(t) * Math.PI / 2, Math.PI / 2 - Math.abs(t) * 1.45, 0.085)), 0.018, { around: 7, rows: 14, dye: 'hat', part: 'hat', yarn: 'knit', bind: 'Head' })
    for (const side of [-1, 1]) sew.ball(head.on(side * 1.55, -0.02, 0.07).toArray(), [0.05, 0.085, 0.085], { around: 12, rows: 8, yarn: 'curls', dye: 'hat', part: 'hat', bind: 'Head' })
    body.scarf(sew, { chart: 'thin', ends: [[0.3, 0.4], [-0.25, 0.3]] })
  },
  /** An older woman in a flowered headscarf, with a basket apron. */
  w4(kit) {
    const { sew, body, head } = kit
    basics(sew, body, head, { ...kit, skin: SKINS[2], coat: { yarn: 'knit', chart: 'kihnu', second: '#f3e9d6', stitches: 96 }, sleeves: { yarn: 'knit' }, face: { eyes: { r: 0.03 }, brows: { colour: '#d8cfc0' }, mouth: { wide: 0.3, smile: 0.2 } }, mittens: { colour: '#7a2c3a', second: '#e8c06a', chart: 'kihnu' }, boots: { colour: '#6a5a54', sock: { colour: '#7a2c3a' } } })
    headscarf(sew, head)
    apron(sew, body, { colour: '#efe3cc', chart: 'rose', second: RED })
  },
  /** A round grandmother with grey curls, glasses and a white lace shawl, as in Haapsalu. */
  w7(kit) {
    const { sew, body, head } = kit
    basics(sew, body, head, { ...kit, skin: SKINS[2], coat: { yarn: 'felt', folds: 0.045 }, face: { eyes: { r: 0.028 }, brows: { colour: '#e2ddd6' }, mouth: { wide: 0.24, smile: 0.24 } }, mittens: { colour: '#5d6f8c', second: '#f3e9d6', chart: 'hearts' }, boots: { colour: '#4d4650', sock: { colour: '#d8d0e0' } } })
    head.hair(sew, { yarn: 'curls', dye: undefined, colour: '#e6e2dc', lift: 0.05, scallop: 0.1, edge: (az) => mix(0.68, -0.35, smooth(0.6, 1.5, Math.abs(az))) })
    sew.ball(head.on(0, 1.45, 0.08).toArray(), [0.11, 0.09, 0.11], { yarn: 'curls', colour: '#e6e2dc', bind: 'Head' })
    head.glasses(sew)
    const k = body.size
    // The shawl hangs in a point at the back.
    const rows = sew.count(8, 3)
    const n = sew.count(30, 10)
    const at = (a, t) => body.on(a, mix(body.neck + 0.005, body.neck - (0.17 + 0.16 * (0.5 - 0.5 * Math.cos(a)) + 0.05 * Math.sin(a) ** 2) * k, t), (0.035 + 0.05 * Math.sin(t * 2.2)) * k)
    const sheet = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => at(((j % n) / n) * TURN + Math.PI, 1 - i / rows)))
    sew.sheet(sheet, (i, j) => [(j / n) * 96, (i / rows) * 18], { yarn: 'knit', colour: '#f4efe6', second: '#cfc4d8', chart: 'lozenge', bind: body.torso })
    for (let i = 0; i < 34; i++) {
      const p = at((i / 34) * TURN, 1)
      sew.tube([p, p.clone().add(vec(0, -0.025, 0)), p.clone().add(vec(0, -0.05, 0))], 0.007, { around: 5, rows: 2, stitches: 4, yarn: 'strands', colour: '#f4efe6', bind: body.torso, least: 0 })
    }
    body.button(sew, body.frame(0, body.neck - 0.07 * k, 0.075 * k), 0.03, { bind: 'Spine2', colour: '#b3262f' })
  },
  /** Red hair under a long hat, for the couple by the garlands. */
  w10(kit) {
    const { sew, body, head } = kit
    PATTERNS.sweater({ ...kit, skin: SKINS[2], sweater: { chart: 'hearts', bands: [[0.3, 0.75]] }, face: { eyes: { lashes: true }, brows: { dye: 'hair' } }, mittens: { colour: '#f3e9d6', second: RED, chart: 'hearts' }, boots: { colour: '#b98c62', sock: { colour: '#8fa77a' } } })
    freckles(sew, head)
    sideHair(sew, head, { long: -0.5, front: 0.66 })
    const a = head.on(1.25, -0.35, 0.025)
    head.braid(sew, [a, a.clone().add(vec(0.03, -0.09, 0.08)), a.clone().add(vec(-0.03, -0.22, 0.14)), a.clone().add(vec(-0.05, -0.34, 0.15))], 0.052, { bow: '#3f7a63' })
    longHat(sew, head, { chart: 'stripes', second: '#f3e9d6' })
    body.scarf(sew, { ends: [[-0.55, 0.2]] })
  },
  /** Folk dress: a wide skirt with stripes, an apron, a white shirt, a laced bodice and a silver brooch. */
  w12(kit) {
    const { sew, body, head } = kit
    basics(sew, body, head, { ...kit, skin: SKINS[0], coat: null, sleeves: { yarn: 'felt', dye: undefined, colour: '#f4eee0', cuff: { colour: RED } }, face: { eyes: { lashes: true }, brows: { dye: 'hair' } }, mittens: { colour: '#f3e9d6', second: '#2f6a52', chart: 'rose' }, boots: { colour: '#3d3436', sock: { colour: RED } } })
    body.coat(sew, { from: 0, to: 0.66, folds: 0.07, yarn: 'felt', colour: '#9c2433', second: '#2e6a57', chart: 'skirt', stitches: 128, around: 48 })
    body.coat(sew, { from: 0.62, to: 1, yarn: 'felt', colour: '#f7f1e4', lift: 0.004 })
    bodice(sew, body, { colour: '#2f63a8', edge: '#f0c64e', lace: RED })
    body.roll(sew, 0.695, 0.016, { yarn: 'knit', colour: RED, second: '#f3e9d6', chart: 'slanted', flat: 2 })
    apron(sew, body, { colour: '#f7f1e4', chart: 'star', second: RED, from: 0.27 })
    sideHair(sew, head, { long: -0.5, front: 0.72 })
    const m = head.hatFrame(0.5, -0.08)
    sew.lathe([[0, 0.245, 0.235], [0.012, 0.262, 0.252], [0.05, 0.268, 0.258], [0.088, 0.262, 0.252], [0.1, 0.245, 0.235]].map((r) => r.map((v) => v * head.size)), { around: 26, rows: 8, yarn: 'knit', colour: RED, second: '#f0c64e', chart: 'zigzag', part: 'hat', bind: 'Head', matrix: m })
    for (let i = 0; i < 4; i++) sew.tube([-1.0, -0.6, -0.15].map((el) => head.on(Math.PI + (i - 1.5) * 0.16, -el * 0.6 - 0.15 - 0.25 * (el + 1), 0.05)).reverse(), 0.014, { around: 6, rows: 6, flat: 0.4, colour: [RED, '#f0c64e', '#2f6a52', '#2f5f9a'][i], bind: 'Head', part: 'hat', least: 1 })
    const brooch = body.frame(0, 0.84 * body.size, 0.022)
    sew.lathe([[0, 0.05], [0.008, 0.056], [0.03, 0.03], [0.05, 0]], { around: 16, rows: 7, yarn: 'gloss', colour: '#d9dde4', matrix: brooch.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), bind: 'Spine2' })
  },
  /** A man in a sweater of the islands, with ear flaps. */
  m1(kit) {
    const { sew, body, head } = kit
    PATTERNS.sweater({ ...kit, skin: SKINS[1], sweater: { chart: 'star', bands: [[0.42, 0.98]] }, face: { brows: { dye: 'hair', r: 0.014 }, nose: { r: 0.052 } }, mittens: { colour: '#3b4a74', second: '#f3e9d6', chart: 'zigzag' }, boots: { colour: '#7b7672', sock: { colour: '#3b4a74' } } })
    sideHair(sew, head, { long: -0.3 })
    const { tip } = flaps(sew, head, { chart: 'star', second: '#f3e9d6' })
    head.pompon(sew, tip.add(vec(0, 0.03, 0)), 0.065, { dye: 'hat' })
    body.scarf(sew, { ends: [] })
  },
  /** An old man with a moustache and a flat cap. */
  m2(kit) {
    const { sew, body, head } = kit
    PATTERNS.coat({ ...kit, skin: SKINS[0], face: { brows: { colour: '#e8e3da', r: 0.018 }, nose: { r: 0.06, colour: '#d8705f' }, mouth: null }, buttons: '#6b4632', mittens: { colour: '#6f6a5e', second: '#f3e9d6', chart: 'kihnu' }, boots: { colour: '#5a4a44' } })
    sideHair(sew, head, { long: -0.35, dye: undefined, colour: '#e2ddd4' })
    head.beard(sew, { rows: 0, colour: '#efeae0' })
    flatCap(sew, head)
    body.scarf(sew, { chart: 'stripes', ends: [[0.3, 0.22]] })
  },
  /** A big beard and a hat with a rolled edge. */
  m5(kit) {
    const { sew, body, head } = kit
    PATTERNS.sweater({ ...kit, skin: SKINS[4], sweater: { chart: 'zigzag', bands: [[0.55, 0.9]] }, face: { brows: { dye: 'hair', r: 0.017 }, nose: { r: 0.055, colour: '#a4553f' }, mouth: null, cheeks: { colour: '#b4543f' } }, mittens: { colour: '#c98a34', second: '#3a2a24', chart: 'star' }, boots: { colour: '#7a4c36', sock: { colour: '#c98a34' } } })
    sideHair(sew, head, { long: -0.35 })
    head.beard(sew, { colour: undefined, dye: 'hair', long: 0.15, r: 0.034 })
    head.hat(sew, { el: 0.36, high: 0.03, stitches: 72, edge: { stitches: 72 } })
    body.scarf(sew, { ends: [] })
  },
  /** The coachman: a wide coat with a cape, a felt hat and a grey beard. */
  m9(kit) {
    const { sew, body, head } = kit
    PATTERNS.coat({ ...kit, skin: SKINS[1], face: { brows: { colour: '#cfc6b8', r: 0.018 }, nose: { r: 0.058, colour: '#cf6a58' }, mouth: null }, buttons: '#d9b25a', mittens: { colour: '#3a5a4a', second: '#f3e9d6', chart: 'lozenge' }, boots: { colour: '#4a3a34' } })
    const k = body.size
    const n = sew.count(30, 10)
    const at = (a, t) => body.on(a, body.neck + 0.01 - (0.24 * t) * k, (0.02 + 0.055 * t) * k)
    sew.sheet(Array.from({ length: 6 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => at(((j % n) / n) * TURN + Math.PI, 1 - i / 5))), (i, j) => [(j / n) * 90, i * 2.4], { dye: 'coat', colour: '#8f8f8f', bind: body.torso })
    sew.stitches(Array.from({ length: 48 }, (_, i) => (i / 48) * TURN).map((a) => [at(a, 1).add(vec(0, 0.001, 0)), at(a + 0.01, 0.88).addScaledVector(body.out(a, body.neck - 0.2 * k), 0.004)]), { bind: body.torso, colour: '#e0c48a' })
    sideHair(sew, head, { long: -0.4, dye: undefined, colour: '#b9b0a4' })
    head.beard(sew, { colour: '#cfc6b8', long: 0.17 })
    brimHat(sew, head)
    body.scarf(sew, { ends: [] })
  },
  /** Santa Claus. */
  m3(kit) {
    const { sew, body, head } = kit
    const white = { yarn: 'curls', colour: '#fbf5ea' }
    basics(sew, body, head, { ...kit, skin: SKINS[0], coat: { yarn: 'felt', folds: 0.03 }, sleeves: { cuff: { ...white, chart: 'plain' } }, face: { brows: { colour: '#fbf5ea', r: 0.022 }, nose: { r: 0.056, colour: '#db6656' }, mouth: null, cheeks: { colour: '#e2705f' } }, mittens: { colour: '#f3e9d6', second: '#b3262f', chart: 'star' }, boots: { colour: '#3b3034' } })
    const low = body.form[0][0] / body.size
    body.roll(sew, low + 0.03, 0.048, white)
    for (let y = low + 0.08; y < 0.9; y += 0.05) sew.ball(body.on(0.02 * Math.sin(y * 40), y * body.size, 0.004).toArray(), [0.034, 0.034, 0.024], { ...white, around: 9, rows: 6, bind: body.torso })
    body.roll(sew, 0.55, 0.026, { yarn: 'felt', colour: '#3a2622', flat: 1.4 })
    const buckle = body.frame(0, 0.55 * body.size, 0.034)
    sew.tube([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([x, y], i, all) => (i ? [[(x + all[i - 1][0]) / 2, (y + all[i - 1][1]) / 2], [x, y]] : [[x, y]])).map(([x, y]) => vec(x * 0.044, y * 0.036, 0).applyMatrix4(buckle)), 0.008, { around: 6, rows: 24, yarn: 'gloss', colour: '#e8b94e', bind: body.torso })
    sideHair(sew, head, { long: -0.5, dye: undefined, colour: '#f6f0e4' })
    head.beard(sew, { long: 0.34, r: 0.04, rows: 3, colour: '#f8f2e7' })
    const { tip } = head.hat(sew, { dye: undefined, colour: '#c3242f', yarn: 'felt', edge: { yarn: 'curls', colour: '#fbf5ea' }, peak: [[0.1, 0.18, 0.02, 0.02], [0.2, 0.13, 0.06, 0.08], [0.24, 0.09, 0.1, 0.17], [0.2, 0.06, 0.13, 0.25], [0.12, 0.035, 0.14, 0.3]] })
    head.pompon(sew, tip, 0.06, { colour: '#fbf5ea' })
  },
}

export function freckles(sew, head, colour = '#c97a50') {
  for (const side of [-1, 1]) for (const [az, el] of [[0.42, -0.2], [0.52, -0.13], [0.62, -0.17], [0.5, -0.27]]) sew.ball(head.on(side * az, el, 0.004).toArray(), [0.007, 0.007, 0.004], { around: 5, rows: 3, colour, bind: 'Head', least: 0 })
}

/** A long knitted hat that falls to one side, with a tassel. */
export function longHat(sew, head, style, side = 1) {
  const { tip } = head.hat(sew, { ...style, peak: [[0.09, 0.19, 0.02, 0.02 * side], [0.19, 0.135, 0.05, 0.08 * side], [0.21, 0.1, 0.07, 0.17 * side], [0.13, 0.075, 0.08, 0.25 * side], [0.01, 0.05, 0.08, 0.29 * side], [-0.1, 0.018, 0.08, 0.3 * side]] })
  head.pompon(sew, tip, 0.055, { colour: '#f5ecdc' })
}

/** A hat with flaps over the ears and cords with tassels. */
export function flaps(sew, head, style) {
  const k = head.size
  const mine = { part: 'hat', yarn: 'knit', dye: 'hat', bind: 'Head' }
  for (const side of [-1, 1]) {
    sew.ball(head.on(side * 1.5, -0.05, 0.02).toArray(), [0.03 * k, 0.12 * k, 0.09 * k], { ...mine, around: 12, rows: 8 })
    const a = head.on(side * 1.42, -0.42, 0.03)
    sew.tube([a, a.clone().add(vec(side * 0.02, -0.07, 0.03)), a.clone().add(vec(side * -0.01, -0.16, 0.05))], 0.011 * k, { ...mine, around: 6, rows: 6, yarn: 'strands', least: 1 })
    sew.ball(a.clone().add(vec(side * -0.01, -0.18, 0.05)).toArray(), [0.025 * k, 0.034 * k, 0.025 * k], { ...mine, yarn: 'curls', colour: '#f5ecdc', dye: undefined, around: 8, rows: 6, least: 1 })
  }
  return head.hat(sew, { edge: {}, ...style })
}

export function flatCap(sew, head) {
  const k = head.size
  const m = head.hatFrame(0.52, 0.04)
  const mine = { dye: 'hat', part: 'hat', bind: 'Head', matrix: m }
  sew.lathe([[-0.005, 0.235, 0.228], [0.03, 0.262, 0.262, 0.012], [0.062, 0.285, 0.3, 0.03], [0.1, 0.25, 0.27, 0.03], [0.128, 0.13, 0.15, 0.02], [0.132, 0, 0, 0.02]].map((r) => r.map((v) => v * k)), { around: 26, rows: 12, warp: (p) => p.setY(p.y - 0.12 * Math.max(0, p.z) * (p.y / (0.13 * k))), ...mine })
  sew.ball([0, 0.012 * k, 0.24 * k], [0.17 * k, 0.014 * k, 0.1 * k], { around: 16, rows: 6, turned: [0.2, 0, 0], ...mine })
  sew.ball([0, 0.105 * k, 0.03 * k], 0.02 * k, { around: 8, rows: 5, ...mine, least: 1 })
}

export function brimHat(sew, head) {
  const k = head.size
  const m = head.hatFrame(0.5, -0.06)
  const mine = { dye: 'hat', part: 'hat', bind: 'Head', matrix: m, around: 28 }
  sew.lathe([[0.016, 0.24, 0.23], [0.004, 0.33, 0.32], [0.012, 0.41, 0.395], [0.024, 0.42, 0.405], [0.026, 0.4, 0.385], [0.022, 0.33, 0.32], [0.032, 0.262, 0.252], [0.1, 0.248, 0.238], [0.17, 0.235, 0.225], [0.205, 0.17, 0.165], [0.2, 0.06, 0.06], [0.195, 0, 0]].map((r) => r.map((v) => v * k)), { rows: 22, warp: (p) => p.setY(p.y + 0.35 * p.x * p.x * (Math.abs(p.x) > 0.25 * k ? 1 : 0.5)), ...mine })
  sew.lathe([[0.034, 0.262, 0.252], [0.038, 0.272, 0.262], [0.075, 0.264, 0.254], [0.08, 0.25, 0.24]].map((r) => r.map((v) => v * k)), { rows: 5, ...mine, dye: 'scarf' })
  for (let i = 0; i < 3; i++) sew.tube([vec(0.25, 0.05, 0.06), vec(0.28 + i * 0.01, 0.12, 0.02 + i * 0.02), vec(0.27 + i * 0.03, 0.19 - i * 0.015, -0.04 + i * 0.03)].map((p) => p.multiplyScalar(k).applyMatrix4(m)), (t) => 0.014 * (1 - t * 0.7), { around: 6, rows: 6, flat: 0.3, colour: ['#3f7a63', '#e8b94e', '#f3e9d6'][i], bind: 'Head', part: 'hat', least: 1 })
}

/** A large scarf over the head, with a knot below the chin. */
export function headscarf(sew, head, { chart = 'rose', second = '#f3e9d6', ...style } = {}) {
  const k = head.size
  const mine = { dye: 'hat', part: 'hat', bind: 'Head', yarn: 'felt' }
  const [n, m] = [sew.count(30, 10), sew.count(12, 5)]
  const edge = (az) => mix(0.62, -1.25, smooth(0.45, 1.25, Math.abs(az)))
  const rows = Array.from({ length: m + 2 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => {
    const az = ((j % n) / n) * TURN - Math.PI
    const t = Math.min(1, i / m)
    return head.on(az, mix(Math.PI / 2, edge(az), t), (i > m ? 0 : 0.032 + 0.02 * t * Math.abs(Math.sin(az * 4)) + 0.018 * smooth(0.6, 1, t)) * k)
  }))
  sew.sheet(rows, (i, j) => [(j / n) * 96, (i / m) * 34], { ...mine, chart, second, ...style, inside: true })
  const chin = new THREE.Matrix4().makeTranslation(...head.on(0, -0.98, 0.05).toArray())
  bow(sew, chin, 0.055 * k, { ...mine })
}

/** A bodice that is open at the front, with laces across the shirt. Its colours are its own, because a brown coat colour looks like bare skin here. */
function bodice(sew, body, { colour, edge, lace }) {
  const k = body.size
  const [low, high] = [0.69, 0.915]
  const [n, m] = [sew.count(30, 10), sew.count(10, 4)]
  const gap = (t) => mix(0.2, 0.62, t)
  const at = (angle, t, lift) => body.on(angle, mix(low, high, t) * k, lift * k)
  const mine = { bind: body.torso }
  sew.sheet(Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => at(mix(gap(i / m), TURN - gap(i / m), j / n), i / m, 0.02))), (i, j) => [(j / n) * 96, (i / m) * 24], { ...mine, yarn: 'felt', colour })
  const edges = [-1, 1].map((side) => (t) => at(side * (gap(t) + 0.02), t, 0.024))
  for (const on of edges) sew.tube([0, 0.33, 0.66, 1].map(on), 0.011 * k, { ...mine, around: 6, rows: 8, yarn: 'strands', colour: edge })
  for (let i = 0; i < 4; i++) for (const [a, b] of [edges, [...edges].reverse()]) {
    const [p, q] = [a(0.06 + i * 0.13), b(0.19 + i * 0.13)]
    sew.tube([p, at(0, 0.125 + i * 0.13, 0.034), q], 0.0075 * k, { ...mine, around: 6, rows: 4, yarn: 'strands', colour: lace, least: 1 })
  }
}

/** A cloth from the waist down on the front, with a pattern. */
export function apron(sew, body, { from = 0.29, to = 0.69, half = 0.75, ...style }) {
  const k = body.size
  const [n, m] = [sew.count(14, 5), sew.count(12, 5)]
  const at = (x, t, lift) => body.on(x * half * mix(1, 0.8, t), mix(from, to, t) * k, lift * k)
  const rows = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => {
    const x = (j / n) * 2 - 1
    const isEdge = j === 0 || j === n || i === 0
    return at(x, i / m, isEdge ? 0.006 : 0.024)
  }))
  const mine = { bind: body.torso, yarn: 'knit', ...style }
  sew.sheet(rows, (i, j) => [(j / n) * 32, (i / m) * 24], mine)
  body.roll(sew, to, 0.013, { yarn: 'strands', colour: style.colour, flat: 1.6 })
}
