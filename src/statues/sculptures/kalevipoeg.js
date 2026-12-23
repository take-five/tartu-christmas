/** Kalevipoeg leans on his sword with folded hands and looks far away. The blade reaches the ground. */
export function kalevipoeg(studio) {
  const he = studio.pose({
    hips: [0.02, 0.95, 0], waist: [-0.03, 0, -0.08], chest: [-0.06, 0, 0.05], head: [-0.2, -0.32, 0.06], broad: 0.205,
    right: { at: [-0.05, 1.2, 0.3], hint: [-1, 0.12, 0.05] }, left: { at: [0.07, 1.23, 0.3], hint: [1, 0.12, 0.05] },
    leftFoot: { at: [0.15, 0.08, 0.02], toes: [0.35, -0.12, 1] }, rightFoot: { at: [-0.09, 0.08, 0.12], hint: [-0.2, 0, 1], toes: [-0.25, -0.12, 1] },
  })
  he.legs({ bare: true }).trunk({ muscle: 1.35 }).arms({ bare: true, muscle: 1.22 })
  const hips = he.on('pelvis')
  // A skin around the hips, with one end down at his left side.
  hips.body.loft([[0, -0.21, 0.01, 0.176, 0.14], [0, -0.05, 0.004, 0.182, 0.136], [0, 0.07, 0, 0.166, 0.118]], { k: 0.012, folds: { n: 6, deep: [0.06, 0.02], twist: 7, phase: 1 } })
  hips.body.path([[0.15, 0.05, 0.05, 0.04], [0.185, -0.12, 0.06, 0.045], [0.17, -0.31, 0.03, 0.028]], { k: 0.02, grain: (t, u) => 0.006 * Math.sin(u * 110 + t * 20) })
  he.hand('right', { along: [1, -0.12, 0.1], palm: [0, -1, 0.1], curl: 0.35 })
  he.hand('left', { along: [-1, -0.1, 0.25], palm: [0, -1, 0], curl: 0.35 })
  he.head({ hair: ['curly', { thick: 0.93, down: 0.02 }], jaw: 1.1, brow: 1.2, neck: 1.15, age: 0.2 })
  // Hilt, cross and blade.
  const { body, fine } = studio
  fine.ball([0.01, 1.165, 0.345], 0.026)
  fine.bar([-0.1, 1.02, 0.352], 0.016, [0.13, 1.03, 0.352], 0.016)
  studio.bar([[0.01, 1.16, 0.345], [0.015, 1.02, 0.352]], 0.017)
  body.box([0.045, 0.52, 0.31], [0.031, 0.52, 0.014], { turn: [-0.08, 0, -0.065], round: 0.008, k: 0.002 })
  fine.box([0.045, 0.52, 0.31], [0.03, 0.51, 0.0135], { turn: [-0.08, 0, -0.065], round: 0.008, k: 0.002 })
}
