import { NORTH_EAST, SOUTH_EAST, SOUTH_WEST, TOWER, WEST, head, sill } from './plan.js'

/**
 * The windows of each storey, as [left edge, width] in metres from the left end for a viewer in front of the wall.
 * They were measured in photos of 2020 and 2022. Two patterns take turns, and the second one stands 0.57 m further to the left.
 * `blocks` are glass over two storeys: [left, right, lower storey]. Most of them continue around a corner.
 */
const run = (from, count, step = 2.18, width = 1.03) => Array.from({ length: count }, (_, i) => [from + i * step, width])
const lengthOf = (i) => Math.hypot(...[0, 1].map((k) => TOWER[(i + 1) % 4][k] - TOWER[i][k]))
/** Storeys as an object, from pairs of a list of storeys and their windows. */
const storeys = (...pairs) => Object.fromEntries(pairs.flatMap(([list, windows]) => list.map((n) => [n, windows])))

function west() {
  const [wide, wideRight] = [[1.8, 3.18], [14.4, 2.17]]
  return {
    rows: storeys(
      [[16, 12, 8, 4], [wide, ...run(6.16, 5)]], [[15, 11, 7, 3], [...run(1.26, 6), wideRight]],
      [[14], [wide, [5.9, 2.1]]], [[13], run(1.26, 4)], [[10], run(6.16, 5)], [[9], [...run(5.59, 4), wideRight]],
      [[6], [wide, ...run(6.16, 4)]], [[5], run(1.26, 6)], [[2], [...run(1.8, 2), ...run(8.34, 4)]],
    ),
    blocks: [[9.2, Infinity, 13], [0, 4.8, 9], [14.4, Infinity, 5]],
  }
}

function southWest() {
  const [wide, wideRight] = [[0.7, 2.1], [25.2, 2.1]]
  return {
    rows: storeys(
      [[16, 8], [wide, ...run(3.9, 10)]], [[15, 7], run(1.22, 11)], [[14], run(3.9, 11)], [[13], [...run(3.4, 10), wideRight]],
      [[12], [wide, ...run(3.9, 8)]], [[11], run(1.22, 9)], [[10, 4], [wide, ...run(3.9, 11)]], [[9, 3], [...run(1.22, 11), wideRight]],
      [[6], run(6.08, 10)], [[5], [...run(5.58, 9), wideRight]], [[2], run(1.72, 12)],
    ),
    blocks: [[25.25, Infinity, 15], [0, 2.8, 13], [21.3, Infinity, 11], [25.25, Infinity, 7], [0, 4.85, 5]],
  }
}

function southEast() {
  const [wide, wideRight] = [[0.6, 2.25], [12.6, 3.35]]
  const narrow = (from, count) => run(from, count, 2.27, 1.1)
  return {
    rows: storeys(
      [[14, 10, 6, 4, 2], [wide, ...narrow(3.98, 6)]], [[13, 9, 5, 3], [...narrow(1.25, 5), wideRight]],
      [[12], narrow(3.98, 6)], [[11], [...narrow(3.52, 4), wideRight]], [[8], narrow(8.52, 4)], [[7], [...narrow(8.06, 2), wideRight]],
    ),
    blocks: [[0, Infinity, 15], [0, 2.8, 11], [0, 6.85, 7]],
  }
}

/** The names hang in the middle of this wall, where it has no windows. The lowest storey is behind the parking deck. */
function northEast() {
  const [wide, wideRight] = [[0.7, 2.1], [39.2, 2.1]]
  const [even, odd] = [[[16.3, 1.03], [24.6, 1.03]], [[15.7, 1.03], [24.05, 1.03]]]
  return {
    rows: storeys(
      [[14, 12, 8, 6, 4], [wide, ...run(3.9, 5), ...even, ...run(28.1, 6)]], [[13, 11, 7, 5, 3], [...run(1.22, 6), ...odd, ...run(27.5, 5), wideRight]],
      [[16], [...run(3.9, 5), ...even, ...run(28.1, 5), wideRight]], [[15], [...run(3.4, 5), ...odd, ...run(27.5, 5), wideRight]],
      [[10], [wide, ...run(3.9, 5), ...even, ...run(28.1, 5)]], [[9], [...run(1.22, 6), ...odd, ...run(27.5, 5)]],
    ),
    blocks: [[0, 2.8, 15], [39.4, Infinity, 9]],
    blank: [17.8, 20, 22.2],
  }
}

/** Openings { x, w, y, h, n, storeys } of a wall, with `x` in the middle. */
export function openingsOf(index) {
  const { rows, blocks, blank = [] } = [west, northEast, southEast, southWest][[WEST, NORTH_EAST, SOUTH_EAST, SOUTH_WEST].indexOf(index)]()
  const length = lengthOf(index)
  const windows = Object.entries(rows).flatMap(([n, list]) => list.map(([left, w]) => ({ x: left + w / 2, w, y: sill(+n), h: head(+n) - sill(+n), n: +n, storeys: 1 })))
  const glass = blocks.map(([left, right, n]) => {
    const [a, b] = [Math.max(0.06, left), Math.min(length - 0.06, right)]
    return { x: (a + b) / 2, w: b - a, y: sill(n) - 0.08, h: head(n + 1) - sill(n) + 0.16, n, storeys: 2 }
  })
  return { openings: [...windows, ...glass], blank }
}
