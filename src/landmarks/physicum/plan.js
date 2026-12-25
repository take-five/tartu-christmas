import { planFrame } from '../parts/blocks.js'

/** The front looks to the south-east, to the square. */
export const at = planFrame([-1889.2, 1570], [-1833.2, 1532])
/** The floor of the ground storey, the height of a storey and of the edge above the last one. */
export const [ZERO, STOREY, EDGE] = [30.65, 3.75, 0.845]

const block = (name, u, v, storeys, from = 0) => ({ name, u, v, storeys, y: [from ? ZERO + from * STOREY - 0.3 : ZERO - 2, ZERO + storeys * STOREY + EDGE], bridge: from > 0 })

/** Wings of 3 to 6 storeys stand around a yard. A bridge crosses the way into the yard. */
export const BLOCKS = [
  block('head', [34.9, 67.7], [0, 8.1], 5),
  block('hall', [34.9, 67.7], [8.1, 17.9], 4),
  block('hall', [34.9, 54], [17.9, 23.5], 4),
  block('east', [60, 67.7], [17.9, 67.1], 6),
  block('east', [54, 60], [17.9, 67.1], 5),
  block('tower', [54, 67.7], [67.1, 75], 6),
  block('north', [0, 47.5], [67.9, 75], 4),
  block('north', [0, 6.9], [58.7, 67.9], 4),
  block('yard', [6.9, 54], [58.7, 67.9], 3),
  block('west head', [0, 12.8], [0, 9.5], 4),
  block('west', [0, 6.9], [9.5, 52.3], 4),
  block('yard', [6.9, 12.8], [9.5, 52.3], 3),
  block('low', [12.8, 34.9], [0, 23.5], 1),
  block('bridge', [6.9, 10.5], [52.3, 58.7], 3, 1),
]

export const PORTAL = { u: [56.4, 61.1], out: 3.2, top: ZERO + 7.85 }

/** Windows stand every 1.2 m. The first one is 1.67 m from the corner. */
export const [PITCH, FIRST, WIDE] = [1.2, 1.67, 0.76]

/** Whether a place in the grid has a window. The others have a plate of steel. `i` counts from the left for a viewer. */
export function isWindow({ name, storeys }, side, storey, i, count) {
  const top = storey === storeys - 1
  if (name === 'head') return !top || (side !== 'front' && i >= 1 && i <= 3)
  if (name === 'west head') return side === 'right' ? true : !top && !(side === 'front' && i >= 3 && i <= 5)
  if (name === 'west') return !top || side === 'right'
  if (name === 'north' && side === 'back') {
    if (top) return (i >= 3 && i <= 5) || (i >= 16 && i <= 18)
    return storey > 0 || i < 14 || i > count - 8
  }
  if (name === 'north') return !top
  if (name === 'tower' && side === 'back') return Math.floor((i + storey) / 3) % 2 === 0
  return true
}
