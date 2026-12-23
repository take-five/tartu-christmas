/** Kristjan Jaak Peterson rests on a tall staff on his way, with a book under his arm. The surface is rough. */
export function peterson(studio) {
  const he = studio.pose({
    hips: [0, 0.95, 0], waist: [0, 0.05, 0.04], chest: [-0.03, 0, 0], head: [-0.03, -0.12, 0],
    right: { at: [-0.02, 1.36, 0.23], hint: [-1, -0.25, 0.1] }, left: { at: [0.27, 0.9, 0.02], hint: [0.5, 0, -1] },
    leftFoot: { at: [0.1, 0.08, -0.06], toes: [0.25, -0.12, 1] }, rightFoot: { at: [-0.18, 0.08, 0.16], toes: [-0.2, -0.12, 1] },
  })
  he.legs({ wide: 1.02, cuff: 1.25, crease: 0.008 }).jacket({ long: 0.3, flare: 1.08, lapel: 0.08, buttons: 0, tie: null, waist: 0.95, folds: 0.035 }).arms({ wide: 0.98 })
  he.on('spine').fine.path([[0, 0.3, 0.115, 0.012], [0.01, 0.05, 0.13, 0.01]], { op: 'cut', k: 0.01 })
  he.hand('right', { along: [1, 0.15, 0.1], palm: [0, 0, -1], curl: 0.95 })
  he.hand('left', { along: [0, -1, 0.15], palm: [-1, 0, 0], curl: 0.5 })
  studio.fine.box([0.265, 0.83, 0.05], [0.022, 0.09, 0.065], { round: 0.008, k: 0.004 })
  he.head({ hair: ['long', { thick: 0.95, down: 0.13 }], nose: 1.1, cheeks: 0.93, age: 0.3, brow: 1.2 })
  studio.bar([[0.07, 0, 0.32], [0.06, 0.7, 0.3], [0.05, 1.5, 0.275]], 0.017)
}

/** Jaan Tõnisson, tall and narrow in an open coat, with a cane in one hand and a top hat in the other. */
export function tonisson(studio) {
  const he = studio.pose({
    hips: [0, 0.96, 0], chest: [-0.03, 0.05, 0], head: [-0.05, 0.12, 0], broad: 0.172,
    right: { at: [-0.19, 1.22, 0.2], hint: [-0.6, -1, -0.5] }, left: { at: [0.25, 0.92, 0.06], hint: [0.5, 0, -1] },
    leftFoot: { at: [0.19, 0.08, 0.1], toes: [0.55, -0.12, 1] }, rightFoot: { at: [-0.11, 0.08, 0], toes: [-0.05, -0.12, 1] },
  })
  he.legs({ wide: 0.9, crease: 0.003 }).jacket({ long: 0.33, flare: 1.02, open: 0.07, lapel: 0.36, buttons: 2, tie: 'long', waist: 0.94, folds: 0.012 }).arms({ wide: 0.92 })
  he.hand('right', { along: [0.3, 1, 0.3], palm: [0.6, 0, -0.8], curl: 0.95 })
  he.hand('left', { along: [0, -1, 0.1], palm: [-1, 0, 0.1], curl: 0.6 })
  he.head({ hair: ['short', { thick: 0.7 }], beard: ['goatee', { long: 0.035 }], moustache: ['full', 1.05], cheeks: 0.9, age: 0.6 })
  studio.bar([[-0.17, 0.48, 0.27], [-0.17, 1.52, 0.27]], 0.013)
  // The hat hangs with its opening to the side.
  const hat = studio.fine.within([0.3, 0.76, 0.1], [0.3, 0.3, -1.45])
  hat.loft([[0, -0.07, 0, 0.09, 0.105], [0, 0, 0, 0.078, 0.092], [0, 0.07, 0, 0.082, 0.097]], { k: 0 })
  hat.loft([[0, -0.085, 0, 0.13, 0.145], [0, -0.066, 0, 0.13, 0.145]], { k: 0.004, round: 0.009 })
}

