/** Oscar Wilde sits with a cane and a bowler hat, and turns his head to Eduard Vilde. The seat is at 0.46. */
export function oscarWilde(studio) {
  const he = studio.pose({
    hips: [0, 0.56, 0], waist: [-0.06, 0, 0], chest: [0.02, 0.05, 0], head: [0.02, 0.62, 0],
    right: { at: [-0.31, 0.72, 0.3], hint: [-1, -0.2, -0.4] }, left: { at: [0.24, 0.62, 0.36], hint: [0.9, -0.1, -0.6] },
    leftFoot: { at: [0.15, 0.08, 0.5], hint: [0.12, 0.6, 1], toes: [0.35, -0.12, 1] }, rightFoot: { at: [-0.12, 0.08, 0.44], hint: [-0.12, 0.6, 1], toes: [-0.1, -0.12, 1] },
  })
  he.legs({ wide: 1.12, cuff: 1.05 }).jacket({ long: 0, belly: 0.03, lapel: 0.12, buttons: 5, tie: 'long', waist: 1.1 }).arms({ wide: 1.12 })
  skirt(studio, he)
  he.hand('right', { along: [0.1, -0.35, 1], palm: [0, -1, -0.3], curl: 0.8 })
  he.hand('left', { along: [0.2, -0.75, 0.7], palm: [-0.4, -0.5, -0.6], curl: 0.6 })
  he.head({ hair: ['long', { thick: 1.1, down: 0.12, parted: -0.01 }], jaw: 1.12, cheeks: 1.06, lips: 1.3, age: 0.2 })
  // The hat hangs from his fingers beside the knee.
  const hat = studio.fine.within([0.33, 0.5, 0.52], [0.5, 0.2, -0.75])
  hat.loft([[0, 0, 0, 0.1, 0.12], [0, 0.07, 0, 0.09, 0.108], [0, 0.11, 0, 0.05, 0.06], [0, 0.118, 0, 0.012, 0.015]], { k: 0 })
  hat.loft([[0, -0.01, 0, 0.13, 0.152], [0, 0.01, 0, 0.136, 0.158]], { k: 0.006, round: 0.01 })
  studio.bar([[-0.3, 0, 0.42], [-0.3, 0.74, 0.4]], 0.013)
}

/** Cloth of a coat that lies on the seat and over the thighs. */
export function skirt(studio, { j }, { wide = 1 } = {}) {
  const [x, y, z] = j.pelvis.origin
  const c = studio.body.within([x, y, z])
  c.ball([0, -0.01, -0.02], [0.18 * wide, 0.09, 0.14], { k: 0.03 })
  for (const s of [1, -1]) c.ball([0.12 * s * wide, 0.005, 0.1], [0.078, 0.082, 0.14], { turn: [0, 0.2 * s, 0], k: 0.03 })
}

/** Eduard Vilde sits with crossed legs and a book on his lap, and looks at Wilde. */
export function eduardVilde(studio) {
  const he = studio.pose({
    hips: [0, 0.56, 0], waist: [-0.04, -0.55, 0], chest: [0.05, -0.5, 0], head: [-0.02, -0.85, 0],
    right: { at: [-0.17, 0.71, 0.27], hint: [-1, -0.3, -0.5] }, left: { at: [0.03, 0.73, 0.32], hint: [1, -0.3, -0.3] },
    leftFoot: { at: [-0.14, 0.08, 0.46], hint: [-0.3, 0.7, 1], toes: [-0.3, -0.12, 1] }, rightFoot: { at: [-0.34, 0.27, 0.66], hint: [-0.1, 1, 0.6], toes: [-0.5, -0.45, 0.8] },
  })
  he.legs({ wide: 0.98 }).jacket({ long: 0, lapel: 0.09, buttons: 5, tie: 'long' }).arms()
  skirt(studio, he)
  he.hand('right', { along: [0.7, -0.15, 0.7], palm: [0, -1, 0], curl: 0.25 })
  he.hand('left', { along: [-0.9, -0.15, 0.4], palm: [0, -1, 0], curl: 0.25 })
  he.head({ hair: ['short', { thick: 0.9 }], moustache: ['curled', 1.2], beard: ['goatee', { long: 0.01 }], jaw: 0.95 })
  studio.body.box([-0.13, 0.7, 0.36], [0.085, 0.014, 0.11], { turn: [0, -0.5, 0], round: 0.006, k: 0.006 })
}
