import { skirt } from './writers.js'

/** J. V. Jannsen sits with crossed legs and a hand on his waistcoat, and looks at his daughter. The seat is at 0.46. */
export function jannsen(studio) {
  const he = studio.pose({
    hips: [0, 0.56, 0], waist: [-0.02, 0, 0], chest: [0.05, 0, 0], head: [0.22, 0.42, 0],
    right: { at: [-0.13, 0.95, 0.27], hint: [-1, -0.35, -0.3] }, left: { at: [0.12, 0.74, 0.3], hint: [1, -0.2, -0.5] },
    leftFoot: { at: [0.17, 0.24, 0.8], hint: [0, 1, 0.5], toes: [0.3, -0.35, 1] }, rightFoot: { at: [0.0, 0.08, 0.5], hint: [-0.05, 0.6, 1], toes: [0.05, -0.12, 1] },
  })
  he.legs({ wide: 1.05, cuff: 1.12 }).jacket({ long: 0, belly: 0.055, lapel: 0.28, buttons: 1, tie: 'bow', waist: 1.08 }).arms({ wide: 1.08 })
  skirt(studio, he)
  he.hand('right', { along: [1, 0.05, 0.12], palm: [0, 0, -1], curl: 0.2 })
  he.hand('left', { along: [-0.6, -0.35, 0.8], palm: [0, -1, -0.2], curl: 0.3 })
  he.head({ hair: ['short', { thick: 1 }], hat: 'bowler', moustache: ['full', 1.1], beard: 'sides', cheeks: 1.05, jaw: 1.05 })
}

/** The young Lydia Koidula runs on one foot in a coat with a lace collar. */
export function koidula(studio) {
  const she = studio.pose({
    hips: [0, 0.95, 0], waist: [0.16, 0, 0], chest: [0.3, 0.05, 0], head: [0.26, 0.25, 0], broad: 0.16,
    left: { at: [0.4, 0.98, 0.42], hint: [0.6, 0.2, -1] }, right: { at: [-0.3, 0.93, 0.0], hint: [-0.7, 0.1, -1] },
    leftFoot: { at: [0.12, 0.36, -0.62], hint: [0, -1, 0.3], toes: [0, -0.8, -0.45] }, rightFoot: { at: [-0.03, 0.08, 0.02], toes: [0, -0.12, 1] },
  })
  she.legs({ wide: 0.72, crease: 0.002, boot: 0.45 }).arms({ wide: 0.98 })
  she.jacket({ long: 0, shirt: false, tie: null, buttons: 0, collar: null, belly: 0.02 })
  const hips = she.on('pelvis')
  // The coat flies back over the raised leg.
  hips.body.loft([[0, -0.42, -0.1, 0.225, 0.26], [0, -0.2, -0.04, 0.2, 0.19], [0, 0.05, 0, 0.165, 0.135], [0, 0.2, 0.012, 0.15, 0.125]], { k: 0.03, folds: { n: 6, deep: [0.05, 0.01], phase: 2, twist: 1.5 } })
  hips.body.bar([0.08, -0.12, -0.1], 0.13, [0.1, -0.33, -0.32], 0.09, { k: 0.08 })
  const chest = she.on('spine')
  chest.fine.loft([[0, 0.3, 0.004, 0.2, 0.15], [0, 0.37, -0.008, 0.17, 0.125], [0, 0.45, -0.016, 0.07, 0.066]], { k: 0.006, folds: { n: 14, deep: [0.045, 0], phase: 1 }, grain: (x, y, z) => 0.004 * Math.sin(x * 120) * Math.sin(y * 110) * Math.sin(z * 120) })
  she.hand('left', { along: [0.35, -0.55, 0.8], palm: [-0.4, -0.7, -0.3], curl: 0.15, spread: 0.12, scale: 0.88 })
  she.hand('right', { along: [-0.15, -1, 0.1], palm: [1, 0, 0], curl: 0.25, scale: 0.88 })
  she.head({ hair: ['curly', { thick: 1.12, down: 0.12 }], jaw: 0.84, brow: 0.6, nose: 0.85, age: 0, neck: 0.82 })
}
