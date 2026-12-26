/** The floor of a glass house, its counter and its two shelves, in metres above the ground of the house. */
const [FLOOR, COUNTER, SHELVES] = [0.04, 0.95, [1.18, 1.58]]

/** The things on the counter as [name, s, d, turn], with room for the hands of the vendor at s = -0.5. Those on the shelves come in turn. */
const GOODS = {
  coffee: {
    counter: [['espresso', -1.86, 0, 0], ['cupStack', -1.2, 0.05, 0], ['cupStack', -1.08, -0.05, 1], ['flask', -0.96, 0.12, 0], ['pretzelStand', 0.34, 0.02, 0.4], ['bunTray', 0, 0.12, 0.05]],
    shelves: [['bag', 'bag', 'cupStack', 'bag'], ['heartsHeap', 'bottle', 'bottle', 'bag', 'bag', 'flask']],
    board: true,
  },
  jars: {
    counter: [['honey', -2.2, 0.16, 0], ['honey', -2.08, 0.08, 1], ['jam', -1.95, 0.17, 0.4], ['plumJam', -1.82, 0.06, 0], ['pickles', -1.66, 0.12, 0.3], ['jam', -1.52, 0.16, 5.9], ['honey', -1.4, 0.05, 0.2], ['orangeBasket', -1.1, 0.06, 0.1], ['plumJam', 0, 0.14, 0.2], ['pickles', 0.15, 0.04, 0], ['honey', 0.29, 0.15, 6], ['jam', 0.42, 0.05, 0.3]],
    shelves: [['honey', 'jam', 'plumJam', 'honey', 'pickles'], ['pickles', 'plumJam', 'jam', 'honey']],
  },
  bread: {
    counter: [['breadBasket', -2.1, 0.04, 0.1], ['heartsHeap', -1.6, 0.06, 6.2], ['loaf', -1.18, 0.05, 0.3], ['bunTray', 0.02, 0.1, 0], ['pretzelStand', 0.38, -0.02, 0.9]],
    shelves: [['loaf', 'crossLoaf', 'loaf', 'heartsHeap'], ['crossLoaf', 'breadBasket', 'loaf']],
    board: true,
  },
  toys: {
    counter: [['dollRed', -2.2, 0.08, 0.1], ['dollBlue', -2, 0.12, 6.1], ['dollGreen', -1.84, 0.15, 0.3], ['train', -1.5, 0.1, 0.1], ['toyHorse', -1.12, 0.08, 0.5], ['dollGreen', 0, 0.14, 0], ['dollRed', 0.18, 0.05, 6.2], ['toyHorse', 0.42, 0.1, 0.3]],
    shelves: [['dollRed', 'dollBlue', 'dollGreen', 'toyHorse', 'dollRed'], ['train', 'dollGreen', 'toyHorse', 'dollBlue']],
  },
  mugs: {
    counter: [['mugRed', -2.25, 0.14, 0.3], ['mugWhite', -2.13, 0.04, 2], ['mugGreen', -2.02, 0.15, 5.6], ['mugRed', -1.9, 0.05, 1.2], ['bottle', -1.72, 0.02, 0], ['bottle', -1.61, 0.08, 0.6], ['orangeBasket', -1.25, 0.06, 0], ['winePot', 0.22, -0.04, 0]],
    shelves: [['mugRed', 'mugWhite', 'mugGreen', 'mugWhite'], ['bottle', 'mugGreen', 'bottle', 'mugRed']],
  },
}
/** About the width of the things on a shelf, in metres. */
const WIDTHS = { heartsHeap: 0.5, breadBasket: 0.52, loaf: 0.32, crossLoaf: 0.32, train: 0.42, toyHorse: 0.32, dollRed: 0.2, dollBlue: 0.18, bag: 0.17 }
const LOOSE = [[-1.75, 0.75], [-0.6, 0.8], [0.6, 0.65], [1.75, 0.7], [1.25, -0.6], [2, -0.65]]

/** The models in and before a glass house: { name, at: [s, y, d], turn, scale }. `from` and `to` are the ends of its counter. */
export function piecesOf({ goods: kind, length, width }, { from, to }, random) {
  const [L, W] = [length / 2, width / 2]
  const { counter, shelves, board } = GOODS[kind]
  const out = counter.map(([name, s, d, turn]) => ({ name, at: [s, COUNTER, d], turn }))
  shelves.forEach((names, k) => {
    for (let s = from + 0.05, i = 0; ; i++) {
      const name = names[i % names.length]
      const wide = WIDTHS[name] ?? 0.13
      if (s + wide > to - 0.02) break
      // Something was sold here and there.
      if (random() > 0.1) out.push({ name, at: [s + wide / 2, SHELVES[k], -W + 0.24 + random.range(-0.03, 0.03)], turn: random.range(-0.25, 0.25) })
      s += wide + random.range(0.02, 0.07)
    }
  })
  out.push({ name: 'strawBase', at: [0, FLOOR, 0], turn: 0, scale: [(length - 0.06) / 5.3, 1, (width - 0.06) / 2.9] })
  // The patches are 1.6 m wide, and no straw may come through the panes.
  for (const [s, d] of LOOSE) out.push({ name: 'strawFloor', at: [s, FLOOR, Math.sign(d) * Math.min(Math.abs(d), W - 0.62)], turn: random() * 6, scale: [0.72, 1, 0.72] })
  for (const [s, d, turn] of BALES) out.push({ name: 'bale', at: [L + s, FLOOR, d < 0 ? -W - d : d], turn })
  if (board) out.push({ name: 'heartBoard', at: [L - 0.95, FLOOR, -W + 0.1], turn: 0 })
  for (const s of lampsOf(L)) out.push({ name: 'wickerLamp', at: [s, 1.98, 0.2], turn: random() })
  out.push({ name: 'desk', at: [-L + 0.75, 0, W + 0.75], turn: 0 })
  return out
}

/** Places of the bales: s from the high end, d from the middle, or from the back wall when it is below 0. */
export const BALES = [[-0.57, -0.42, 0.05], [-0.56, 0.35, -0.08]]
/** The two lamps over the counter, along the house. */
export const lampsOf = (L) => [-L * 0.6, -L * 0.1]
