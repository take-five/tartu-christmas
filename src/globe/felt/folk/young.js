import * as THREE from 'three'
import { mix, smooth } from '../Sewing.js'
import { OTTER_TAIL, otterFace, tail } from './animals.js'
import { SKINS, basics, bow, flaps, freckles, longHat, sweater } from './townsfolk.js'

const vec = (...p) => new THREE.Vector3(...p)
const hairOf = (sew, head, long, front = 0.62) => head.hair(sew, { cap: 0.28, edge: (az) => mix(mix(front, long, smooth(0.6, 1.45, Math.abs(az))), Math.min(long, -0.6), smooth(1.6, 2.4, Math.abs(az))) })

/** A snowsuit as round as a ball. */
function suit(sew, body, head, o) {
  basics(sew, body, head, { legs: { yarn: 'felt', thick: 0.12 }, ...o, coat: { yarn: 'felt', ...o.coat } })
  body.buttons(sew, [0.5, 0.64, 0.78], { r: 0.03, colour: '#f3e9d6', ...o.buttons })
}

/**
 * A päkapikk, one of the small helpers of Santa Claus, who put sweets into the shoes on the window sill. The pointed hat is almost as high as the rest.
 */
function helper(sew, body, head, { chart, second, beard, ...o }) {
  const HAT = '#c3242f'
  basics(sew, body, head, {
    ...o, skin: SKINS[0], coat: { yarn: 'felt', folds: 0.05 },
    legs: { yarn: 'knit', dye: undefined, colour: '#f3e9d6', second: HAT, chart: 'stripes' },
    face: { eyes: { az: 0.38, el: -0.1, r: 0.036 }, nose: { el: -0.24, r: 0.078, colour: '#e79a82', size: [1.05, 0.95, 1.05] }, mouth: beard ? null : { el: -0.56, wide: 0.24 }, cheeks: { az: 0.76, el: -0.34, r: 0.056 } },
    mittens: { colour: '#f3e9d6', second: HAT, chart: 'zigzag' }, boots: { curl: 0.12, sock: { colour: '#f3e9d6' }, ...o.boots },
  })
  body.roll(sew, 0.55, 0.022, { yarn: 'felt', colour: '#5a3624', flat: 1.5 })
  body.button(sew, body.frame(0, 0.55 * body.size, 0.03), 0.034 * body.size, { bind: body.torso })
  if (beard) head.beard(sew, { long: 0.27, r: 0.038, rows: 2, colour: '#f8f2e7', moustache: true })
  // Points of felt along the collar, with a small bell on each.
  const k = body.size
  const count = sew.level ? 6 : 9
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    const y = 0.87 * k
    sew.tube([body.on(a, y + 0.02, 0.01), body.on(a, y - 0.03 * k, 0.04 * k), body.on(a, y - 0.1 * k, 0.045 * k)], (t) => 0.062 * k * (1.05 - t), { around: 8, rows: 6, flat: 0.3, up: body.out(a, y).toArray(), colour: i % 2 ? HAT : '#f3e9d6', bind: 'Spine2' })
    sew.ball(body.on(a, y - 0.108 * k, 0.045 * k).toArray(), 0.016 * k, { around: 8, rows: 6, yarn: 'gloss', colour: '#e8b94e', bind: 'Spine2', least: 0 })
  }
  const { tip } = head.hat(sew, { dye: undefined, colour: HAT, chart, second, el: 0.16, peak: [[0.1, 0.235, 0.02, 0], [0.22, 0.175, 0.04, 0.02], [0.34, 0.12, 0.06, 0.05], [0.46, 0.075, 0.07, 0.06], [0.56, 0.042, 0.1, 0.02], [0.61, 0.018, 0.15, -0.03]], edge: { colour: '#f3e9d6' } })
  head.pompon(sew, tip, 0.045, { colour: '#f8f2e7' })
}

