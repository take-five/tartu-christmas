import { addHead } from '../head.js'

/** Collar with lapels that leave a gap for the shirt. `y` is the height of the top of the chest. */
function lapels(fine, { y, deep = 0.22, front = 0.13, wide = 0.075, thick = 0.014 }) {
  const low = y - deep
  fine.path([[0, low, front + 0.022, 0.007], [0, y + 0.03, front - 0.02, 0.046]], { op: 'cut', k: 0.01 })
  fine.path([[0, low - 0.01, front - 0.035, 0.03], [0, y + 0.05, 0.03, 0.052]], { k: 0.004 })
  for (const s of [1, -1]) {
    const y1 = y - deep * 0.32
    fine.strap([0.02 * s, low, front - 0.002], [wide * 0.95 * s, y1, front - 0.014], thick * 1.7, 0.009, [0.4 * s, 0.1, 1], { k: 0.008 })
    fine.strap([wide * s, y1, front - 0.016], [wide * 0.8 * s, y + 0.045, 0.02], thick * 1.5, 0.01, [0.7 * s, 0.4, 1], { k: 0.012 })
    fine.path([[wide * 0.8 * s, y + 0.045, 0.02, 0.014], [wide * 0.6 * s, y + 0.06, -0.045, 0.015], [0, y + 0.066, -0.07, 0.015]], { k: 0.012 })
  }
}

const bow = (fine, y, z) => {
  for (const s of [1, -1]) fine.ball([0.03 * s, y, z], [0.03, 0.019, 0.013], { turn: [0, 0, 0.2 * s], k: 0.004 })
  fine.ball([0, y, z + 0.006], 0.012, { k: 0.003 })
}

/** Kreutzwald in a coat with a short cape, cut straight at the bottom. */
export function kreutzwald({ body, fine }) {
  body.loft([[0, 0, 0, 0.215, 0.135], [0, 0.1, 0.01, 0.235, 0.15], [0, 0.25, 0.01, 0.25, 0.155], [0, 0.35, -0.01, 0.2, 0.11], [0, 0.41, -0.02, 0.08, 0.075]], { round: 0.015 })
  for (const s of [1, -1]) {
    body.bar([0.06 * s, 0.4, -0.02], 0.055, [0.215 * s, 0.33, -0.02], 0.07, { k: 0.03 })
    // Each half of the cape hangs from the shoulder in straight folds.
    const cape = body.within([0.235 * s, 0.12, 0], [0, 0, -0.16 * s])
    cape.loft([[0, 0, 0, 0.115, 0.15], [0, 0.12, 0, 0.095, 0.135], [-0.01 * s, 0.21, 0, 0.055, 0.1], [-0.05 * s, 0.26, -0.005, 0.02, 0.05]], { k: 0.012, folds: { n: 9, deep: [0.06, 0], phase: s } })
  }
  lapels(fine, { y: 0.4, deep: 0.27, front: 0.15, wide: 0.088, thick: 0.017 })
  bow(fine, 0.395, 0.105)
  addHead(fine.within([0, 0.555, 0.02], [0, 0.04, 0], 1.06), { hair: ['short', { thick: 1.1, front: 0.07, part: 1 }], age: 1.1, cheeks: 0.95, jaw: 1.04 })
  return { cells: [0.02, 0.0095] }
}

/** Pirogov with bare shoulders cut round, an open coat and a short beard. */
export function pirogov({ body, fine }) {
  body.loft([[0, 0, 0, 0.12, 0.1], [0, 0.05, 0, 0.115, 0.095], [0, 0.1, 0.01, 0.17, 0.115], [0, 0.2, 0.014, 0.245, 0.145], [0, 0.29, 0, 0.235, 0.13], [0, 0.36, -0.015, 0.15, 0.095], [0, 0.42, -0.02, 0.075, 0.07]], { round: 0.02 })
  lapels(fine, { y: 0.4, deep: 0.24, front: 0.14, wide: 0.1, thick: 0.02 })
  bow(fine, 0.4, 0.1)
  addHead(fine.within([-0.005, 0.56, 0.02], [0, -0.45, 0], 1.06), { hair: ['wreath', { thick: 1.1 }], beard: ['full', { long: 0.012, wide: 1.05 }], moustache: ['full', 1], age: 0.8, brow: 1.2 })
  return { cells: [0.02, 0.0095] }
}

