/** Two women from the country. The young one stands with a hand at her chest, and the older one sits. Seen from +z, the seat is at 0.44. */
export function countryWomen(studio) {
  const young = studio.within([-0.42, 0, 0.02])
  const she = young.pose({
    hips: [0, 0.98, 0], waist: [0, 0, 0.05], chest: [-0.05, 0, 0], head: [-0.06, 0.05, 0], broad: 0.165,
    right: { at: [-0.05, 1.27, 0.2], hint: [-1, -0.6, 0] }, left: { at: [0.42, 1.12, 0.0], hint: [0.6, 0, -1] },
    leftFoot: { at: [0.11, 0.08, -0.04] }, rightFoot: { at: [-0.1, 0.08, 0.08], toes: [-0.15, -0.12, 1] },
  })
  she.legs({ wide: 0.88, cuff: 1.35, crease: 0.0025 }).trunk({ woman: true }).arms({ bare: true, muscle: 0.88 })
  she.on('pelvis').body.loft([[0, 0.05, 0, 0.166, 0.122], [0, 0.1, 0, 0.152, 0.115]], { k: 0.006 })
  she.on('spine').fine.path([[0.07, 0.38, 0.045, 0.007], [0.005, 0.24, 0.118, 0.007], [-0.07, 0.38, 0.045, 0.007]], { k: 0.005 })
  she.hand('right', { along: [0.6, 0.75, 0.2], palm: [0, 0, -1], curl: 0.4 })
  she.hand('left', { along: [0.5, -0.8, 0.1], palm: [-0.4, -0.3, -1], curl: 0.3 })
  she.head({ hair: ['long', { thick: 0.7, down: 0.15, wave: 0.35 }], jaw: 0.86, nose: 1, brow: 0.7, cheeks: 0.94, age: 0.1, neck: 0.86 })

  const older = studio.within([0.14, 0, 0], [0, -0.12, 0])
  const her = older.pose({
    hips: [0, 0.55, 0], waist: [0.05, 0, 0], chest: [0.2, 0, 0], head: [0.2, -0.32, 0], broad: 0.18,
    right: { at: [-0.05, 0.72, 0.36], hint: [-1, -0.2, -0.2] }, left: { at: [0.06, 0.73, 0.35], hint: [1, -0.2, -0.2] },
    leftFoot: { at: [0.07, 0.08, 0.5], hint: [0, 0.7, 1], toes: [0.12, -0.12, 1] }, rightFoot: { at: [-0.12, 0.08, 0.55], hint: [0, 0.7, 1], toes: [-0.12, -0.12, 1] },
  })
  her.legs({ bare: true }).jacket({ long: 0, shirt: false, tie: null, buttons: 0, collar: null, belly: 0.045, waist: 1.08 }).arms({ wide: 1 })
  const { body } = older
  // Skirt from the lap to the middle of the shins.
  body.box([0, 0.55, 0.2], [0.2, 0.115, 0.3], { round: 0.1, k: 0.04 })
  body.loft([[-0.02, 0.27, 0.46, 0.2, 0.125], [-0.01, 0.42, 0.45, 0.195, 0.125], [0, 0.57, 0.4, 0.18, 0.12]], { k: 0.04, folds: { n: 6, deep: [0.04, 0], phase: 1 } })
  // Straps and the bib of an apron.
  const chest = her.on('spine')
  chest.fine.box([0, 0.14, 0.165], [0.1, 0.1, 0.012], { turn: [-0.05, 0, 0], round: 0.008, k: 0.01 })
  for (const s of [1, -1]) chest.fine.path([[0.085 * s, 0.22, 0.155, 0.011], [0.095 * s, 0.38, 0.06, 0.011]], { k: 0.006 })
  her.hand('right', { along: [0.8, -0.1, 0.5], palm: [0, -1, 0], curl: 0.5 })
  her.hand('left', { along: [-0.8, 0, 0.45], palm: [0, -1, 0], curl: 0.5 })
  her.head({ hair: 'knot', age: 1.2, jaw: 0.95, brow: 0.9 })
}