export const YOUNG = {
  /** A girl with braids that stand out. */
  c1(kit) {
    const { sew, body, head } = kit
    suit(sew, body, head, { ...kit, skin: SKINS[2], face: { eyes: { lashes: true } }, mittens: { colour: '#e0b04a', second: '#b3262f', chart: 'hearts' }, boots: { colour: '#a8455a', sock: { colour: '#f3e9d6' } } })
    freckles(sew, head)
    hairOf(sew, head, -0.35)
    for (const side of [-1, 1]) {
      const a = head.on(side * 1.35, -0.22, 0.01)
      head.braid(sew, [a, a.clone().add(vec(side * 0.09, -0.03, 0.02)), a.clone().add(vec(side * 0.17, -0.1, 0.03)), a.clone().add(vec(side * 0.2, -0.2, 0.05))], 0.042, { bow: '#4f9fb0' })
    }
    const { tip } = head.hat(sew, { chart: 'star', second: '#f3e9d6' })
    head.pompon(sew, tip.add(vec(0, 0.045, 0)), 0.1, { colour: '#f8f2e7' })
    body.scarf(sew, { ends: [[0.4, 0.26]], chart: 'stripes', second: '#f3e9d6' })
  },
  /** A boy with a hat with two corners. */
  c2(kit) {
    const { sew, body, head } = kit
    basics(sew, body, head, { ...kit, skin: SKINS[1], coat: null, sleeves: { yarn: 'knit' }, face: { brows: { dye: 'hair' } }, mittens: { colour: '#3b4a74', second: '#f3e9d6', chart: 'stripes' }, boots: { colour: '#6c8a5a', sock: { colour: '#e0b04a' } } })
    sweater(sew, body, { chart: 'firs', bands: [[0.25, 0.75]], stitches: 96 })
    hairOf(sew, head, -0.3)
    const k = head.size
    head.hat(sew, { el: 0.3, high: -0.01, chart: 'zigzag', second: '#f3e9d6' })
    for (const side of [-1, 1]) {
      const corner = head.on(side * 1.57, 0.95, 0.07)
      sew.tube([head.on(side * 1.4, 0.7, -0.02), head.on(side * 1.5, 0.82, 0.04), corner], (t) => 0.095 * k * (1.02 - 0.75 * t), { around: 12, rows: 6, yarn: 'knit', dye: 'hat', part: 'hat', bind: 'Head' })
      head.pompon(sew, corner.clone().add(vec(side * 0.012, 0.012, 0)), 0.045, { colour: '#f8f2e7' })
    }
    body.scarf(sew, { ends: [[-0.4, 0.3]] })
  },
  /** A girl in a hooded cape. */
  c3(kit) {
    const { sew, body, head } = kit
    suit(sew, body, head, { ...kit, skin: SKINS[3], coat: { folds: 0.06 }, face: { eyes: { lashes: true }, nose: { colour: '#b9644c' }, cheeks: { colour: '#c9604e' } }, mittens: { colour: '#f3e9d6', second: '#3f7a63', chart: 'rose' }, boots: { colour: '#3f7a63' } })
    hairOf(sew, head, -0.2, 0.7)
    const k = head.size
    const [n, m] = [sew.count(28, 10), sew.count(12, 5)]
    const edge = (az) => mix(0.72, -1.3, smooth(0.6, 1.15, Math.abs(az)))
    const peak = (az, t) => 0.13 * Math.exp(-(((t - 0.28) / 0.22) ** 2)) * smooth(1.6, 3, Math.abs(az))
    const at = (i, j) => {
      const az = ((j % n) / n) * Math.PI * 2 - Math.PI
      const t = Math.min(1, i / m)
      return head.on(az, mix(Math.PI / 2, edge(az), t), (i > m ? 0.01 : 0.045 + peak(az, t)) * k)
    }
    sew.sheet(Array.from({ length: m + 2 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => at(i, j))), (i, j) => [(j / n) * 80, (i / m) * 40], { dye: 'coat', bind: 'Head', inside: true })
    sew.tube(Array.from({ length: 25 }, (_, i) => mix(-1.02, 1.02, i / 24)).map((t) => {
      const az = Math.sign(t) * smooth(0, 1, Math.min(1, Math.abs(t))) * 1.02
      return head.on(az, mix(0.74, -1.05, smooth(0.12, 1, Math.abs(t))), 0.05 * k)
    }), 0.03 * k, { around: 8, rows: 34, yarn: 'curls', colour: '#f8f2e7', bind: 'Head' })
    bow(sew, body.frame(0, 0.86 * body.size, 0.05), 0.05, { colour: '#e0b04a', bind: 'Spine2' })
  },
  c4: (kit) => helper(kit.sew, kit.body, kit.head, { ...kit, chart: 'dots', second: '#f3e9d6', boots: { colour: '#3f7a63' } }),
  c8: (kit) => helper(kit.sew, kit.body, kit.head, { ...kit, beard: true, chart: 'plain', boots: { colour: '#5a3624' } }),
  /** A young otter. */
  c5(kit) {
    const { sew, body, head } = kit
    const FUR = '#9a6d50'
    basics(sew, body, head, { ...kit, skin: FUR, coat: null, sleeves: { yarn: 'knit' }, face: { eyes: { az: 0.42, el: 0.08, r: 0.042 }, nose: null, mouth: null, cheeks: null }, mittens: { colour: '#c8323c', second: '#f3e9d6', chart: 'dots' }, boots: { colour: '#4f6f8f', sock: { colour: '#f3e9d6' } } })
    sweater(sew, body, { chart: 'zigzag', bands: [[0.3, 0.6]] })
    otterFace(sew, head, FUR)
    tail(sew, body, ...OTTER_TAIL, { colour: FUR })
    const k = head.size
    sew.tube([-1.4, -0.9, -0.45, 0, 0.45, 0.9, 1.4].map((t) => head.on(Math.sign(t || 1) * Math.PI / 2, Math.PI / 2 - Math.abs(t), 0.025 * k)), 0.016 * k, { around: 7, rows: 14, dye: 'hat', yarn: 'knit', part: 'hat', bind: 'Head' })
    for (const side of [-1, 1]) sew.ball(head.on(side * 1.55, 0.12, 0.045).toArray(), [0.05 * k, 0.085 * k, 0.085 * k], { around: 12, rows: 8, yarn: 'curls', dye: 'hat', part: 'hat', bind: 'Head' })
    body.scarf(sew, { ends: [[2.6, 0.32]], chart: 'stripes', second: '#f3e9d6' })
  },
  /** A boy with ear flaps and a patch on his trousers. */
  c6(kit) {
    const { sew, body, head } = kit
    suit(sew, body, head, { ...kit, skin: SKINS[0], face: { brows: { dye: 'hair' } }, buttons: { colour: '#e0b04a' }, mittens: { colour: '#3f7a63', second: '#f3e9d6', chart: 'zigzag' }, boots: { colour: '#8a5a3c', sock: { colour: '#c8323c' } } })
    freckles(sew, head)
    hairOf(sew, head, -0.3)
    const { tip } = flaps(sew, head, { chart: 'lozenge', second: '#f3e9d6' })
    head.pompon(sew, tip.add(vec(0, 0.035, 0)), 0.075, { dye: 'scarf' })
    body.patch(sew, [0.7, 0.42], [0.055, 0.055], { colour: '#e0b04a' })
    body.patch(sew, [-0.75, 0.56], [0.05, 0.045], { colour: '#4f9fb0' })
    body.scarf(sew, { ends: [[-0.45, 0.26]] })
  },
  /** A girl whose long hat reaches her shoulder. */
  c7(kit) {
    const { sew, body, head } = kit
    basics(sew, body, head, { ...kit, skin: SKINS[4], coat: { yarn: 'knit', chart: 'lozenge', second: '#f3e9d6', stitches: 96, folds: 0.05 }, sleeves: { yarn: 'knit' }, face: { eyes: { lashes: true }, nose: { colour: '#9c5640' }, cheeks: { colour: '#b4543f' } }, mittens: { colour: '#e58aa0', second: '#f3e9d6', chart: 'star' }, boots: { colour: '#c98a34', sock: { colour: '#8a4a7a' } } })
    head.hair(sew, { yarn: 'curls', lift: 0.06, scallop: 0.12, cap: 0.3, edge: (az) => mix(0.6, -0.5, smooth(0.55, 1.4, Math.abs(az))) })
    longHat(sew, head, { chart: 'stripes', second: '#f3e9d6', full: 0.02 }, -1)
    body.scarf(sew, { ends: [] })
  },
}
