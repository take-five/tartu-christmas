import * as THREE from 'three'
import { mix, smooth } from '../Sewing.js'
import { apron, basics, bow, headscarf, sweater } from './townsfolk.js'

const vec = (...p) => new THREE.Vector3(...p)
const TURN = Math.PI * 2

/** A snout of lighter felt with a nose, a seam and a mouth below it. */
function snout(sew, head, { size = [0.12, 0.095, 0.11], el = -0.24, colour, nose = {}, seam = '#4a2c26', whiskers = false, mouth = true }) {
  const k = head.size
  const at = head.on(0, el, size[2] * 0.12 * k)
  const [w, h, d] = size.map((v) => v * k)
  const mine = { bind: 'Head' }
  sew.ball(at.toArray(), [w, h, d], { around: 18, rows: 11, colour, ...mine })
  const on = (a, b, lift = 0.002) => vec(Math.sin(a) * Math.cos(b) * (w + lift), Math.sin(b) * (h + lift), Math.cos(a) * Math.cos(b) * (d + lift)).add(at)
  const { r = 0.04, colour: dark = '#2a1c1e', yarn = 'gloss', flat = 0.75 } = nose
  sew.ball(on(0, 0.5, 0.004).toArray(), [r * k * 1.15, r * k * flat, r * k * 0.8], { around: 20, rows: 10, colour: dark, yarn, ...mine })
  const thread = { radius: 0.0042 * k, colour: seam, ...mine }
  if (mouth) {
    sew.stitches([[on(0, 0.22), on(0, -0.06)], ...[-1, 1].flatMap((side) => [[on(0, -0.06), on(side * 0.34, -0.26)], [on(side * 0.34, -0.26), on(side * 0.62, -0.19)], [on(side * 0.62, -0.19), on(side * 0.86, 0.04)]])], { ...thread, least: 1 })
  }
  if (whiskers) for (const side of [-1, 1]) for (const [b, up] of [[0.12, 0.05], [-0.05, 0], [-0.22, -0.05]]) sew.stitches([[on(side * 1.0, b), on(side * 1.0, b).add(vec(side * 0.13 * k, up * k, 0.02))]], { radius: 0.0024 * k, colour: '#f7efe0', ...mine })
  return { on, at }
}

/** A tail from under the back of the coat. `points` are [back, up, aside] in metres from the hips. */
function tail(sew, body, points, radius, style) {
  const k = body.size
  const root = body.on(Math.PI, body.hip + 0.05 * k, -0.02)
  sew.tube(points.map(([back, up, aside = 0]) => root.clone().add(vec(aside * k, up * k, -back * k))), (t) => radius(t) * k, { around: 12, rows: 14, bind: 'Pelvis', ...style })
}

/** Soft spines of felt on the back of the head or on the back. `at(i)` gives the place and the direction. */
function spines(sew, places, { long = 0.085, thick = 0.017, colours, bind }) {
  places.forEach(([p, out], i) => {
    const end = p.clone().addScaledVector(out, long * (0.85 + 0.3 * ((i * 7) % 5) / 4)).add(vec(0, -0.008, 0))
    sew.tube([p.clone().addScaledVector(out, -0.012), p.clone().lerp(end, 0.5), end], (t) => thick * (1.02 - t), { around: sew.level ? 4 : 6, rows: 2, stitches: 4, colour: colours[i % colours.length], bind })
  })
}

/** Points that lie evenly on a ball, from the front parting `edge(az)` to the back. */
function evenly(count, from, to) {
  return Array.from({ length: count }, (_, i) => [((i * 2.39996) % TURN) - Math.PI, Math.asin(mix(Math.sin(from), Math.sin(to), (i + 0.5) / count))])
}

