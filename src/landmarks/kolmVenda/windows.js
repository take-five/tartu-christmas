import { Y, head } from './plan.js'

// Windows as { x, w, y, h, panes, wood }, with `x` in metres from the left end of the wall for a viewer in front of it.
// `wood` is a panel [y0, y1] that makes a small window as high as its neighbours.
const TALL = 2.25
const PANEL = 0.78

const tall = (x, n, w = 2) => ({ x, w, y: head(n) - TALL, h: TALL, panes: 'pair' })
const small = (x, n, w = 1.15) => ({ x, w, y: head(n) - TALL + PANEL, h: TALL - PANEL, panes: 'one', wood: [head(n) - TALL, head(n) - TALL + PANEL] })
const below = (x, n) => ({ x, w: 1.15, y: head(n) - TALL, h: TALL - PANEL, panes: 'one', wood: [head(n) - PANEL, head(n)] })
const slim = (x, n) => ({ x, w: 0.95, y: head(n) - TALL, h: TALL, panes: 'one' })
const shop = (x, w, panes = 'pair') => ({ x, w, y: Y.floor + 0.1, h: 2.9, panes, light: 0.9, timber: true, behind: 'office' })
const slot = (x) => ({ x, w: 0.75, y: Y.floor + 0.1, h: 2.9, panes: 'one', timber: true, behind: 'office' })
const column = (make, x, storeys, ...rest) => storeys.map((n) => make(x, n, ...rest))
const UPPER = [2, 3, 4, 5]

/** Wall of number 45 on Pikk street. The photo ends 6 m before the north corner. */
export const PIKK_45 = [
  shop(3.4, 4), slot(7.1), shop(10.1, 1.4), shop(15, 1.9), slot(17.2), slot(19.5), shop(23, 3),
  small(1.6, 2), tall(3.6, 2, 2.1), small(7.2, 2), small(9.9, 2), below(12.6, 2), small(15.1, 2), tall(17.9, 2),
  tall(2.1, 3, 2.1), small(4.1, 3), small(7.2, 3), small(9.9, 3), below(12.6, 3), tall(16.4, 3), small(18.4, 3),
  small(9.9, 4), below(12.6, 4), small(15.1, 4), tall(17.9, 4), small(20.6, 4), below(23.2, 4),
  small(9.9, 5), below(12.6, 5), tall(15.6, 5), small(18.4, 5), small(22, 5), tall(24.6, 5),
]
export const PIKK_LINK = [shop(2.4, 3.4), shop(5, 1.1, 'one'), slot(7.3)]
export const PIKK_47 = [
  shop(3.3, 3.7), shop(9.6, 3), slot(12.6),
  tall(2.6, 2, 1.9), tall(7.7, 2, 1.9), slim(10.8, 2),
]
export const WHITE_47 = [
  tall(2.5, 5, 2.1), small(7.4, 5), tall(10.1, 5, 1.9), tall(2.5, 4, 2.1), tall(7.9, 4, 1.9), small(10.5, 4), tall(2.5, 3, 2.1), small(7.4, 3), tall(10.1, 3, 1.9),
]
export const NORTH_45 = [3.1, 8.5, 13.7].flatMap((x) => column(small, x, UPPER, 1.25))
/** Doors to balconies on the yard side of number 45, and their neighbours. */
export const YARD_45 = { doors: [4.5, 13.5, 21.5], windows: [8.6, 17.4, 25.2].flatMap((x) => column(small, x, UPPER)) }
export const SOUTH_45 = [4, 12.5].flatMap((x) => column(small, x, [3, 4, 5]))

/** South-east wall of number 47. Its left end is lower by one storey. */
export const SOUTH_47 = {
  doors: [12.4, 26],
  windows: [...column(small, 3.6, [2, 3, 4]), ...column(small, 7, [2, 3, 4]), ...column(slim, 16, UPPER), ...column(small, 19, UPPER), ...column(slim, 22, UPPER)],
}
export const NORTH_47 = {
  doors: [3.4],
  windows: [...column(small, 7.4, [3, 4, 5]), ...column(small, 10.8, [3, 4, 5]), ...[15, 18.6, 22.2].flatMap((x) => column(small, x, [5])),
    ...[15.6, 19.6, 23.8, 28, 31.8].flatMap((x) => column(tall, x, [2, 3, 4], 1.8))],
}
export const RIVER_47 = [2.6, 6.6, 10.6].flatMap((x) => column(tall, x, [2, 3, 4], 1.8))

/** Ground floor to the yard: doors of the flats and slim windows with timber at their sides. */
const garden = (...list) => list.map(([x, w]) => ({ ...shop(x, w), light: undefined, behind: undefined }))
export const GROUND_YARD_45 = garden([4, 1.8], [9, 1.8], [14, 2.6], [19, 1.8], [23.5, 1.8])
export const GROUND_LINK = garden([3.2, 2.6], [7, 1])
export const GROUND_NORTH_47 = garden([19.5, 1.6], [22.5, 2.4], [26, 1.4], [29.5, 1.6], [32.6, 1.4])
export const GROUND_SOUTH_47 = garden([3, 1], [7.5, 1], [11, 2.4], [17, 1])
export const GROUND_RIVER_47 = garden([2.6, 1.8], [6.6, 2.4], [10.6, 1.8])

/** Number 43 has four white storeys of 3.07 m from the ground. */
const at43 = (o, n) => ({ ...o, y: o.y - head(2) + 7 - (4 - n) * 3.07, ...(o.wood && { wood: o.wood.map((y) => y - head(2) + 7 - (4 - n) * 3.07) }) })
const rows43 = (...list) => [1, 2, 3, 4].flatMap((n) => list.map((o) => at43(o, n)))
export const HEADS_43 = [1, 2, 3, 4].map((n) => 7 - (4 - n) * 3.07)
export const NORTH_43 = rows43(tall(4.3, 2, 2.4), small(8.8, 2, 1.3), slim(12.4, 2), slim(16, 2), small(19.9, 2, 1.3), tall(24.8, 2, 1.7))
export const EAST_43 = rows43(small(4.5, 2), small(9, 2), small(13.4, 2))
export const YARD_43 = rows43(tall(3.4, 2), tall(8.6, 2), tall(14.4, 2), tall(20.4, 2), tall(26, 2))
export const RIVER_43 = rows43(tall(3.4, 2), tall(8.6, 2), tall(14, 2))
