// Fences, walls and hedges in the files of the town. A file has numbers from these lists, because it is loaded while the player walks.
export const KINDS = [
  { kind: 'fence', material: 'boards' }, { kind: 'fence', material: 'planks' }, { kind: 'fence', material: 'mesh' }, { kind: 'fence', material: 'rods' }, { kind: 'fence', material: 'panel' },
  { kind: 'wall' }, { kind: 'wall', material: 'brick' }, { kind: 'retaining_wall' }, { kind: 'guard_rail' }, { kind: 'hedge' },
]

export const COLOURS = {
  greyWood: '#98938b', darkWood: '#584d42', brownWood: '#5f4433', redWood: '#7a3a2e', greenWood: '#4f6652', yellowWood: '#ab9660',
  zinc: '#858b8f', greenWire: '#3f5748', iron: '#2b3033', stone: '#8c867b', concrete: '#a09e98', brick: '#7f4a3b', twigs: '#8d7660', needles: '#5b7d5a',
}
const PALETTE = Object.values(COLOURS)

/** Numbers for one piece: kind, height and colour, then both ends. Lengths are in decimetres. */
export const SIZE = 7

/** The pieces of a file: { kind, material, height, colour, cut, line }. */
export function barriersIn(list, x0, z0) {
  const out = []
  for (let i = 0; i < list.length; i += SIZE) {
    const [kind, height, colour, ax, az, bx, bz] = list.slice(i, i + SIZE)
    out.push({ ...KINDS[kind], height: height / 10, colour: PALETTE[colour], cut: true, line: [[x0 + ax / 10, z0 + az / 10], [x0 + bx / 10, z0 + bz / 10]] })
  }
  return out
}

export const numbersOf = ({ kind, material, height, colour, line: [a, b] }, x0, z0) => [
  KINDS.findIndex((k) => k.kind === kind && k.material === material), Math.round(height * 10), Object.keys(COLOURS).indexOf(colour),
  ...[a, b].flatMap(([x, z]) => [Math.round((x - x0) * 10), Math.round((z - z0) * 10)]),
]
