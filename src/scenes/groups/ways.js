import * as P from './places.js'

const through = (...places) => ({ through: places })

/** The walks of each group. A group picks one of them, and most groups go in both directions. */
export const WAYS = {
  folkDress: [
    [...P.DOWN_RUUTLI, P.RUUTLI_TO_KUUNI, through(P.KUUNI_NORTH, P.KUUNI)],
    [...P.DOWN_RUUTLI, P.RUUTLI_TO_RIVER],
    [through(P.MUNGA, P.UNIVERSITY, [-54, -177], P.RUUTLI_SOUTH), P.RUUTLI_TO_KUUNI, through(P.KUUNI_NORTH, P.KUUNI)],
  ],
  students: [
    [through(P.MUNGA, P.UNIVERSITY, P.LOSSI, P.BEHIND_TOWN_HALL, P.POE)],
    [through([32, -191], [-54, -177], P.UNIVERSITY, P.LOSSI, P.BEHIND_TOWN_HALL)],
    [through(P.RUUTLI_SOUTH, [-54, -177], P.UNIVERSITY, P.LOSSI)],
  ],
  kindergarten: [
    [P.TREE_TO_RUUTLI, through(P.RUUTLI_SOUTH, P.RUUTLI, [-70.5, -230])],
    [P.TREE_TO_KUUNI, through(P.KUUNI_NORTH, P.KUUNI, P.KUUNI_SOUTH)],
  ],
  dogWalker: [
    [P.RUUTLI_TO_KUUNI, through(P.KUUNI_NORTH, P.KUUNI)],
    [through(P.RUUTLI_SOUTH, [-54, -177], P.UNIVERSITY, P.LOSSI, P.BEHIND_TOWN_HALL)],
    [through(P.RUUTLI, P.RUUTLI_SOUTH), P.RUUTLI_TO_RIVER, through(P.RIVER, P.KAARSILD_EAST)],
  ],
  shoppers: [
    [through(P.KAUBAMAJA, P.KUUNI_SOUTH, P.KUUNI, P.KUUNI_NORTH)],
    [through(P.KAUBAMAJA, P.KUUNI_SOUTH, P.KUUNI, [58, 83])],
  ],
  treeCarriers: [
    [P.RUUTLI_TO_RIVER, through(P.RIVER, P.KAARSILD_EAST)],
    [through(P.KUUNI_SOUTH, P.KUUNI, P.KUUNI_NORTH), P.RUUTLI_TO_KUUNI, through(P.RUUTLI_SOUTH, P.RUUTLI)].map((leg, i) => (i === 1 ? { ...leg, line: leg.line.toReversed() } : leg)),
  ],
}
