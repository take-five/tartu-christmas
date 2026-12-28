import { STANDERS } from '../../people/crowd.js'
import { HALF } from '../pathRoom.js'

/** Visitors who stand too near to a table, a present or the ice for the width of a figure, with their places [u, v] in the city and in the globe. */
const MOVED = [[[72.5, 5.2], [72.3, 5.4]], [[46.2, 4.2], [45.8, 3.5]], [[20.4, 7.4], [19.7, 6.9]], [[61, 6], [60.7, 5]], [[87.6, -2.6], [87.7, -2.2]], [[-17, 12.4], [-17, 12.9]]]

/** The options of people/crowd.js for figures of felt. */
export const VISITORS = {
  body: HALF,
  standers: STANDERS.map((one) => {
    const [, [u, v]] = MOVED.find(([[a, b]]) => a === one.u && b === one.v) ?? [, [one.u, one.v]]
    return { ...one, u, v }
  }),
}
