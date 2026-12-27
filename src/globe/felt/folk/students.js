import * as THREE from 'three'
import { mix, smooth } from '../Sewing.js'
import { SKINS, basics, sweater } from './townsfolk.js'

const vec = (...p) => new THREE.Vector3(...p)

/** Two invented organisations. The colours do not belong to a real one, see src/scenes/groups/students.js. */
const WINE = { crown: '#8e1f36', band: '#f1ece0', stripe: '#26305a' }
const WHITE = { crown: '#f4efe2', band: '#1f6f73', stripe: '#c8323c' }

/** The flat cap of an Estonian student: a wide crown, a band with stripes and a short black peak. */
export function studentCap(sew, head, { crown, band, stripe }, { tilt = -0.1, roll = 0.12, ...style } = {}) {
  const k = head.size
  const m = head.hatFrame(0.56, tilt, roll)
  const mine = { part: 'hat', bind: 'Head', matrix: m, around: 28, ...style }
  const rings = (rows) => rows.map((r) => r.map((v) => v * k))
  sew.lathe(rings([[-0.008, 0.222, 0.212], [0, 0.238, 0.228], [0.03, 0.242, 0.232], [0.062, 0.244, 0.234], [0.066, 0.23, 0.22]]), { rows: 6, colour: band, ...mine })
  for (const y of [0.014, 0.046]) sew.lathe(rings([[y - 0.008, 0.236, 0.226], [y - 0.006, 0.249, 0.239], [y + 0.006, 0.25, 0.24], [y + 0.008, 0.238, 0.228]]), { rows: 4, colour: stripe, yarn: 'strands', ...mine, least: 1 })
  sew.lathe(rings([[0.062, 0.24, 0.23], [0.09, 0.292, 0.28], [0.112, 0.326, 0.312], [0.126, 0.33, 0.316], [0.14, 0.31, 0.298], [0.152, 0.2, 0.19], [0.154, 0, 0]]), { rows: 14, colour: crown, ...mine })
  sew.lathe(rings([[0.114, 0.322, 0.31], [0.116, 0.339, 0.326], [0.126, 0.341, 0.328], [0.129, 0.325, 0.312]]), { rows: 4, colour: band, yarn: 'strands', ...mine, least: 1 })
  sew.ball(vec(0, -0.002, 0.225).multiplyScalar(k).toArray(), [0.165 * k, 0.012 * k, 0.085 * k], { around: 16, rows: 6, turned: [0.42, 0, 0], colour: '#1d1b22', yarn: 'gloss', ...mine })
  sew.ball([0, 0.156 * k, 0], [0.02 * k, 0.01 * k, 0.02 * k], { around: 8, rows: 4, colour: band, ...mine, least: 1 })
}

const hairUnderCap = (sew, head, long) => head.hair(sew, { cap: 0.52, edge: (az) => mix(mix(0.58, long, smooth(0.55, 1.4, Math.abs(az))), Math.min(long, -0.6), smooth(1.6, 2.4, Math.abs(az))) })

/** A ribbon in the colours of the cap across the chest. */
function ribbon(sew, body, { crown, band, stripe }) {
  const k = body.size
  ;[crown, band, stripe].forEach((colour, i) => {
    const points = Array.from({ length: 9 }, (_, n) => {
      const t = n / 8
      return body.on(mix(-1.05, 1.05, t), mix(0.86, 0.5, t) * k + (i - 1) * 0.022 * k, 0.008 * k)
    })
    sew.tube(points, 0.0125 * k, { around: 6, rows: 14, flat: 0.45, up: [0, 0, 1], colour, bind: body.torso })
  })
}