/** Hugo Treffner in a wide cape and a felt hat. He raises one hand and holds a book in the other. */
export function treffner(studio) {
  const he = studio.pose({
    hips: [0, 0.95, 0], chest: [0.02, 0, 0], head: [0.04, 0.06, 0],
    right: { at: [-0.22, 1.22, 0.25], hint: [-0.35, -1, 0] }, left: { at: [0.02, 1.08, 0.28], hint: [0.6, -1, -0.2] },
    leftFoot: { at: [0.13, 0.08, -0.02] }, rightFoot: { at: [-0.12, 0.08, 0.1] },
  })
  const { body, fine } = studio
  // The cape comes first, because the front of it is cut away before the man stands in it.
  body.loft([[0.01, 0.52, -0.03, 0.34, 0.24], [0.02, 0.85, -0.02, 0.36, 0.24], [0.01, 1.15, -0.02, 0.32, 0.21], [0, 1.36, -0.025, 0.25, 0.155], [0, 1.47, -0.02, 0.13, 0.1], [0, 1.53, -0.012, 0.08, 0.08]], { round: 0.02, folds: { n: 7, deep: [0.07, 0.012], phase: 1.4, twist: 0.6 } })
  body.path([[-0.02, 1.4, 0.24, 0.05], [-0.06, 1.1, 0.27, 0.2], [-0.08, 0.7, 0.28, 0.25], [-0.08, 0.4, 0.28, 0.27]], { op: 'cut', k: 0.03 })
  he.legs({ wide: 1.05 }).jacket({ long: 0.46, flare: 1.05, belly: 0.03, lapel: 0.1, buttons: 3, tie: null, folds: 0.035, open: 0.01 }).arms({ wide: 1.02 })
  he.hand('right', { along: [-0.05, 1, 0.1], palm: [0.15, 0, 1], curl: 0.04 })
  he.hand('left', { along: [-1, 0.05, 0.15], palm: [0, 1, 0], curl: 0.2 })
  fine.box([-0.05, 1.115, 0.33], [0.11, 0.014, 0.08], { round: 0.006, k: 0.004 })
  he.head({ hair: ['short', { thick: 1.1 }], beard: ['full', { long: 0.085, wide: 0.92 }], moustache: ['full', 1.35], hat: 'felt', age: 0.8 })
}

/** Villem Reiman with a coat around his shoulders. He holds it together with his right hand. */
export function reiman(studio) {
  const he = studio.pose({
    hips: [0, 0.95, 0], waist: [-0.03, -0.05, 0], chest: [-0.05, -0.05, 0], head: [-0.08, -0.3, 0],
    right: { at: [0.02, 1.3, 0.22], hint: [-1, -0.6, 0] }, left: { at: [0.26, 0.88, -0.02], hint: [0.4, 0, -1] },
    leftFoot: { at: [0.17, 0.08, 0.14], toes: [0.35, -0.12, 1] }, rightFoot: { at: [-0.12, 0.08, -0.04], toes: [-0.2, -0.12, 1] },
  })
  he.legs({ wide: 1.18, cuff: 1.05, crease: 0.008 }).jacket({ long: 0.4, flare: 1.18, belly: 0.05, lapel: 0.09, buttons: 0, tie: null, open: 0.015, folds: 0.04, waist: 1.08, twist: 2 }).arms({ wide: 1.15 })
  const { body } = studio
  body.loft([[0.04, 0.72, -0.05, 0.29, 0.17], [0.03, 1.0, -0.05, 0.29, 0.17], [0.01, 1.28, -0.03, 0.255, 0.155], [0, 1.43, -0.02, 0.18, 0.12], [0, 1.52, -0.02, 0.085, 0.08]], { k: 0.02, round: 0.02, folds: { n: 9, deep: [0.07, 0.012], phase: 2.4, twist: 1.8 } })
  body.path([[0.02, 1.33, 0.19, 0.032], [0.17, 1.2, 0.18, 0.045], [0.24, 0.92, 0.14, 0.05], [0.2, 0.6, 0.13, 0.035]], { k: 0.04, grain: (t, u) => 0.009 * Math.sin(u * 80 + t * 10) })
  he.hand('right', { along: [0.7, 0.5, 0.15], palm: [-0.1, -0.1, -1], curl: 0.75 })
  he.hand('left', { along: [0, -1, 0.1], palm: [-1, 0, 0], curl: 0.8 })
  he.head({ hair: ['short', { thick: 0.5, front: 0.085 }], beard: ['goatee', { long: 0.03 }], moustache: ['full', 1.15], cheeks: 1.06, age: 0.6 })
  // Books at his feet.
  for (const [k, y] of [0.028, 0.082].entries()) body.box([-0.36, y, 0.02], [0.13 - k * 0.012, 0.026, 0.1], { turn: [0, 0.2 - k * 0.3, 0], round: 0.006, k: 0 })
}

