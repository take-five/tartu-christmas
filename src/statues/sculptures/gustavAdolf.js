/** Gustav II Adolf stands with one hand on his hip and points down in front of him with the other. */
export function gustavAdolf(studio) {
  const he = studio.pose({
    hips: [0.02, 0.95, 0], waist: [-0.08, -0.1, 0.05], chest: [-0.12, -0.12, 0.02], head: [-0.16, -0.2, 0.02],
    right: { at: [-0.5, 1.03, 0.36], hint: [-0.6, 0.1, -1] }, left: { at: [0.26, 1.04, 0.06], hint: [1, 0.05, -0.55] },
    leftFoot: { at: [0.22, 0.08, 0.1], toes: [0.55, -0.12, 1] }, rightFoot: { at: [-0.1, 0.08, 0.02], toes: [-0.15, -0.12, 1] },
  })
  he.legs({ wide: 0.85, crease: 0 }).arms({ wide: 1.2 })
  he.jacket({ long: 0.16, flare: 1.22, belly: 0.045, open: 0.012, shirt: false, tie: null, buttons: 0, collar: null, folds: 0.035 })
  const { body, fine } = studio
  for (const { s, hip, knee, ankle } of [he.j.left, he.j.right]) {
    const p = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
    // Wide breeches and boots with a turned top.
    body.path([[...p(hip, knee, 0.15), 0.11], [...p(hip, knee, 0.6), 0.115], [...p(hip, knee, 0.92), 0.08]], { k: 0.03, grain: (t, u, v) => 0.006 * Math.sin(u * 90 + v * 60 + s) })
    body.path([[...p(hip, knee, 0.94), 0.1], [...p(knee, ankle, 0.12), 0.08], [...p(knee, ankle, 0.6), 0.07], [...p(knee, ankle, 0.95), 0.055]], { k: 0.015, grain: (t, u, v) => 0.002 * Math.sin(t * 40 + u * 60 + s) })
  }
  const chest = he.on('spine')
  // Lace collar, sash and the folds of the cape on his back.
  chest.fine.loft([[0, 0.36, -0.01, 0.2, 0.135], [0, 0.4, -0.012, 0.165, 0.115], [0, 0.45, -0.016, 0.075, 0.07]], { k: 0.006, folds: { n: 11, deep: [0.02, 0], phase: 1 } })
  chest.fine.path([[-0.14, 0.33, 0.09, 0.02], [0, 0.2, 0.18, 0.022], [0.12, 0.06, 0.16, 0.022], [0.17, 0, 0.04, 0.022]], { k: 0.008 })
  chest.body.loft([[-0.02, -0.52, -0.2, 0.33, 0.09], [0.02, -0.2, -0.17, 0.3, 0.085], [0.02, 0.15, -0.13, 0.25, 0.07], [0, 0.36, -0.08, 0.19, 0.06]], { k: 0.015, round: 0.02, folds: { n: 9, deep: [0.12, 0.02], phase: 0.6, twist: 1 } })
  chest.body.path([[0.2, 0.33, -0.04, 0.05], [0.31, 0.1, -0.09, 0.06], [0.34, -0.2, -0.1, 0.055], [0.3, -0.5, -0.12, 0.04]], { k: 0.03, grain: (t, u) => 0.008 * Math.sin(u * 80 + t * 6) })
  he.hand('right', { along: [-0.45, -0.7, 0.75], palm: [0.2, -0.8, -0.6], curl: 0.25 })
  he.hand('left', { along: [-0.5, -0.65, 0.35], palm: [-0.8, 0.3, -0.4], curl: 0.45 })
  he.head({ hair: ['back', { thick: 0.9 }], beard: ['goatee', { long: 0.025 }], moustache: ['curled', 1.25], hat: 'plumed', cheeks: 1.05 })
  // The sword hangs at his left side.
  studio.bar([[0.26, 0.98, 0.1], [0.3, 0.6, -0.28], [0.32, 0.36, -0.52]], 0.013)
  fine.ball([0.255, 1.0, 0.13], 0.032)
}
