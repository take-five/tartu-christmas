import { addHead } from '../head.js'

const FULL_TURN = Math.PI * 2

/** Bust of Barclay de Tolly in a uniform with a cloak over one shoulder. The foot of the bust is at 0. */
export function barclay({ body, fine }) {
  body.loft([[0, 0, 0, 0.13, 0.13], [0, 0.03, 0, 0.125, 0.125], [0, 0.05, 0, 0.085, 0.085], [0, 0.085, 0, 0.065, 0.065], [0, 0.13, 0, 0.09, 0.075]], { k: 0.01 })
  const chest = body.within([0, 0.12, 0])
  chest.loft([[0, 0, 0.01, 0.07, 0.06], [0, 0.06, 0.02, 0.165, 0.11], [0, 0.17, 0.012, 0.222, 0.135], [0, 0.26, 0, 0.215, 0.12], [0, 0.32, -0.01, 0.12, 0.085], [0, 0.36, -0.012, 0.07, 0.065]], { k: 0.02, round: 0.02 })
  // The epaulette is on his left shoulder, and the cloak hides the other one.
  fine.ball([0.2, 0.41, -0.005], [0.066, 0.022, 0.062], { turn: [0, 0, -0.28], k: 0.012 })
  for (let i = 0; i < 13; i++) {
    const a = (i / 12) * Math.PI
    const [x, z] = [0.2 + Math.sin(a) * 0.062, -0.005 + Math.cos(a) * 0.062]
    fine.bar([x, 0.398, z], 0.009, [x + 0.012 * Math.sin(a), 0.34, z * 1.05], 0.008, { k: 0.004 })
  }
  // The cloak goes from the right shoulder over the chest to the left side in deep folds.
  const folds = (x, y, z) => 0.011 * Math.sin((y + x * 0.42 + Math.abs(z) * 0.1) * 105) + 0.005 * Math.sin((y * 0.8 + x) * 60)
  body.ball([-0.03, 0.255, 0.02], [0.245, 0.115, 0.155], { turn: [0, 0, -0.3], k: 0.012, grain: folds })
  body.ball([-0.15, 0.35, -0.01], [0.11, 0.1, 0.125], { k: 0.03, grain: (x, y) => 0.009 * Math.sin(x * 95 + y * 40) })
  body.ball([0, 0.33, -0.07], [0.2, 0.13, 0.07], { k: 0.03, grain: (x) => 0.008 * Math.sin(x * 75) })
  // Stiff collar with braid, open under the chin.
  fine.loft([[0, 0.44, -0.004, 0.078, 0.078], [0, 0.5, -0.012, 0.068, 0.072], [0, 0.535, -0.018, 0.069, 0.074]], { k: 0.008 })
  fine.bar([0, 0.46, 0.09], 0.012, [0, 0.56, 0.06], 0.022, { op: 'cut', k: 0.01 })
  fine.ball([0.07, 0.36, 0.13], [0.024, 0.024, 0.01], { k: 0.003 })
  addHead(fine.within([-0.004, 0.64, 0.012], [-0.03, -0.5, 0]), { hair: ['wreath', { thick: 1.15 }], beard: 'sides', nose: 1.1, jaw: 1.03, age: 0.6 })
  fine.within([-0.004, 0.64, 0.012], [-0.03, -0.5, 0]).ball([0, 0.09, 0.012], [0.05, 0.032, 0.06], { k: 0.015, grain: (x, y, z) => 0.002 * Math.sin(x * 230 + z * 60) })
  return { cells: [0.022, 0.0085] }
}