/** A plain bust of a scholar in a coat, for the ones without a photo from near. */
const scholar = (look, { width = 1, tie = bow } = {}) => ({ body, fine }) => {
  body.loft([[0, 0, 0, 0.225 * width, 0.14], [0, 0.12, 0.01, 0.25 * width, 0.15], [0, 0.26, 0, 0.245 * width, 0.14], [0, 0.35, -0.012, 0.15, 0.095], [0, 0.4, -0.02, 0.075, 0.07]], { round: 0.02 })
  lapels(fine, { y: 0.38, deep: 0.22, front: 0.146 })
  tie(fine, 0.38, 0.1)
  addHead(fine.within([0, 0.545, 0.02], [0, 0, 0], 1.05), look)
  return { cells: [0.022, 0.01] }
}

export const faehlmann = scholar({ hair: ['short', { thick: 1.3 }], beard: 'sides', age: 0.5 })
export const schmidt = scholar({ hair: ['back', { thick: 0.8 }], beard: ['full', { long: 0.03 }], moustache: ['full', 1.1], age: 0.7 })

/** Ernst von Bergmann without clothes, with a broad beard. The bust is cut straight. */
export function bergmann({ body, fine }) {
  body.loft([[0, 0, 0, 0.245, 0.12], [0, 0.09, 0.005, 0.25, 0.13], [0, 0.18, 0, 0.225, 0.12], [0, 0.26, -0.012, 0.13, 0.09], [0, 0.32, -0.02, 0.07, 0.068]], { round: 0.012 })
  addHead(fine.within([0, 0.455, 0.02], [0, 0, 0], 1.08), { hair: 'wreath', beard: ['full', { long: 0.03, wide: 1.12 }], moustache: ['full', 1.3], neck: 1.12, age: 0.7, brow: 1.2 })
  return { cells: [0.02, 0.0095] }
}

/** The head of Oskar Luts in the hollow of a boulder. The boulder is another part, because it is granite. */
export function luts({ fine }) {
  const head = fine.within([0, 0, 0], [0.06, 0.12, 0])
  addHead(head, { hair: 'wreath', moustache: ['full', 0.8], jaw: 1.08, cheeks: 1.03, age: 1.3, brow: 1.2, neck: 1.1 })
  return { cells: [0.02, 0.0085] }
}

const rock = (x, y, z) => 0.05 * Math.sin(x * 3.1 + y * 2.3) * Math.sin(y * 4.3 + z * 3.7 + 1) + 0.022 * Math.sin(x * 9 + z * 7) * Math.sin(y * 11 + x * 5) + 0.012 * Math.sin(x * 23 + y * 17) * Math.sin(z * 21 + y * 9)

/** The boulder of Oskar Luts, about 3.2 wide and 1.75 high, with a hollow for the head. The foot is at 0. */
export function lutsBoulder({ body }) {
  body.box([0, 0.85, 0], [1.4, 0.62, 0.42], { round: 0.35, grain: rock })
  body.ball([-1.12, 1.18, 0], [0.42, 0.62, 0.4], { turn: [0, 0, -0.35], k: 0.25, grain: rock })
  body.ball([1.25, 0.9, 0.02], [0.45, 0.66, 0.4], { turn: [0, 0, 0.3], k: 0.25, grain: rock })
  body.ball([-0.2, 0.25, 0.02], [0.95, 0.32, 0.42], { k: 0.2, grain: rock })
  body.ball([-0.42, 1.38, 0.5], [0.42, 0.62, 0.52], { op: 'cut', k: 0.06 })
  return { cells: [0.07, 0.07] }
}
