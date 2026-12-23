import { rgb } from '../geo/MeshBuilder.js'
import { lettering } from './parts/lettering.js'
import { paving } from './parts/paving.js'
import { longHouse } from './riiaQuarter/longHouse.js'
import { BRICK, terraceHouse } from './riiaQuarter/terraceHouse.js'
import { wallBetween } from './riiaQuarter/walls.js'

// New quarter by Salto architects, 2022 and 2023: five houses with a round end that fall in terraces, and a long one on
// Riia street. The laser scan has the terraces of 20b, 22a and 22b, and their steps are from it. The scan saw 20, 20a and
// 22 as building sites. Their heights are from the building registry, and their terraces from an aerial photo of 2025 and
// the section on the page of the architecture awards. Colours, balconies and windows are from photos there and from
// Mapillary 1097095278260730, 1500574300856390 and 820201143313271 of 2024.
// Guesses: the exact place of each window and balcony, the canopies, the lamps beside the walls, and the walls of the long house to the yard.
const PLANS = {
  // Riia 20a
  8130511: { low: 0, floors: [4, 7, 10, 13, 16, 19, 22], roof: 25.6, top: 26.8, front: BRICK, cuts: [[3, 2.6], [6.6, 5.8], [10.2, 9], [13.8, 12.2], [17.2, 15.2]] },
  // Riia 22
  8130510: { low: 6, floors: [4, 7, 10, 13, 16, 19, 22], roof: 25.5, top: 26.7, front: BRICK, rows: [1, 2, 3], cuts: [[2.4, 2.4], [5.4, 5.2], [8.4, 8], [11.4, 10.8], [14.2, 13.5]] },
  // Riia 20b
  7783081: { low: 0, floors: [4, 7.1, 10.1, 13.1, 16.2, 19.3], roof: 22.8, top: 24.1, cuts: [[0.6, 3.1], [2.6, 5.3], [4.7, 7.7], [7.1, 9.9], [9.6, 12.3], [12.3, 14.9]] },
  // Riia 22a
  7658545: { low: 0, floors: [4.6, 7.7, 10.8, 13.6, 16.5, 19.4, 22.4], roof: 26.6, top: 27.8, cuts: [[0.6, 4.5], [2.9, 10.1], [8.7, 14.4], [13.8, 19.4], [17.6, 23.6]] },
  // Riia 22b
  7293118: { low: 1, floors: [4.9, 7.9, 11, 14.1, 17.1, 20.1], roof: 23.7, top: 25, front: BRICK, cuts: [[7.5, 3.3], [12, 6.2], [15.4, 9.4], [19.6, 13], [23.5, 16.7], [28.6, 22]] },
}
const LONG = 8201890

/** Outlines of the brick paving, from the aerial photo. Each one belongs to the house beside it. */
const YARDS = {
  [LONG]: [[[-228.4, 897], [-203.2, 878.3], [-202.2, 879.6], [-227.4, 898.3]]],
  8130510: [
    [[-244.8, 889.2], [-238.2, 884.7], [-229, 897.1], [-219, 906], [-214, 914], [-213, 926], [-222, 922], [-230, 921.5], [-230.1, 914.4], [-231, 912.2]],
    [[-270, 922.5], [-262, 919], [-255, 923.5], [-245, 926], [-236, 926], [-230, 921.5], [-222, 922], [-213, 926], [-209, 930.5], [-211, 935.5], [-235, 931], [-252, 930], [-268, 927]],
  ],
  7293118: [[[-209, 930.5], [-204, 932.5], [-201, 937], [-194, 945], [-182, 951], [-168, 954.5], [-142, 955.5], [-142, 959], [-168, 958.3], [-182, 955.8], [-195, 956.5], [-201, 957.5], [-205, 963], [-216, 984], [-219, 982.5], [-208, 962], [-205.5, 953], [-206, 946], [-208.5, 939.5], [-211, 935.5]]],
}

export const ids = [LONG, ...Object.keys(PLANS).map(Number)]

export const keepOut = ({ id }) => YARDS[id] ?? []

export function build(ctx, site) {
  for (const ring of YARDS[site.id] ?? []) paving(ctx, ring, site.ground)
  if (site.id === LONG) return longHouse(ctx, site)
  terraceHouse(ctx, site, PLANS[site.id])
  if (site.id !== 8130510) return
  const wall = wallBetween(site.ring[5], site.ring[6], site.house?.base ?? site.ground(...site.ring[0]))
  lettering(ctx.paint, wall, 'RIIA 22', { s: wall.length - 1.7, y: 3.3, height: 0.36, width: 1.9, d: 0.03, depth: 0.03, colour: rgb('#d8dade'), sides: false })
}
