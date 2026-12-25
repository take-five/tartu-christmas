/** The wooden parts of a leaf with glass, and of one that slides, in metres. */
const [STILE, KICK, THIN] = [0.12, 0.75, 0.05]

/** The wooden parts of a narrow leaf of a double door. */
const [SIDE, MIDDLE, FOOT] = [0.07, 0.045, 0.085]

/** The leaves of a door as [s0, s1], in metres from its left side. A double door and a door that slides have two. */
export const leavesOf = ({ w, slides, double }) => (slides || double ? [[0, w / 2], [w / 2, w]] : [[0, w]])

/** The glass in the closed leaves of a door, as [s0, s1, y0, y1] above its lower left corner. */
export const leafPanes = (door) => leavesOf(door).map(([s0, s1], k) => {
  if (door.slides) return [s0 + THIN, s1 - THIN, THIN, door.h - THIN]
  if (door.double) return [s0 + (k ? MIDDLE : SIDE), s1 - (k ? SIDE : MIDDLE), FOOT, heightOf(door) - MIDDLE]
  return [s0 + STILE, s1 - STILE, KICK, heightOf(door) - STILE]
})

/** The height of a leaf. Above it a door with `transom` has a pane that does not move. */
export const heightOf = ({ h, transom }) => transom ?? h