function satchel(sew, body, colour = '#8a5a34') {
  const m = body.frame(2.2, 0.5 * body.size, 0.05)
  const k = body.size
  const box = (p) => {
    // A ball becomes a soft box.
    const by = ([v, r]) => Math.sign(v) * Math.min(1, Math.abs(v / r) * 1.35) * r
    return p.set(by([p.x, 0.12 * k]), by([p.y, 0.09 * k]), by([p.z, 0.045 * k]))
  }
  sew.ball([0, 0, 0], [0.12 * k, 0.09 * k, 0.045 * k], { around: 18, rows: 10, warp: box, matrix: m, colour, bind: 'Pelvis', part: 'pack' })
  sew.tube(Array.from({ length: 13 }, (_, i) => i / 12).map((t) => body.on(mix(2.2, -0.9, t), mix(0.58, 0.9, Math.sin(t * Math.PI * 0.62)) * k, 0.012 * k)), 0.017 * k, { around: 6, rows: 22, flat: 0.4, up: [0, 1, 0], colour, bind: body.torso, part: 'pack' })
}

const student = (colours, { skin, chart, mitten, hair = -0.35, face, boots, long }) => (kit) => {
  const { sew, body, head } = kit
  basics(sew, body, head, { ...kit, skin, coat: null, sleeves: { yarn: 'knit' }, face: { brows: { dye: 'hair' }, ...face }, mittens: mitten, boots })
  sweater(sew, body, { chart, bands: [[0.6, 0.95]] })
  hairUnderCap(sew, head, hair)
  long?.(kit)
  studentCap(sew, head, colours)
  ribbon(sew, body, colours)
  satchel(sew, body)
  body.scarf(sew, { chart: 'stripes', second: '#f3e9d6', ends: [[-0.42, 0.4]] })
}

export const STUDENTS = {
  m4: student(WINE, { skin: SKINS[0], chart: 'zigzag', mitten: { colour: '#26305a', second: '#f3e9d6', chart: 'star' }, boots: { colour: '#5a4a44', sock: { colour: '#8e1f36' } }, face: { brows: { dye: 'hair', r: 0.014 } } }),
  m10: student(WINE, { skin: SKINS[3], chart: 'lozenge', mitten: { colour: '#c98a34', second: '#26305a', chart: 'zigzag' }, boots: { colour: '#7a4c36', sock: { colour: '#f3e9d6' } }, face: { brows: { dye: 'hair', r: 0.014 }, nose: { colour: '#b9644c', r: 0.05 } } }),
  m11: student(WINE, {
    skin: SKINS[2], chart: 'firs', mitten: { colour: '#8e1f36', second: '#f3e9d6', chart: 'rose' }, boots: { colour: '#6c6f7a' },
    long: ({ sew, head }) => head.beard(sew, { dye: 'hair', colour: undefined, long: 0.07, r: 0.024, rows: 1, moustache: false }),
  }),
  w5: student(WHITE, {
    skin: SKINS[1], chart: 'rose', mitten: { colour: '#1f6f73', second: '#f3e9d6', chart: 'star' }, boots: { colour: '#c9b79a', sock: { colour: '#1f6f73' } }, face: { eyes: { lashes: true }, brows: { dye: 'hair' } },
    long: ({ sew, head }) => {
      for (const side of [-1, 1]) {
        const a = head.on(side * 1.3, -0.25, 0.02)
        head.braid(sew, [a, a.clone().add(vec(side * 0.06, -0.09, 0.06)), a.clone().add(vec(side * 0.01, -0.22, 0.13)), a.clone().add(vec(side * -0.02, -0.33, 0.15))], 0.042, { bow: '#c8323c' })
      }
    },
  }),
  w11: student(WHITE, {
    skin: SKINS[4], chart: 'star', mitten: { colour: '#c8323c', second: '#f3e9d6', chart: 'dots' }, boots: { colour: '#7a4c36', sock: { colour: '#e0b04a' } }, face: { eyes: { lashes: true }, brows: { dye: 'hair' }, nose: { colour: '#9c5640' }, cheeks: { colour: '#b4543f' } },
    long: ({ sew, head }) => {
      for (let i = 0; i < 12; i++) {
        const az = mix(0.95, Math.PI * 2 - 0.95, i / 11)
        head.locks(sew, [[[az, 0.1], [az, -0.4, 0.02], [az, -0.85, 0.05], [az + 0.06, -1.05, 0.09]]], 0.052, { yarn: 'curls' })
      }
    },
  }),
}