/** Peeter Põld in a suit, straight, with a book in his left arm. The place of his heart is an opening through the chest. */
export function pold(studio) {
  const he = studio.pose({
    hips: [0, 0.95, 0], head: [0, 0, 0],
    right: { at: [-0.25, 0.88, 0.03], hint: [-0.4, 0, -1] }, left: { at: [0.2, 1.0, 0.2], hint: [0.6, -0.3, -1] },
    leftFoot: { at: [0.1, 0.08, 0], toes: [0.2, -0.12, 1] }, rightFoot: { at: [-0.1, 0.08, 0.02], toes: [-0.2, -0.12, 1] },
  })
  he.legs({ wide: 1.05, cuff: 1.12 }).jacket({ long: 0.17, lapel: 0.2, buttons: 2, tie: 'long', open: 0.02 }).arms()
  he.hand('right', { along: [0, -1, 0.1], palm: [1, 0, 0], curl: 0.4 })
  he.hand('left', { along: [-0.6, -0.15, 0.8], palm: [0, -1, 0], curl: 0.4 })
  const { body, fine } = studio
  for (const clay of [body, fine]) clay.box([0.1, 1.33, 0], [0.026, 0.085, 0.4], { op: 'cut', round: 0.002, k: 0.002 })
  fine.box([0.155, 0.93, 0.2], [0.08, 0.1, 0.028], { turn: [0, 0.35, 0.1], round: 0.006, k: 0.004 })
  he.head({ hair: ['short', { thick: 0.45, front: 0.075 }], moustache: ['full', 1.05], age: 0.4 })
}

/** Eduard Tubin conducts in a tailcoat. */
export function tubin(studio) {
  const he = studio.pose({
    hips: [0, 0.96, 0], chest: [0.07, 0.1, 0], head: [0.12, 0.2, 0], broad: 0.17,
    right: { at: [-0.12, 1.12, 0.36], hint: [-1, -0.4, -0.3] }, left: { at: [0.13, 1.08, 0.34], hint: [1, -0.4, -0.3] },
    leftFoot: { at: [0.1, 0.08, 0.06] }, rightFoot: { at: [-0.1, 0.08, -0.08] },
  })
  he.legs({ wide: 0.92, crease: 0.003 }).jacket({ long: 0.04, lapel: 0.3, buttons: 0, tie: 'bow', waist: 0.94, folds: 0 }).arms({ wide: 0.92 })
  for (const s of [1, -1]) studio.body.path([[0.07 * s, 0.98, -0.12, 0.07], [0.075 * s, 0.7, -0.13, 0.055], [0.07 * s, 0.45, -0.14, 0.03]], { k: 0.02 })
  he.hand('right', { along: [0.5, 0.2, 1], palm: [0.6, -0.6, 0], curl: 0.5 })
  he.hand('left', { along: [-0.5, 0.2, 1], palm: [-0.6, -0.6, 0], curl: 0.5 })
  he.head({ hair: ['back', { thick: 0.8 }], age: 0.6 })
}
