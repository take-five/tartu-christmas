import { edge } from '../geo/polygon.js'
import { Banks } from './Banks.js'
import { BOATS, GANGWAY, QUAYS, SEATING } from './quays.js'

/** Where a flight of stairs meets a promenade it ends on it, although the ground model is lower there. */
const FOOT = 1.2

function seating({ id, front: [a, b], depth, bottom, top, steps }) {
  const { length: width, normal } = edge([a, b], 0)
  const back = ([x, z]) => [x + normal[0] * depth, z + normal[1] * depth]
  const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  return { id, ring: [a, b, back(b), back(a)], line: [middle, back(middle)], bottom, top, width, steps }
}

function gangway(deck) {
  const { from, to, width } = GANGWAY
  const { normal: [nx, nz] } = edge([from, to], 0)
  const beside = ([x, z], side) => [x + (nx * side * width) / 2, z + (nz * side * width) / 2]
  return { ...deck, ...GANGWAY, ring: [beside(from, 1), beside(to, 1), beside(to, -1), beside(from, -1)] }
}

/** Adds the quays, the wide steps and the boats to the map, and joins the mapped stairs with the promenades. */
export function withRiverEdge(map) {
  const banks = new Banks(QUAYS)
  const onto = ([x, z], y) => {
    const top = banks.promenade(x, z)
    return top !== null && Math.abs(top - y) < FOOT ? top : y
  }
  return {
    ...map,
    quays: QUAYS,
    boats: BOATS.map(({ at: [x, z], ...boat }) => ({ x, z, ...boat })),
    decks: map.decks.map((d) => (d.id === GANGWAY.id ? gangway(d) : d)),
    stairs: [...map.stairs.map((s) => ({ ...s, bottom: onto(s.line[0], s.bottom), top: onto(s.line.at(-1), s.top) })), ...SEATING.map(seating)],
  }
}
