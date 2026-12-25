/** The wooden parts of a leaf with glass, and of one that slides, in metres. */
const [STILE, KICK, THIN] = [0.12, 0.75, 0.05]

/** The leaves of a door as [s0, s1], in metres from its left side. A door that slides has two. */
export const leavesOf = ({ w, slides }) => (slides ? [[0, w / 2], [w / 2, w]] : [[0, w]])

/** The glass in the closed leaves of a door, as [s0, s1, y0, y1] above its lower left corner. */
export const leafPanes = (door) => leavesOf(door).map(([s0, s1]) => (door.slides
  ? [s0 + THIN, s1 - THIN, THIN, door.h - THIN]
  : [s0 + STILE, s1 - STILE, KICK, door.h - STILE]))
