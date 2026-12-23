import { Clay } from '../statues/Clay.js'

// A sitting cat in metres. +z is its front, and y = 0 is the board below it.

export const NECK = [0, 0.275, 0.03]
export const SKULL = [0, 0.336, 0.064]
export const EYE = { at: [0.0195, 0.3405, 0.0975], r: 0.0118 }
/** The tail lies around the left side of the cat, with its tip before the paws: [x, y, z, radius]. */
export const TAIL = [[0, 0.04, -0.115, 0.02], [0.06, 0.022, -0.135, 0.019], [0.115, 0.019, -0.085, 0.018], [0.13, 0.018, -0.01, 0.017], [0.108, 0.017, 0.065, 0.016], [0.055, 0.016, 0.112, 0.014], [0.01, 0.014, 0.122, 0.009]]
export const EARS = [1, -1].map((s) => ({ s, base: [s * 0.029, 0.367, 0.058], tip: [s * 0.044, 0.412, 0.057] }))

const SIDES = [1, -1]

function body() {
  const clay = new Clay()
  clay.ball([0, 0.085, -0.06], [0.083, 0.083, 0.078])
  clay.ball([0, 0.145, -0.018], [0.074, 0.112, 0.074], { turn: [0.32, 0, 0], k: 0.05 })
  clay.ball([0, 0.212, 0.024], [0.06, 0.082, 0.06], { turn: [0.2, 0, 0], k: 0.05 })
  for (const s of SIDES) {
    clay.ball([s * 0.058, 0.074, -0.03], [0.042, 0.07, 0.08], { turn: [-0.25, s * 0.15, 0], k: 0.025 })
    clay.ball([s * 0.038, 0.19, 0.036], [0.027, 0.056, 0.034], { k: 0.03 })
    clay.path([[s * 0.034, 0.165, 0.052, 0.025], [s * 0.03, 0.085, 0.064, 0.0185], [s * 0.028, 0.025, 0.066, 0.0165]], { k: 0.02 })
    clay.ball([s * 0.028, 0.013, 0.079], [0.0195, 0.0135, 0.026], { k: 0.01 })
    clay.ball([s * 0.066, 0.013, 0.042], [0.019, 0.013, 0.038], { turn: [0, s * 0.2, 0], k: 0.012 })
    // The lines between the toes.
    for (const toe of [-0.0065, 0.0065]) clay.bar([s * 0.028 + toe, 0.008, 0.107], 0.0016, [s * 0.028 + toe, 0.024, 0.098], 0.0012, { op: 'cut', k: 0.003 })
  }
  return clay.solids
}

/** The head with the neck, which goes down into the chest. */
function head() {
  const clay = new Clay()
  clay.bar([0, 0.225, 0.02], 0.059, [0, 0.312, 0.042], 0.046)
  const skull = clay.within(SKULL)
  skull.ball([0, 0.003, 0], [0.047, 0.042, 0.046], { k: 0.03 })
  skull.ball([0, 0.02, 0.018], [0.03, 0.02, 0.026], { k: 0.02 })
  skull.bar([0, 0.016, 0.034], 0.013, [0, -0.007, 0.0465], 0.0085, { k: 0.014 })
  for (const s of SIDES) {
    skull.ball([s * 0.028, -0.013, 0.008], [0.0265, 0.0245, 0.029], { k: 0.022 })
    skull.ball([s * 0.0108, -0.0175, 0.0405], [0.0135, 0.011, 0.0125], { k: 0.008 })
  }
  skull.ball([0, -0.0285, 0.0345], [0.0115, 0.008, 0.011], { k: 0.009 })
  skull.ball([0, -0.0075, 0.0535], [0.0058, 0.0042, 0.004], { k: 0.002 })
  // The mouth is a line below the nose that divides to both sides.
  skull.bar([0, -0.012, 0.056], 0.001, [0, -0.021, 0.0535], 0.001, { op: 'cut', k: 0.003 })
  for (const s of SIDES) skull.bar([0, -0.0215, 0.0535], 0.001, [s * 0.013, -0.0265, 0.046], 0.001, { op: 'cut', k: 0.003 })
  for (const { base, tip } of EARS) {
    clay.bar(base, 0.022, tip, 0.0025, { k: 0.01 })
    clay.bar([base[0], base[1] + 0.004, base[2] + 0.013], 0.0165, [tip[0], tip[1] - 0.004, tip[2] + 0.006], 0.002, { op: 'cut', k: 0.003 })
  }
  for (const s of SIDES) clay.ball([s * EYE.at[0], EYE.at[1], EYE.at[2] + 0.004], EYE.r * 0.95, { op: 'cut', k: 0.006 })
  return clay.solids
}

const tail = () => new Clay().path(TAIL, { k: 0.01 }).solids

/** The parts of the cat with the size of their cells in metres. The face needs the finest ones. */
export const PARTS = [
  { name: 'body', solids: body(), cell: 0.0068 },
  { name: 'head', solids: head(), cell: 0.0036 },
  { name: 'tail', solids: tail(), cell: 0.0064 },
]
