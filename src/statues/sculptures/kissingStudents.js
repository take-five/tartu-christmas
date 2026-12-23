/** Two students who kiss under an umbrella. He stands on the left and holds it behind her back. Seen from +z. */
export function kissingStudents(studio) {
  const QUARTER = Math.PI / 2
  const him = studio.within([-0.125, 0, 0], [0, QUARTER, 0])
  const he = him.pose({
    hips: [0, 0.96, 0.02], waist: [-0.04, 0, 0], chest: [0.16, 0, 0], head: [0.42, 0.12, 0.1],
    right: { at: [-0.12, 1.3, 0.49], hint: [-1, 0.25, 0.2], lift: 0.03 },
    left: { at: [0.16, 1.12, 0.3], hint: [0.8, -0.6, 0] },
    leftFoot: { at: [0.13, 0.08, -0.12] }, rightFoot: { at: [-0.13, 0.08, 0.1] },
  })
  he.legs({ wide: 1.02, cuff: 1.12 }).jacket({ long: 0.1, open: 0, shirt: false, tie: null, buttons: 0, flare: 1.02 }).arms({ wide: 1.12 })
  he.hand('right', { along: [0.3, 0.05, 1], palm: [1, 0, -0.1], curl: 1.05 })
  he.hand('left', { along: [-0.3, 0.1, 1], palm: [-1, 0, 0], curl: 0.35 })
  he.head({ hair: ['short', { thick: 0.55 }], age: 0.2 })

  const her = studio.within([0.145, 0, 0], [0, -QUARTER, 0], 0.95)
  const she = her.pose({
    hips: [0, 0.98, 0.03], waist: [-0.12, 0, 0], chest: [-0.1, 0, 0], head: [-0.42, 0.1, 0.12], broad: 0.165,
    left: { at: [0.2, 1.06, 0.3], hint: [1, -0.5, -0.9] },
    right: { at: [-0.16, 1.55, 0.32], hint: [-0.9, 0.1, 0] },
    leftFoot: { at: [0.13, 0.36, -0.5], hint: [0.1, -1, 0.35], toes: [0.1, -0.75, -0.6] }, rightFoot: { at: [-0.05, 0.1, 0.03], toes: [0, -0.2, 1] },
  })
  she.legs({ bare: true }).trunk({ woman: true }).arms({ bare: true, muscle: 0.92 })
  // A short dress with a belt.
  const { body } = she.on('pelvis')
  body.loft([[0, -0.2, 0.01, 0.178, 0.142], [0, -0.05, 0, 0.175, 0.132], [0, 0.08, 0, 0.145, 0.112], [0, 0.17, 0, 0.128, 0.1]], { k: 0.015, folds: { n: 5, deep: [0.02, 0.004], phase: 2 } })
  she.hand('left', { along: [-0.1, -0.35, 1], palm: [-1, -0.1, 0], curl: 0.25 })
  she.hand('right', { along: [0.5, -0.25, 1], palm: [0.3, -1, -0.3], curl: 0.35 })
  she.head({ hair: ['back', { thick: 0.7 }], jaw: 0.85, brow: 0.6, nose: 0.85, age: 0, neck: 0.85 })

  // The umbrella has 12 ribs, and its cloth hangs through between them.
  const top = [0.345, 2.07, 0.1]
  studio.bar([[0.345, 1.17, 0.12], top, [0.345, 2.12, 0.1]], 0.014)
  studio.sheets.push(canopy(top, 0.68, 0.22, 12, studio.simple ? [1, 3] : [4, 7]))
  for (let i = 0; i < 12; i++) studio.bar([0.05, 0.4, 0.75, 1].map((r) => rib(top, 0.675, 0.215, (i / 12) * Math.PI * 2, r)), 0.0055)
}

const rib = ([x, y, z], radius, high, a, r) => [x + Math.sin(a) * radius * r, y - high * r ** 1.8, z + Math.cos(a) * radius * r]

function canopy(top, radius, high, ribs, [parts, rings]) {
  const around = ribs * parts
  const [position, index] = [[...top], []]
  for (let j = 1; j <= rings; j++) for (let i = 0; i < around; i++) {
    const [r, a] = [j / rings, (i / around) * Math.PI * 2]
    const sag = Math.abs(Math.sin((a * ribs) / 2))
    const p = rib(top, radius * (1 - 0.045 * r * sag), high, a, r)
    position.push(p[0], p[1] + 0.02 * r * sag, p[2])
  }
  const at = (j, i) => (j ? 1 + (j - 1) * around + (i % around) : 0)
  for (let j = 0; j < rings; j++) for (let i = 0; i < around; i++) {
    index.push(at(j, i), at(j + 1, i), at(j + 1, i + 1))
    if (j) index.push(at(j, i), at(j + 1, i + 1), at(j, i + 1))
  }
  return { position, index }
}