/** Weapons and flags at the foot of the pillar, which is 0.6 wide to each side. The front is +z. */
export function barclayTrophies(studio) {
  const { body, fine } = studio
  body.box([0, 0.03, 0], [0.98, 0.035, 0.98], { round: 0.02 })
  for (let side = 0; side < 4; side++) {
    const turn = (side / 4) * FULL_TURN
    const at = studio.within([0, 0, 0], [0, turn, 0])
    if (side % 2 === 0) armour(at)
    else drum(at)
    // Flags lean on the corners of the pillar.
    for (const s of [1, -1]) {
      flag(at, [0.86 * s, 0.05, 0.62], [0.52 * s, 1.5, 0.6], s)
      flag(at, [0.55 * s, 0.05, 0.9], [0.44 * s, 1.24, 0.66], s)
    }
  }
  fine.within([0.62, 0.17, 0.82], [0, 0.3, Math.PI / 2]).loft([[0, -0.2, 0, 0.1, 0.1], [0, 0.1, 0, 0.085, 0.085], [0, 0.17, 0, 0.08, 0.08], [0, 0.2, 0, 0.1, 0.1], [0, 0.23, 0, 0.1, 0.1]])
  return { cells: [0.045, 0.026] }
}

/** A breastplate under a helmet with a comb. */
function armour({ body }) {
  const c = body.within([0.02, 0.06, 0.8], [-0.08, 0, 0])
  c.loft([[0, 0, 0, 0.2, 0.13], [0, 0.12, 0.02, 0.17, 0.13], [0, 0.32, 0.03, 0.235, 0.16], [0, 0.46, 0, 0.22, 0.13], [0, 0.52, -0.01, 0.12, 0.09]], { round: 0.03 })
  c.bar([0, 0.05, 0.17], 0.012, [0, 0.45, 0.17], 0.012, { k: 0.03 })
  c.loft([[0, 0.55, 0, 0.11, 0.12], [0, 0.66, 0, 0.12, 0.135], [0, 0.78, -0.01, 0.075, 0.09], [0, 0.82, -0.01, 0.02, 0.03]], { round: 0.02 })
  c.path([[0, 0.68, 0.13, 0.03], [0, 0.88, 0.1, 0.035], [0, 0.95, 0, 0.038], [0, 0.88, -0.13, 0.035], [0, 0.68, -0.17, 0.03]], { k: 0.01 })
  c.ball([0, 0.63, 0.13], [0.1, 0.014, 0.06], { k: 0.01 })
  // A shield and a case for cartridges beside it.
  body.box([0.36, 0.22, 0.88], [0.1, 0.17, 0.02], { turn: [-0.3, 0.25, 0.12], round: 0.015 })
  body.box([-0.34, 0.14, 0.86], [0.13, 0.11, 0.07], { turn: [-0.1, -0.3, 0], round: 0.03 })
  body.ball([-0.62, 0.36, 0.78], [0.17, 0.2, 0.1], { turn: [-0.3, -0.5, 0] })
}

function drum({ body }) {
  const c = body.within([0, 0.2, 0.86], [0.1, 0.3, 0.12])
  c.loft([[0, -0.15, 0, 0.21, 0.21], [0, 0.15, 0, 0.21, 0.21]], { round: 0.01 })
  for (const y of [-0.15, 0.15]) c.loft([[0, y - 0.025, 0, 0.225, 0.225], [0, y + 0.025, 0, 0.225, 0.225]], { round: 0.02 })
  body.ball([0.4, 0.27, 0.78], [0.2, 0.24, 0.1], { turn: [-0.35, 0.4, 0] })
  body.ball([-0.38, 0.62, 0.72], [0.12, 0.13, 0.13])
  body.box([-0.4, 0.2, 0.84], [0.12, 0.16, 0.08], { turn: [-0.2, -0.3, 0.2], round: 0.03 })
}

/** A pole with a rolled flag around it and a tip like a leaf. */
function flag(studio, foot, top, s) {
  const { body } = studio
  studio.bar([foot, top], 0.017)
  const p = (t) => foot.map((v, i) => v + (top[i] - v) * t)
  body.path([[...p(0.3), 0.05], [...p(0.45), 0.095], [...p(0.7), 0.07], [...p(0.9), 0.025]], { k: 0.02, grain: (t, u, v) => 0.014 * Math.sin(u * 70 + v * 50 + t * 9 + s) })
  body.ball(p(1.04), [0.03, 0.07, 0.014], { k: 0.01 })
}