function hedgehog(sew, body, head, { coat, second, hat, ...o }) {
  const FACE = '#f0d3ae'
  basics(sew, body, head, {
    ...o, skin: FACE, coat: null, sleeves: { yarn: 'knit' },
    face: { eyes: { az: 0.33, el: 0.08, r: 0.034 }, nose: null, mouth: null, cheeks: { az: 0.72, el: -0.2, colour: '#ea8f7c' }, brows: { colour: '#5c3c2c', el: 0.42 } },
    mittens: { colour: FACE, second: FACE, chart: 'plain', yarn: 'felt', size: 0.85 }, boots: { colour: '#7b5236', sock: { colour: second } },
  })
  sweater(sew, body, { chart: 'zigzag', second, bands: [[0.72, 0.98]] })
  snout(sew, head, { size: [0.085, 0.08, 0.15], el: -0.16, colour: FACE, nose: { r: 0.042, flat: 0.95 } })
  head.ears(sew, { az: 1.05, el: 0.62, size: [0.055, 0.055, 0.026], colour: '#8a5a3c', inner: '#efb59a', roll: 0.4 })
  // The dark cap below the spines.
  const edge = (az) => mix(0.85, -0.75, smooth(0.35, 1.2, Math.abs(az)))
  head.hair(sew, { yarn: 'felt', dye: undefined, colour: '#5f3f2e', lift: 0.02, scallop: 0.03, edge })
  const count = [150, 64, 26][sew.level]
  const thick = [0.019, 0.028, 0.042][sew.level]
  const isBack = ([az, el]) => el > edge(az) + 0.04 && !(hat && el > 0.98)
  spines(sew, evenly(count, -0.8, 1.5).filter(isBack).map(([az, el]) => [head.on(az, el, 0.014), head.out(az, el).add(vec(0, 0.12, -0.35)).normalize()]), { long: 0.095 * head.size, thick: thick * head.size, colours: ['#6b4630', '#a9764c', '#8a5c3c', '#d8b184'], bind: 'Head' })
}

function bakerHat(sew, head) {
  const k = head.size
  const m = head.hatFrame(0.82, -0.12, 0.1)
  const mine = { colour: '#fbf6ea', bind: 'Head', matrix: m, part: 'all' }
  const rings = (rows) => rows.map((r) => r.map((v) => v * k))
  sew.lathe(rings([[-0.02, 0.17, 0.165], [0, 0.192, 0.186], [0.07, 0.198, 0.192], [0.076, 0.18, 0.175]]), { around: 24, rows: 6, yarn: 'rib', stitches: 64, ...mine })
  sew.lathe(rings([[0.07, 0.185, 0.18], [0.12, 0.25, 0.245], [0.18, 0.272, 0.265], [0.225, 0.22, 0.215], [0.245, 0.1, 0.1], [0.246, 0, 0]]), { around: 30, rows: 14, warp: (p, a) => p.multiply(vec(1 + 0.05 * Math.sin(a * 9), 1, 1 + 0.05 * Math.sin(a * 9))), ...mine })
}

/** The otter without its clothes. */
export function otterFace(sew, head, fur = '#8a5f45') {
  head.ears(sew, { az: 1.25, el: 0.62, size: [0.048, 0.045, 0.026], colour: fur, inner: '#e0b596', roll: 0.5 })
  snout(sew, head, { size: [0.135, 0.092, 0.095], el: -0.24, colour: '#f1dfc4', nose: { r: 0.045, flat: 0.7 }, whiskers: true })
  // The light throat.
  sew.ball(head.on(0, -0.75, -0.012).toArray(), [0.17 * head.size, 0.1 * head.size, 0.12 * head.size], { around: 16, rows: 8, colour: '#f1dfc4', bind: 'Head', least: 1 })
}

export const OTTER_TAIL = [[[0, 0], [0.1, -0.05], [0.24, -0.13, 0.02], [0.36, -0.14, 0.05], [0.46, -0.08, 0.08]], (t) => 0.085 * (1 - t * 0.72)]

