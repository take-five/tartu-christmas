import { RUUTLI_TO_KUUNI, RUUTLI_TO_RIVER, TREE_TO_KUUNI, TREE_TO_RUUTLI } from '../../scenes/groups/places.js'
import { place } from '../../square/layout.js'

/**
 * The ways of the street scenes over the square, each with the one of the city that it replaces. The booths of the globe stand on those.
 * A bear is 1.3 m wide, and the members of a group need some room beside the line.
 */
const OWN = [
  [RUUTLI_TO_KUUNI, [[1.5, -18.5], [4.5, -14], [7, -9.5], [8.5, -6], [11, -3.5], [12.8, 0.5], [13.4, 5], [13, 13], [10.6, 20]], 1.4],
  // Before the first booths, and then between the rows of glass houses, because booths and a brazier leave too little room on the north side.
  [RUUTLI_TO_RIVER, [[1.5, -18.5], [4.5, -14], [7, -9.5], [8.5, -6], [14, -5.4], [30, -5], [44, -4], [54, -4.2], [60, -5.8], [64.5, -8.4], [68.5, -9], [72.5, -7.8], [76, -7.4], [79.5, -7], [82, -4], [84, -0.9], [88, -0.2], [92, -0.6], [103, -0.8], [109, 0], [115, 2], [120, 2.8], [125, 4.6], [129.5, 8.7], [133, 9.1], [137, 9], [142, 8.4]], 0.6],
  [TREE_TO_RUUTLI, [[62, -6.3], [54, -4.2], [44, -4], [30, -5], [14, -5.4], [8.5, -6], [7, -9.5], [4.5, -14], [1.5, -18.5]], 1.2],
  [TREE_TO_KUUNI, [[62, -6.1], [54, -4.2], [44, -4], [30, -5], [18, -4.8], [12.8, -1.5], [13.4, 5], [13, 13], [10.6, 20]], 1.2],
].map(([{ line: old }, points, room]) => ({ old, line: points.map(([u, v]) => place(u, v)), room }))

/** The same legs of a way, but with the lines of the globe. Some ways of the city use a line from its end. */
export const overMarket = (legs) => legs.map((leg) => {
  const own = OWN.find(({ old }) => old.includes(leg.line?.[0]))
  if (!own) return leg
  return { line: leg.line[0] === own.old[0] ? own.line : own.line.toReversed(), room: own.room }
})
