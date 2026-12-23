/** Karl Ernst von Baer sits in a chair with his cheek on his hand and an open book on his knee. The seat is at 0.5. */
export function baer(studio) {
  const he = studio.pose({
    hips: [0, 0.6, -0.04], waist: [0.06, 0, -0.03], chest: [0.2, -0.05, -0.08], head: [0.2, -0.12, -0.14],
    right: { at: [-0.13, 1.13, 0.27], hint: [-0.45, -1, 0.3] }, left: { at: [0.36, 0.96, 0.24], hint: [1, -0.1, -0.7] },
    leftFoot: { at: [0.13, 0.08, 0.5], hint: [0.1, 0.8, 1], toes: [0.2, -0.12, 1] }, rightFoot: { at: [-0.17, 0.08, 0.38], hint: [-0.2, 0.8, 1], toes: [-0.2, -0.12, 1] },
  })
  he.legs({ wide: 1.12, cuff: 1.05 }).jacket({ long: 0, lapel: 0.32, buttons: 0, tie: 'bow', waist: 1.04 }).arms({ wide: 1.15 })
  he.hand('right', { along: [0.1, 1, -0.25], palm: [0.8, 0, -0.7], curl: 0.4 })
  he.hand('left', { along: [0.1, -0.7, 0.7], palm: [-0.2, -0.7, -0.6], curl: 0.35 })
  he.head({ hair: ['long', { thick: 0.85, down: 0.11 }], age: 1.3, nose: 1.15, brow: 1.2, cheeks: 0.94, jaw: 0.95, beard: 'sides' })
  const { body, fine } = studio
  // A heavy cloth lies over his right leg and around the seat, down to the ground.
  body.loft([[-0.15, 0, 0.13, 0.27, 0.32], [-0.15, 0.25, 0.13, 0.22, 0.29], [-0.14, 0.5, 0.12, 0.17, 0.27], [-0.12, 0.64, 0.08, 0.1, 0.2]], { k: 0.02, folds: { n: 9, deep: [0.08, 0.03], phase: 0.5, twist: 2.2 } })
  body.loft([[0.04, 0, -0.18, 0.4, 0.26], [0.03, 0.35, -0.16, 0.34, 0.23], [0.02, 0.62, -0.14, 0.27, 0.19], [0.02, 0.72, -0.12, 0.2, 0.15]], { k: 0.03, folds: { n: 10, deep: [0.09, 0.02], phase: 2, twist: 1.4 } })
  body.path([[0.37, 0.92, 0.17, 0.04], [0.4, 0.66, 0.1, 0.07], [0.42, 0.3, 0.05, 0.1], [0.43, 0.1, 0.05, 0.115]], { k: 0.03, grain: (t, u, v) => 0.014 * Math.sin(u * 62 + v * 40 + t * 4) })
  // The chair has a curved bar at the height of his shoulders, arms and turned legs.
  fine.path([[-0.29, 1.0, -0.16, 0.035], [-0.16, 1.03, -0.27, 0.042], [0.16, 1.03, -0.27, 0.042], [0.29, 1.0, -0.16, 0.035]], { k: 0.01 })
  for (const s of [1, -1]) {
    fine.bar([0.15 * s, 0.4, -0.31], 0.03, [0.15 * s, 1.03, -0.28], 0.024)
    fine.bar([0.33 * s, 0.82, -0.2], 0.03, [0.33 * s, 0.84, 0.24], 0.042)
    fine.bar([0.33 * s, 0, 0.25], 0.036, [0.33 * s, 0.84, 0.22], 0.028, { grain: (t) => 0.007 * Math.sin(t * 45) })
  }
  // The book.
  for (const s of [1, -1]) fine.box([0.2 + 0.075 * s, 0.755, 0.3], [0.08, 0.018, 0.11], { turn: [0.15, 0.25, 0.22 * s], round: 0.006, k: 0.004 })
  return { cells: [0.034, 0.0135] }
}