export const ANIMALS = {
  /** A fox in an elegant long coat. */
  w6(kit) {
    const { sew, body, head } = kit
    const FUR = '#cf6b2e'
    basics(sew, body, head, { ...kit, skin: FUR, coat: { folds: 0.05 }, face: { eyes: { az: 0.36, el: 0.06, r: 0.036, lashes: true }, nose: null, mouth: null, cheeks: null }, mittens: { colour: '#3a2422', second: '#f3e9d6', chart: 'dots' }, boots: { colour: '#3a2422', sock: { colour: '#f3e9d6' } } })
    // White cheeks meet in the snout.
    for (const side of [-1, 1]) {
      const at = (x, y) => head.on(side * 0.55 + x * 0.36, -0.33 + y * 0.3 + side * x * 0.08)
      sew.patch(at, { normal: head.out(side * 0.55, -0.33), thick: 0.008, colour: '#f8eedd', bind: 'Head' })
    }
    snout(sew, head, { size: [0.085, 0.075, 0.16], el: -0.2, colour: '#f8eedd', nose: { r: 0.036 } })
    head.ears(sew, { az: 0.74, el: 0.95, size: [0.09, 0.145, 0.03], point: 0.85, roll: 0.25, colour: FUR, inner: '#f6dcc4' })
    tail(sew, body, [[0, 0], [0.09, -0.06], [0.22, -0.08, -0.05], [0.33, 0.03, -0.12], [0.36, 0.17, -0.15]], (t) => 0.05 + 0.085 * Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.82), { yarn: 'curls', colour: FUR })
    tail(sew, body, [[0.345, 0.09, -0.135], [0.36, 0.16, -0.15], [0.355, 0.23, -0.155]], (t) => 0.105 * (1 - t * 0.75), { yarn: 'curls', colour: '#f8eedd', rows: 6 })
    const low = body.form[0][0] / body.size
    body.roll(sew, low + 0.02, 0.03, { colour: '#f3e9d6' })
    body.buttons(sew, [0.42, 0.55, 0.68], { r: 0.026, colour: '#2c3a63' })
    body.scarf(sew, { chart: 'dots', ends: [[0.4, 0.3]] })
  },
  /** A sheep with glasses. She knits, so the wool never ends. */
  w8(kit) {
    const { sew, body, head } = kit
    const [FACE, WOOL] = ['#e9d3bd', '#f6efe2']
    basics(sew, body, head, { ...kit, skin: FACE, coat: { yarn: 'curls', dye: undefined, colour: WOOL }, sleeves: { yarn: 'curls', dye: undefined, colour: WOOL, thick: 0.092, cuff: { dye: 'coat', yarn: 'rib', colour: undefined } }, face: { eyes: { az: 0.4, el: 0.05, r: 0.032 }, nose: null, mouth: null, cheeks: { az: 0.74, el: -0.22, colour: '#e8a094' } }, mittens: { colour: '#4d4046', second: '#4d4046', chart: 'plain', yarn: 'felt', size: 0.85 }, boots: { colour: '#4d4046' } })
    snout(sew, head, { size: [0.115, 0.1, 0.1], el: -0.26, colour: '#f1dfcb', nose: { r: 0.038, colour: '#b4716a', yarn: 'felt', flat: 0.55 } })
    head.ears(sew, { az: 1.4, el: 0.25, size: [0.05, 0.115, 0.024], roll: 1.75, colour: FACE, inner: '#efb9a8' })
    head.hair(sew, { yarn: 'curls', dye: undefined, colour: WOOL, lift: 0.05, scallop: 0.1, edge: (az) => mix(0.6, -0.7, smooth(0.6, 1.45, Math.abs(az))) })
    const count = [26, 12, 0][sew.level]
    for (const [az, el] of evenly(count, 0.35, 1.5)) sew.ball(head.on(az, Math.max(el, 0.72 - Math.abs(az) * 0.4), 0.045).toArray(), 0.07 * head.size, { around: 9, rows: 6, yarn: 'curls', colour: WOOL, bind: 'Head' })
    head.glasses(sew, { az: 0.4, el: 0.05, r: 0.062, colour: '#b3454c' })
    // A waistcoat over the fleece.
    body.coat(sew, { from: 0.34, to: 0.93, lift: 0.014, yarn: 'knit', dye: 'coat', chart: 'rose', second: '#f3e9d6', stitches: 96 })
    body.buttons(sew, [0.5, 0.62, 0.74], { colour: '#e2b04c' })
    body.scarf(sew, { ends: [[0.4, 0.3]] })
    // A ball of yarn and two needles stick in the pocket.
    const m = body.frame(-0.7, 0.44 * body.size, 0.05)
    sew.ball([0, 0, 0], 0.06, { matrix: m, yarn: 'strands', colour: '#c8323c', bind: 'Pelvis', around: 14, rows: 9 })
    for (const x of [-1, 1]) sew.tube([vec(x * -0.05, -0.05, 0.02), vec(0, 0.02, 0.055), vec(x * 0.09, 0.12, 0.03)].map((p) => p.applyMatrix4(m)), 0.0055, { yarn: 'gloss', colour: '#d9b98a', bind: 'Pelvis', around: 5, rows: 3, least: 1 })
  },
  /** The baker: a hedgehog with a tall hat. */
  m6(kit) {
    const { sew, body, head } = kit
    hedgehog(sew, body, head, { ...kit, second: '#f3e9d6', hat: true })
    bakerHat(sew, head)
    apron(sew, body, { colour: '#fbf6ea', chart: 'hearts', second: '#c8323c', yarn: 'felt', to: 0.74 })
    body.patch(sew, [0, 0.43], [0.075, 0.04], { colour: '#c8323c', lift: 0.024 })
    bow(sew, body.frame(0, 0.86 * body.size, 0.03), 0.05, { colour: '#c8323c', bind: 'Spine2' })
  },
  /** His wife has a headscarf over the spines. */
  w9(kit) {
    const { sew, body, head } = kit
    hedgehog(sew, body, head, { ...kit, second: '#e8c06a' })
    const k = head.size
    sew.tube([-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35].map((t) => head.on(Math.sign(t || 1) * Math.PI / 2, Math.PI / 2 - Math.abs(t), 0.045 * k)), 0.034 * k, { around: 9, rows: 16, flat: 0.5, up: [0, 0, 1], yarn: 'knit', dye: 'hat', part: 'hat', chart: 'dots', bind: 'Head', stitches: 16 })
    bow(sew, head.frame(0.35, 1.25, 0.085), 0.062, { dye: 'hat', part: 'hat', bind: 'Head' })
    apron(sew, body, { colour: '#fbf6ea', chart: 'rose', second: '#2f6a8a' })
    body.scarf(sew, { ends: [], thick: 0.04 })
  },
  /** A big bear with a hat that is too small. */
  m7(kit) {
    const { sew, body, head } = kit
    const FUR = '#7c5233'
    basics(sew, body, head, { ...kit, skin: FUR, coat: null, legs: { yarn: 'curls', dye: undefined, colour: FUR, thick: 0.115 }, sleeves: { yarn: 'knit', thick: 0.105 }, face: { eyes: { az: 0.36, el: 0.2, r: 0.036, kind: 'button', colour: '#1d1512' }, nose: null, mouth: null, cheeks: null, brows: { colour: '#4c3020', el: 0.52, r: 0.016 } }, mittens: { colour: FUR, second: FUR, chart: 'plain', yarn: 'curls', size: 1.25 }, boots: { colour: '#5a3c2a', size: 1.15, shaft: 0.18 } })
    sweater(sew, body, { chart: 'star', bands: [[0.38, 0.72]], stitches: 128 })
    head.ears(sew, { az: 0.95, el: 0.82, size: [0.085, 0.08, 0.04], colour: FUR, inner: '#d9a878', roll: 0.35, yarn: 'curls' })
    snout(sew, head, { size: [0.14, 0.105, 0.12], el: -0.28, colour: '#dcb285', nose: { r: 0.05 } })
    const m = head.hatFrame(1.02, -0.05, -0.22)
    const mine = { part: 'hat', dye: 'hat', bind: 'Head', matrix: m }
    sew.lathe([[-0.02, 0.13], [0, 0.152], [0.05, 0.156], [0.056, 0.14]], { around: 20, rows: 7, yarn: 'rib', stitches: 48, ...mine })
    sew.lathe([[0.03, 0.142], [0.09, 0.135], [0.14, 0.1], [0.165, 0.05], [0.17, 0]], { around: 20, rows: 9, yarn: 'knit', stitches: 48, chart: 'stripes', second: '#f3e9d6', ...mine })
    head.pompon(sew, vec(0, 0.2, 0).applyMatrix4(m), 0.055, { colour: '#f3e9d6' })
    body.scarf(sew, { thick: 0.062, wide: 0.175, chart: 'stripes', second: '#f3e9d6', ends: [[0.4, 0.34], [0.12, 0.24]] })
    body.patch(sew, [-0.6, 0.33], [0.06, 0.05], { colour: '#e0b04a' })
    tail(sew, body, [[0, 0], [0.05, 0.0], [0.08, 0.01]], () => 0.055, { yarn: 'curls', colour: FUR, rows: 5 })
  },
  /** An otter, at home on the ice. */
  m8(kit) {
    const { sew, body, head } = kit
    const FUR = '#8a5f45'
    basics(sew, body, head, { ...kit, skin: FUR, coat: null, sleeves: { yarn: 'knit', chart: 'stripes', second: '#f3e9d6' }, face: { eyes: { az: 0.42, el: 0.1, r: 0.038 }, nose: null, mouth: null, cheeks: null, brows: { colour: '#5a3a2a', el: 0.42 } }, mittens: { colour: '#e0b04a', second: '#2c3a63', chart: 'zigzag' }, boots: { colour: '#5a4a48', sock: { colour: '#e0b04a' } } })
    sweater(sew, body, { chart: 'stripes', bands: [[0, 1]] })
    otterFace(sew, head, FUR)
    tail(sew, body, ...OTTER_TAIL, { colour: FUR })
    const { tip } = head.hat(sew, { el: 0.62, roll: 0.14, high: 0.035, chart: 'plain', stitches: 64, edge: { stitches: 64 } })
    head.pompon(sew, tip.add(vec(0, 0.03, 0)), 0.06, { colour: '#f3e9d6' })
    body.scarf(sew, { ends: [[2.7, 0.3], [2.4, 0.24]] })
  },
  /** An owl who teaches at the university, with a square cap. */
  m12(kit) {
    const { sew, body, head } = kit
    const [FUR, LIGHT] = ['#8d7159', '#f3e6cd']
    basics(sew, body, head, { ...kit, skin: FUR, coat: { folds: 0.04 }, face: { eyes: { az: 0.4, el: 0.06, r: 0.062, white: { big: 2.05, colour: LIGHT } }, nose: null, mouth: null, cheeks: null }, mittens: { colour: '#5a4636', second: LIGHT, chart: 'lozenge' }, boots: { colour: '#d99a3c', shaft: 0.16 } })
    // A second ring around each eye, and the feathers of the face.
    for (const side of [-1, 1]) {
      const at = (r, a) => head.on(side * 0.4 + Math.sin(a) * r, 0.06 + Math.cos(a) * r, 0.006)
      sew.stitches(Array.from({ length: 26 }, (_, i) => (i / 26) * TURN).map((a) => [at(0.44, a), at(0.55, a)]), { radius: 0.0065, colour: '#e8c98e', bind: 'Head', least: 1 })
      // Tufts above the eyes.
      for (let i = 0; i < 4; i++) sew.tube([head.on(side * (0.52 + i * 0.07), 0.62, 0), head.on(side * (0.62 + i * 0.08), 0.8, 0.05), head.on(side * (0.78 + i * 0.09), 0.86, 0.13 - i * 0.012)], (t) => 0.03 * (1.05 - t), { around: 7, rows: 5, colour: i % 2 ? '#6b523f' : FUR, bind: 'Head' })
    }
    sew.tube([head.on(0, 0.05, 0.01), head.on(0, -0.08, 0.075), head.on(0, -0.26, 0.05)], (t) => 0.046 * (1.05 - 0.92 * t), { around: 9, rows: 8, colour: '#e2963a', bind: 'Head' })
    head.glasses(sew, { az: 0.4, el: 0.06, r: 0.098, colour: '#d9b25a', wire: 0.0075 })
    // Feathers of felt lie on the chest like tiles.
    const k = body.size
    for (let row = 0; row < [6, 4, 0][sew.level]; row++) for (let i = 0; i < 7 - (row % 2); i++) {
      const a = (i - (6 - (row % 2)) / 2) * 0.2
      const y = (0.83 - row * (sew.level ? 0.09 : 0.06)) * k
      const at = (x, up) => body.on(a + x * 0.115 * (up > 0 ? 1 : 1 - 0.3 * up * up), y + up * 0.045 * k, (0.012 + 0.012 * (1 - up)) * k)
      sew.patch(at, { normal: body.out(a, y), thick: 0.006, colour: [LIGHT, '#d9bf98'][(i + row) % 2], bind: body.torso })
    }
    bow(sew, body.frame(0, 0.89 * k, 0.035), 0.055, { dye: 'scarf', bind: 'Spine2' })
    const m = head.hatFrame(0.82, -0.06, 0.07)
    const mine = { colour: '#26283c', bind: 'Head', matrix: m }
    sew.lathe([[-0.03, 0.185, 0.18], [0, 0.205, 0.2], [0.06, 0.2, 0.195], [0.09, 0.15, 0.15]], { around: 22, rows: 6, ...mine })
    const square = (p, a) => {
      const by = 1 / (Math.abs(Math.sin(a + Math.PI / 4)) ** 9 + Math.abs(Math.cos(a + Math.PI / 4)) ** 9) ** (1 / 9)
      return p.set(p.x * by, p.y, p.z * by)
    }
    sew.lathe([[0.078, 0], [0.078, 0.2], [0.082, 0.226], [0.094, 0.226], [0.098, 0.2], [0.1, 0]], { around: 28, rows: 8, warp: square, turn: 0, ...mine })
    sew.ball([0, 0.104, 0], [0.018, 0.01, 0.018], { around: 8, rows: 4, ...mine, colour: '#e8b94e' })
    sew.tube([vec(0, 0.106, 0), vec(0.12, 0.112, 0.06), vec(0.215, 0.096, 0.1), vec(0.23, 0.0, 0.105)].map((p) => p.applyMatrix4(m)), 0.007, { around: 5, rows: 8, yarn: 'strands', colour: '#e8b94e', bind: 'Head', least: 1 })
    sew.tube([vec(0.23, 0.0, 0.105), vec(0.23, -0.04, 0.106), vec(0.23, -0.09, 0.106)].map((p) => p.applyMatrix4(m)), (t) => 0.014 + 0.012 * t, { around: 7, rows: 4, yarn: 'strands', colour: '#e8b94e', bind: 'Head', least: 1 })
  },
}
export { snout, tail }
